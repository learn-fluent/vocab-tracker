import test from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdtempSync,
  rmSync,
  cpSync,
  writeFileSync,
  symlinkSync,
  statSync,
} from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import {
  day,
  iso,
  grade,
  summary,
  words,
  find,
  openDeck,
  transaction,
} from '../skills/vocab-tracker/scripts/deck.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'vocab-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const run = (args, input = '', fails = false, location = 'claude') => {
    const out = spawnSync(
      process.execPath,
      [
        join(root, location, 'scripts/cli.mjs'),
        ...args,
        ...(args.includes('--anki') ? [] : ['--json']),
      ],
      {
        cwd: root,
        input,
        encoding: 'utf8',
        env: { ...process.env, VOCAB_TRACKER_HOME: join(root, 'data') },
      }
    );
    if (fails) {
      assert.equal(out.status, 1);
      return out.stderr;
    }
    assert.equal(out.status, 0, out.stderr);
    return args.includes('--anki') ? out.stdout : JSON.parse(out.stdout);
  };
  for (const agent of ['claude', 'codex'])
    cpSync('skills/vocab-tracker', join(root, agent), { recursive: true });
  return { root, run };
}

test('glossary and identifier matching', () => {
  assert.ok(words.size >= 160);
  for (const [key, meaning] of words) {
    assert.match(key, /^[a-z]+$/);
    assert.ok(meaning);
  }
  const hits = find('HTTPRetryQueue retries skipped_entries deprecated immutable', words);
  assert.equal(hits[0].word, 'retry');
  assert.equal(hits[0].hits, 2);
  assert.deepEqual(hits.map(c => c.word).sort(), [
    'deprecated',
    'immutable',
    'queue',
    'retry',
    'skip',
  ]);
});

test('preview is read only, saves deduplicate and omit source by default', t => {
  const { run, root } = fixture(t);
  writeFileSync(join(root, 'my file.md'), 'private_example staleCache');
  assert.equal(run(['scan', 'my file.md']).length, 2);
  assert.equal(run(['list']).length, 0);
  run(['scan', 'my file.md', '--save']);
  assert.deepEqual(run(['scan', 'my file.md', '--save']), []);
  const data = run(['export'], '', false, 'codex');
  assert.equal(data.cards.length, 2);
  assert.ok(!JSON.stringify(data).includes('private_example'));
  assert.equal(run(['today']).added, 2);
});

test('explicit context, custom terms and edits preserve review progress', t => {
  const { run } = fixture(t);
  run(['scan', '-', '--context', '--save'], 'mitigate\timpact');
  assert.equal(run(['list'])[0].context, 'mitigate impact');
  run(['add', 'Throttling', 'giới hạn tốc độ']);
  run(['grade', 'throttling', 'good']);
  assert.equal(run(['add', 'throttling', 'limiting the rate']).level, 1);
  assert.equal(run(['stats']).reviewed, 1);
  assert.equal(run(['due']).length, 1);
  assert.match(run(['grade', 'throttling', 'good'], '', true), /No due card/);
  assert.equal(run(['export']).reviews.length, 1);
});

test('known words stay hidden until explicitly resumed', t => {
  const { run } = fixture(t);
  run(['known', 'stale']);
  assert.deepEqual(run(['scan', '-', '--save'], 'stale'), []);
  assert.deepEqual(run(['due']), []);
  run(['learn', 'stale']);
  assert.equal(run(['due'])[0].word, 'stale');
});

test('reject invalid commands, unsafe words and invalid grades', t => {
  const { run } = fixture(t);
  for (const args of [
    ['scan'],
    ['add', '-bad'],
    ['add', 'word;echo', 'x'],
    ['add', 'xyz'],
    ['today', '--save'],
    ['grade', 'retry', 'great'],
    ['review'],
  ])
    run(args, '', true);
});

test('calendar, review intervals, streak and reset', t => {
  const { root } = fixture(t);
  const db = openDeck(root);
  t.after(() => db.close());
  const start = day(new Date(2026, 11, 31, 23, 59));
  assert.equal(iso(start + 1), '2027-01-01');
  db.exec(`INSERT INTO cards(word,meaning,added,due) VALUES ('test','check',0,0)`);
  let now = start;
  for (const n of [1, 2, 4, 7, 15, 30, 30]) {
    assert.equal(grade(db, 'test', 'good', now).due, iso(now + n));
    if (now === start + 1) assert.equal(summary(db, now + 1).streak, 2);
    now += n;
  }
  assert.equal(summary(db, now).streak, 0);
  assert.equal(grade(db, 'test', 'again', now).due, iso(now + 1));
  assert.equal(grade(db, 'test', 'good', now + 1).due, iso(now + 2));
  assert.throws(() =>
    transaction(db, () => {
      db.exec('DELETE FROM cards');
      throw Error('rollback');
    })
  );
  assert.equal(summary(db, now).total, 1);
});

test('lookup does not add a card and prefers the learner definition', t => {
  const { run } = fixture(t);
  assert.equal(run(['lookup', 'CACHE']).saved, false);
  assert.equal(run(['stats']).total, 0);
  run(['add', 'cache', 'bộ nhớ đệm']);
  assert.equal(run(['lookup', 'cache']).meaning, 'bộ nhớ đệm');
});

