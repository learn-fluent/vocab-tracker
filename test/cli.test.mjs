import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, cpSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import {
  day,
  iso,
  grade,
  summary,
  words,
  find,
  openDeck,
  transaction,
} from '../skills/vocab-tracker/scripts/deck.mjs'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'vocab-test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const run = (args, input = '', fails = false, location = 'claude') => {
    const out = spawnSync(
      process.execPath,
      [join(root, location, 'scripts/cli.mjs'), ...args, '--json'],
      {
        cwd: root,
        input,
        encoding: 'utf8',
        env: { ...process.env, VOCAB_TRACKER_HOME: join(root, 'data') },
      },
    )
    if (fails) {
      assert.equal(out.status, 1)
      return out.stderr
    }
    assert.equal(out.status, 0, out.stderr)
    return JSON.parse(out.stdout)
  }
  for (const agent of ['claude', 'codex'])
    cpSync('skills/vocab-tracker', join(root, agent), { recursive: true })
  return { root, run }
}

test('glossary and identifier matching', () => {
  assert.ok(words.size >= 160)
  for (const [key, meaning] of words) {
    assert.match(key, /^[a-z]+$/)
    assert.ok(meaning)
  }
  const hits = find(
    'HTTPRetryQueue retries skipped_entries deprecated immutable',
    words,
  )
  assert.equal(hits[0].word, 'retry')
  assert.equal(hits[0].hits, 2)
  assert.deepEqual(hits.map((c) => c.word).sort(), [
    'deprecated',
    'immutable',
    'queue',
    'retry',
    'skip',
  ])
})

test('preview is read only, saves deduplicate and omit source by default', (t) => {
  const { run, root } = fixture(t)
  writeFileSync(join(root, 'my file.md'), 'private_example staleCache')
  assert.equal(run(['scan', 'my file.md']).length, 2)
  assert.equal(run(['list']).length, 0)
  run(['scan', 'my file.md', '--save'])
  assert.deepEqual(run(['scan', 'my file.md', '--save']), [])
  const data = run(['export'], '', false, 'codex')
  assert.equal(data.cards.length, 2)
  assert.ok(!JSON.stringify(data).includes('private_example'))
  assert.equal(run(['today']).added, 2)
})

test('explicit context, custom terms and edits preserve review progress', (t) => {
  const { run } = fixture(t)
  run(['scan', '-', '--context', '--save'], 'mitigate\timpact')
  assert.equal(run(['list'])[0].context, 'mitigate impact')
  run(['add', 'Throttling', 'giới hạn tốc độ'])
  run(['grade', 'throttling', 'good'])
  assert.equal(run(['add', 'throttling', 'limiting the rate']).level, 1)
  assert.equal(run(['stats']).reviewed, 1)
  assert.equal(run(['due']).length, 1)
  assert.match(run(['grade', 'throttling', 'good'], '', true), /No due card/)
  assert.equal(run(['export']).reviews.length, 1)
})

test('known words stay hidden until explicitly resumed', (t) => {
  const { run } = fixture(t)
  run(['known', 'stale'])
  assert.deepEqual(run(['scan', '-', '--save'], 'stale'), [])
  assert.deepEqual(run(['due']), [])
  run(['learn', 'stale'])
  assert.equal(run(['due'])[0].word, 'stale')
})

test('reject invalid commands, unsafe words and invalid grades', (t) => {
  const { run } = fixture(t)
  for (const args of [
    ['scan'],
    ['add', '-bad'],
    ['add', 'word;echo', 'x'],
    ['add', 'xyz'],
    ['today', '--save'],
    ['grade', 'retry', 'great'],
    ['review'],
  ])
    run(args, '', true)
})

test('calendar, review intervals, streak and reset', (t) => {
  const { root } = fixture(t)
  const db = openDeck(root)
  t.after(() => db.close())
  const start = day(new Date(2026, 11, 31, 23, 59))
  assert.equal(iso(start + 1), '2027-01-01')
  db.exec(
    `INSERT INTO cards(word,meaning,added,due) VALUES ('test','check',0,0)`,
  )
  let now = start
  for (const n of [1, 2, 4, 7, 15, 30, 30]) {
    assert.equal(grade(db, 'test', 'good', now).due, iso(now + n))
    if (now === start + 1) assert.equal(summary(db, now + 1).streak, 2)
    now += n
  }
  assert.equal(summary(db, now).streak, 0)
  assert.equal(grade(db, 'test', 'again', now).due, iso(now + 1))
  assert.equal(grade(db, 'test', 'good', now + 1).due, iso(now + 2))
  assert.throws(() =>
    transaction(db, () => {
      db.exec('DELETE FROM cards')
      throw Error('rollback')
    }),
  )
  assert.equal(summary(db, now).total, 1)
})
