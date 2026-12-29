#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { practiceCards } from './practice.mjs';
import { practice, pronounce, scanInput, ankiText, quiz } from './terminal.mjs';
import {
  words,
  clean,
  find,
  deckInfo,
  openDeck,
  day,
  iso,
  grade,
  summary,
  transaction,
} from './deck.mjs';

const help = `Vocab Tracker  ·  Learn Fluent

  vocab-tracker scan FILE|- [--save] [--limit N]   Find new words in text
  vocab-tracker add WORD [MEANING]                  Save or edit a definition
  vocab-tracker deck                                Locate the deck without opening it
  vocab-tracker today | list | stats                See your progress
  vocab-tracker review [--limit N] [--reverse]     Quiz yourself
  vocab-tracker practice [--missed] [--limit N]    Spell words without changing grades
  vocab-tracker missed                              See active cards last graded again
  vocab-tracker lookup WORD                         Check a definition without saving
  vocab-tracker due                                 List cards ready for review
  vocab-tracker grade WORD good|again                Schedule the next review
  vocab-tracker known WORD | learn WORD             Pause or resume a card
  vocab-tracker speak WORD                          Hear a word aloud
  vocab-tracker export [--anki]                     JSON backup or Anki text

Use --json with any command except review, speak and --anki. Scanning only previews
new words unless you pass --save. --context includes source snippets.
Try: echo "Mitigate stale cache entries" | vocab-tracker scan -`;

