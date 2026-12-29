#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { spawnSync } from 'node:child_process'
import {
  words,
  clean,
  find,
  openDeck,
  day,
  iso,
  grade,
  summary,
  transaction,
} from './deck.mjs'

const help = `Vocab Tracker  ·  Learn Fluent

  vocab-tracker scan FILE|- [--save] [--context]   Find new words in text
  vocab-tracker add WORD [MEANING]                  Save or edit a definition
  vocab-tracker today | list | stats                See your progress
  vocab-tracker review [--limit N]                  Quiz yourself
  vocab-tracker due                                 List cards ready for review
  vocab-tracker grade WORD good|again                Schedule the next review
  vocab-tracker known WORD | learn WORD             Pause or resume a card
  vocab-tracker speak WORD                          Hear a word aloud
  vocab-tracker export                              Write the deck as JSON

Use --json with any command except review and speak. Scanning only previews
new words unless you pass --save. --context includes source snippets.
Try: echo "Mitigate stale cache entries" | vocab-tracker scan -`

function requireWord(input) {
  if (
    !/^[a-zA-Z]{1,60}(?:[-'][a-zA-Z]{1,30})*$/.test(input) ||
    input.length > 100
  )
    throw Error('Use one English word, optionally with hyphens or apostrophes.')
  return input.toLowerCase()
}

function pronounce(word) {
  const programs =
    process.platform === 'darwin' ? ['say'] : ['espeak-ng', 'espeak']
  for (const program of programs) {
    const job = spawnSync(program, [word], { stdio: 'inherit' })
    if (job.status === 0) return
  }
  throw Error('Speech needs macOS say or espeak-ng on PATH.')
}

async function quiz(db, cards) {
  if (!cards.length)
    return console.log('All caught up. Scan a file with --save to add words.')
  if (!process.stdin.isTTY)
    throw Error('For scripts, use due --json and grade instead.')
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    for (const [i, card] of cards.entries()) {
      console.log('\n' + (i + 1) + '/' + cards.length + '  ' + card.word)
      if (card.context) console.log('  ' + card.context)
      if ((await rl.question('Enter to reveal, q to quit > ')) === 'q') break
      console.log(card.meaning)
      let answer
      do {
        answer = (await rl.question('[g]ood  [a]gain  [q]uit > '))
          .trim()
          .toLowerCase()
      } while (!['g', 'a', 'q', 'again', 'good'].includes(answer))
      if (answer === 'q') break
      console.log(
        'Next review · ' +
          grade(db, card.word, answer.startsWith('g') ? 'good' : 'again').due,
      )
    }
  } finally {
    rl.close()
  }
}

async function main() {
  const {
    values: opt,
    positionals: [cmd, ...args],
  } = parseArgs({
    allowPositionals: true,
    options: {
      save: { type: 'boolean' },
      context: { type: 'boolean' },
      json: { type: 'boolean' },
      limit: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  if (!cmd || opt.help || cmd === 'help') return console.log(help)
  const arity = {
    scan: 1,
    add: 1,
    today: 0,
    list: 0,
    stats: 0,
    review: 0,
    due: 0,
    grade: 2,
    known: 1,
    learn: 1,
    speak: 1,
    export: 0,
  }
  if (
    !Object.hasOwn(arity, cmd) ||
    (args.length !== arity[cmd] && !(cmd === 'add' && args.length > 1))
  )
    throw Error('Invalid command or arguments. Run vocab-tracker --help.')
  if (cmd !== 'scan' && (opt.save || opt.context))
    throw Error('Only scan accepts --save and --context.')
  if (opt.json && ['speak', 'review'].includes(cmd))
    throw Error('Use due --json for a scripted review.')
  const limit = Number(opt.limit ?? 10)
  if (
    opt.limit !== undefined &&
    (cmd !== 'review' || !Number.isSafeInteger(limit) || limit < 1)
  )
    throw Error('Use review --limit with a positive integer.')
  if (cmd === 'speak') return pronounce(requireWord(args[0]))
  const print = (data, message) =>
    console.log(opt.json ? JSON.stringify(data) : message)
  const db = openDeck()
  try {
    const today = day()
    const cards = db.prepare('SELECT * FROM cards ORDER BY due, word').all()
    const saved = new Map(cards.map((c) => [c.word, c]))
    const due = cards.filter((c) => !c.known && c.due <= today)
    const stats = summary(db, today)
    const status = `${stats.added} new today · ${stats.due} due · ${stats.reviewed} reviewed · ${stats.streak} day streak`
    const rows = (entries) =>
      entries
        .map(
          (c) =>
            '  ' +
            c.word.padEnd(18) +
            ' ' +
            c.meaning +
            (c.known ? ' [known]' : '') +
            (c.hits > 1 ? ' ×' + c.hits : '') +
            (c.context ? '\n    ' + c.context : ''),
        )
        .join('\n')
    if (cmd === 'scan') {
      const text = readFileSync(args[0] === '-' ? 0 : args[0], 'utf8')
      const matches = find(text, words, opt.context).filter(
        (c) => !saved.has(c.word),
      )
      if (opt.save)
        transaction(db, () => {
          const insert = db.prepare(
            'INSERT OR IGNORE INTO cards(word,meaning,context,added,due) VALUES (?,?,?,?,?)',
          )
          for (const c of matches)
            insert.run(c.word, c.meaning, c.context ?? null, today, today)
        })
      return print(
        matches,
        (opt.save ? 'Saved ' : 'Preview · ') +
          matches.length +
          ' new words\n' +
          rows(matches),
      )
    }
    if (cmd === 'review') return await quiz(db, due.slice(0, limit))
    if (cmd === 'stats')
      return print(
        stats,
        status + '\n' + stats.total + ' saved · ' + stats.known + ' known',
      )
    const format = (c) => ({
      ...c,
      due: iso(c.due),
      added: iso(c.added),
      known: Boolean(c.known),
    })
    if (cmd === 'export')
      return console.log(
        JSON.stringify(
          {
            version: 1,
            cards: cards.map(format),
            reviews: db
              .prepare('SELECT * FROM reviews ORDER BY day,word')
              .all()
              .map((r) => ({ ...r, day: iso(r.day) })),
          },
          null,
          2,
        ),
      )
    if (['today', 'list', 'due'].includes(cmd)) {
      const subset =
        cmd === 'today'
          ? cards.filter((c) => c.added === today)
          : cmd === 'due'
            ? due
            : cards
      const data = subset.map(format)
      return print(
        cmd === 'today' ? { ...stats, cards: data } : data,
        (cmd === 'today' ? status + '\n' : '') +
          (rows(data) || 'No matching words.'),
      )
    }
    const word = requireWord(args[0])
    if (cmd === 'grade') {
      const result = grade(db, word, args[1])
      return print(result, word + ' · next review ' + result.due)
    }
    const meaning =
      args.length > 1
        ? clean(args.slice(1).join(' '))
        : (saved.get(word)?.meaning ?? words.get(word))
    if (!meaning || meaning.length > 500)
      throw Error(
        'Provide a definition of 1–500 characters with add WORD MEANING.',
      )
    if (cmd === 'add') {
      db.prepare(
        `INSERT INTO cards(word,meaning,added,due) VALUES (?,?,?,?)
        ON CONFLICT(word) DO UPDATE SET meaning=excluded.meaning`,
      ).run(word, meaning, today, today)
    } else if (cmd === 'known') {
      db.prepare(
        `INSERT INTO cards(word,meaning,added,due,known) VALUES (?,?,?,?,1)
        ON CONFLICT(word) DO UPDATE SET known=1`,
      ).run(word, meaning, today, today)
    } else {
      if (!saved.get(word)?.known)
        throw Error('Use learn on a word marked known.')
      db.prepare('UPDATE cards SET known=0, due=?, level=0 WHERE word=?').run(
        today,
        word,
      )
    }
    return print(
      format(db.prepare('SELECT * FROM cards WHERE word=?').get(word)),
      cmd + ' · ' + word + ' — ' + meaning,
    )
  } finally {
    db.close()
  }
}

// Let Node print startup diagnostics before opening an interactive prompt.
await new Promise((resolve) => setImmediate(resolve))
main().catch((error) => {
  console.error('vocab-tracker: ' + error.message)
  process.exitCode = 1
})