test('missed uses the latest grade, excluding paused cards', t => {
  const { root, run } = fixture(t);
  for (const word of ['cache', 'retry', 'stale']) run(['add', word]);
  const db = openDeck(join(root, 'data'));
  db.exec('UPDATE cards SET added=added-1, due=due-1');
  for (const word of ['cache', 'retry', 'stale']) grade(db, word, 'again', day() - 1);
  db.close();
  run(['known', 'stale']);
  run(['grade', 'retry', 'good']);
  assert.deepEqual(
    run(['missed']).map(c => c.word),
    ['cache']
  );
});

test('context suppresses likely secrets and cleans terminal controls', t => {
  const { run } = fixture(t);
  run(
    ['scan', '-', '--save', '--context'],
    'cache API_KEY=demo123\nretry x@example.org\nmitigate\x1b[0m impact'
  );
  const output = JSON.stringify(run(['export']));
  for (const value of ['demo123', 'example.org', '\\u001b']) assert.ok(!output.includes(value));
});

test('Anki text contains only active word and meaning, with quotes escaped', t => {
  const { run } = fixture(t);
  run(['scan', '-', '--save', '--context'], 'cache internal example');
  run(['add', 'cache', 'a "quick" copy']);
  run(['known', 'stale']);
  assert.equal(
    run(['export', '--anki']),
    '#separator:tab\n#html:false\n"cache"\t"a ""quick"" copy"\n'
  );
});

test('reject oversized, linked and binary inputs before saving', t => {
  const { run, root } = fixture(t);
  writeFileSync(join(root, 'large'), Buffer.alloc(2097153, 97));
  assert.match(run(['scan', 'large', '--save'], '', true), /2 MiB/);
  symlinkSync('large', join(root, 'link'));
  run(['scan', 'link', '--save'], '', true);
  assert.match(run(['scan', '-', '--save'], 'cache\0', true), /binary/);
  assert.equal(run(['stats']).total, 0);
  assert.equal(existsSync(join(root, 'data')), false);
  run(['add', 'immutable']);
  if (process.platform !== 'win32')
    assert.equal(statSync(join(root, 'data', 'deck.sqlite')).mode & 0o077, 0);
});

test('reject misplaced flags and option-like speech arguments', t => {
  const { run } = fixture(t);
  for (const args of [
    ['list', '--reverse'],
    ['scan', '-', '--anki'],
  ])
    run(args, '', true);
  const out = spawnSync(
    process.execPath,
    ['skills/vocab-tracker/scripts/cli.mjs', 'speak', '--', '-o'],
    { encoding: 'utf8' }
  );
  assert.equal(out.status, 1);
  assert.match(out.stderr, /one English word/);
});

test('read-only commands do not create a deck and respect its configured path', t => {
  const { run, root } = fixture(t);
  const file = join(root, 'data', 'deck.sqlite');
  assert.deepEqual(run(['deck']), { file, exists: false });
  run(['scan', '-'], 'staleCache');
  run(['lookup', 'immutable']);
  assert.deepEqual(run(['due']), []);
  assert.equal(existsSync(join(root, 'data')), false);
  run(['add', 'stale']);
  assert.deepEqual(run(['deck']), { file, exists: true });
  const db = openDeck(join(root, 'data'), true);
  assert.throws(() => db.exec('DELETE FROM cards'), /readonly/);
  db.close();
  assert.equal(run(['stats']).total, 1);
});

test('scan limits unique new matches after ranking and filtering existing words', t => {
  const { run } = fixture(t);
  const input = 'stale stale stale retryQueue retry cache';
  run(['known', 'stale']);
  assert.deepEqual(
    run(['scan', '-', '--limit', '1'], input).map(c => c.word),
    ['retry']
  );
  assert.equal(run(['stats']).total, 1);
  assert.deepEqual(
    run(['scan', '-', '--limit', '2', '--save'], input).map(c => c.word),
    ['retry', 'cache']
  );
  assert.deepEqual(
    run(['scan', '-'], input).map(c => c.word),
    ['queue']
  );
  for (const n of ['0', '1.5', '1e3', '9007199254740992'])
    run(['scan', '-', '--limit', n, '--save'], input, true);
  assert.equal(run(['stats']).total, 3);
});

test('practice is read only, prioritizes misses and excludes private context and paused cards', t => {
  const { run, root } = fixture(t);
  assert.deepEqual(run(['practice']), []);
  assert.equal(existsSync(join(root, 'data')), false);
  run(['scan', '-', '--save', '--context'], 'cache stale immutable');
  run(['grade', 'stale', 'again']);
  run(['known', 'immutable']);
  const before = run(['export']);
  const queue = run(['practice'], '', false, 'codex');
  assert.deepEqual(
    queue.map(c => c.word),
    ['stale', 'cache']
  );
  assert.deepEqual(Object.keys(queue[0]), ['word', 'meaning']);
  assert.deepEqual(run(['practice', '--missed']), queue.slice(0, 1));
  assert.deepEqual(run(['practice', '--limit', '1']), queue.slice(0, 1));
  assert.deepEqual(run(['export']), before);
  run(['due', '--missed'], '', true);
  run(['practice', '--save'], '', true);
});