function requireWord(input) {
  if (!/^[a-zA-Z]{1,60}(?:[-'][a-zA-Z]{1,30})*$/.test(input) || input.length > 100)
    throw Error('Use one English word, optionally with hyphens or apostrophes.');
  return input.toLowerCase();
}

async function main() {
  const {
    values: opt,
    positionals: [cmd, ...args],
  } = parseArgs({
    allowPositionals: true,
    options: {
      save: { type: 'boolean' },
      missed: { type: 'boolean' },
      reverse: { type: 'boolean' },
      anki: { type: 'boolean' },
      context: { type: 'boolean' },
      json: { type: 'boolean' },
      limit: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (!cmd || opt.help || cmd === 'help') return console.log(help);
  const arity = {
    scan: 1,
    deck: 0,
    lookup: 1,
    missed: 0,
    add: 1,
    today: 0,
    list: 0,
    stats: 0,
    practice: 0,
    review: 0,
    due: 0,
    grade: 2,
    known: 1,
    learn: 1,
    speak: 1,
    export: 0,
  };
  if (
    !Object.hasOwn(arity, cmd) ||
    (args.length !== arity[cmd] && !(cmd === 'add' && args.length > 1))
  )
    throw Error('Invalid command or arguments. Run vocab-tracker --help.');
  if (opt.missed && cmd !== 'practice') throw Error('Use --missed with practice.');
  if (opt.reverse && cmd !== 'review') throw Error('Use --reverse with review.');
  if (opt.anki && (cmd !== 'export' || opt.json)) throw Error('Use export --anki without --json.');
  if (cmd !== 'scan' && (opt.save || opt.context))
    throw Error('Only scan accepts --save and --context.');
  if (opt.json && ['speak', 'review'].includes(cmd))
    throw Error('Use due --json for a scripted review.');
  const limit = Number(opt.limit ?? (cmd === 'scan' ? Number.MAX_SAFE_INTEGER : 10));
  if (
    opt.limit !== undefined &&
    (!['scan', 'practice', 'review'].includes(cmd) ||
      !/^[1-9][0-9]*$/.test(opt.limit) ||
      !Number.isSafeInteger(limit))
  )
    throw Error('Use --limit with a positive integer for scan, practice or review.');
  if (cmd === 'speak') return pronounce(requireWord(args[0]));
  const print = (data, message) => console.log(opt.json ? JSON.stringify(data) : message);
  if (cmd === 'deck') {
    const info = deckInfo();
    return print(info, clean(info.file) + (info.exists ? ' (existing)' : ' (not created)'));
  }
  const input = cmd === 'scan' ? scanInput(args[0]) : null;
  const writing = opt.save || ['grade', 'review', 'learn', 'known', 'add'].includes(cmd);
  const db = openDeck(undefined, !writing);
  try {
    if (cmd === 'practice') {
      const queue = practiceCards(db, limit, opt.missed);
      if (opt.json) return print(queue);
      return await practice(queue, opt.missed);
    }
    const today = day();
    const cards = db.prepare('SELECT * FROM cards ORDER BY due, word').all();
    const saved = new Map(cards.map(c => [c.word, c]));
    const due = cards.filter(c => !c.known && c.due <= today);
    const stats = summary(db, today);
    const status = `${stats.added} new today · ${stats.due} due · ${stats.reviewed} reviewed · ${stats.streak} day streak`;
    const rows = entries =>
      entries
        .map(
          c =>
            '  ' +
            c.word.padEnd(18) +
            ' ' +
            c.meaning +
            (c.known ? ' [known]' : '') +
            (c.hits > 1 ? ' ×' + c.hits : '') +
            (c.context ? '\n    ' + c.context : '')
        )
        .join('\n');
    if (cmd === 'scan') {
      const matches = find(input, words, opt.context)
        .filter(c => !saved.has(c.word))
        .slice(0, limit);
      const selected = opt.save
        ? transaction(db, () => {
            const insert = db.prepare(
              'INSERT OR IGNORE INTO cards(word,meaning,context,added,due) VALUES (?,?,?,?,?)'
            );
            return matches.filter(
              c => insert.run(c.word, c.meaning, c.context ?? null, today, today).changes === 1
            );
          })
        : matches;
      return print(
        selected,
        (opt.save ? 'Saved ' : 'Preview · ') + selected.length + ' new words\n' + rows(selected)
      );
    }
    if (cmd === 'review') return await quiz(db, due.slice(0, limit), opt.reverse);
    if (cmd === 'stats')
      return print(stats, status + '\n' + stats.total + ' saved · ' + stats.known + ' known');
    const format = c => ({
      ...c,
      due: iso(c.due),
      added: iso(c.added),
      known: Boolean(c.known),
    });
    if (cmd === 'missed') {
      const missed = db
        .prepare(
          `SELECT c.*, r.day AS lastMiss FROM cards c
        JOIN reviews r ON c.word=r.word
        WHERE c.known=0 AND r.result='again'
        AND r.day=(SELECT max(day) FROM reviews WHERE word=c.word)
        ORDER BY r.day DESC, c.word`
        )
        .all()
        .map(c => ({ ...format(c), lastMiss: iso(c.lastMiss) }));
      return print(
        missed,
        missed.map(c => c.word + ' · ' + c.meaning + ' · due ' + c.due).join('\n') ||
          'No outstanding misses.'
      );
    }
    if (opt.anki) return console.log(ankiText(cards));
    if (cmd === 'export')
      return console.log(
        JSON.stringify(
          {
            version: 1,
            cards: cards.map(format),
            reviews: db
              .prepare('SELECT * FROM reviews ORDER BY day,word')
              .all()
              .map(r => ({ ...r, day: iso(r.day) })),
          },
          null,
          2
        )
      );
    if (['today', 'list', 'due'].includes(cmd)) {
      const subset =
        cmd === 'today' ? cards.filter(c => c.added === today) : cmd === 'due' ? due : cards;
      const data = subset.map(format);
      return print(
        cmd === 'today' ? { ...stats, cards: data } : data,
        (cmd === 'today' ? status + '\n' : '') + (rows(data) || 'No matching words.')
      );
    }
    const word = requireWord(args[0]);
    if (cmd === 'grade') {
      const result = grade(db, word, args[1]);
      return print(result, word + ' · next review ' + result.due);
    }
    const meaning =
      args.length > 1
        ? clean(args.slice(1).join(' '))
        : (saved.get(word)?.meaning ?? words.get(word));
    if (!meaning || meaning.length > 500)
      throw Error('Provide a definition of 1–500 characters with add WORD MEANING.');
    if (cmd === 'lookup') {
      const card = saved.get(word);
      return print(
        { word, meaning, saved: Boolean(card), known: Boolean(card?.known) },
        word + ' — ' + meaning
      );
    }
    if (cmd === 'add') {
      db.prepare(
        `INSERT INTO cards(word,meaning,added,due) VALUES (?,?,?,?)
        ON CONFLICT(word) DO UPDATE SET meaning=excluded.meaning`
      ).run(word, meaning, today, today);
    } else if (cmd === 'known') {
      db.prepare(
        `INSERT INTO cards(word,meaning,added,due,known) VALUES (?,?,?,?,1)
        ON CONFLICT(word) DO UPDATE SET known=1`
      ).run(word, meaning, today, today);
    } else {
      if (!saved.get(word)?.known) throw Error('Use learn on a word marked known.');
      db.prepare('UPDATE cards SET known=0, due=?, level=0 WHERE word=?').run(today, word);
    }
    return print(
      format(db.prepare('SELECT * FROM cards WHERE word=?').get(word)),
      cmd + ' · ' + word + ' — ' + meaning
    );
  } finally {
    db.close();
  }
}

// Let Node print startup diagnostics before opening an interactive prompt.
await new Promise(resolve => setImmediate(resolve));
main().catch(error => {
  console.error('vocab-tracker: ' + clean(error.message));
  if (
    ['EACCES', 'EPERM', 'EROFS'].includes(error.code) ||
    /readonly|unable to open database/i.test(error.message)
  ) {
    console.error(
      'Check the active path with vocab-tracker deck. Use a session with access to that directory or run the command in your own terminal.'
    );
  }
  process.exitCode = 1;
});
