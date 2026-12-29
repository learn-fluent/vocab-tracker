import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';

export const words = new Map(
  readFileSync(new URL('./words.tsv', import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .map(line => line.split('\t'))
);

export function clean(value) {
  return value
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function base(token, dictionary) {
  const forms = [
    token,
    token.replace(/ies$/, 'y'),
    token.replace(/s$/, ''),
    token.replace(/es$/, ''),
    token.replace(/ied$/, 'y'),
    token.replace(/ed$/, 'e'),
    token.replace(/ing$/, 'e'),
    token.replace(/(ed|ing)$/, ''),
    token.replace(/(.)\1(ed|ing)$/, '$1'),
  ];
  return forms.find(form => dictionary.has(form));
}

// Skip the entire line instead of trying to isolate a credential inside it.
function snippet(line) {
  if (line.length > 1000) return null;
  const text = clean(line);
  if (
    /password|passwd|secret|token|api[ _-]?key|authorization|bearer|private[ _-]?key|cookie|github_pat_|gh[pousr]_|sk-|[\w.+-]+@|[a-z0-9_=-]{32}/i.test(
      text
    )
  )
    return null;
  return text.slice(0, 220);
}

export function find(text, dictionary, context = false) {
  const found = new Map();
  for (const line of text.split(/\r?\n/)) {
    const parts = line
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
      .toLowerCase();
    for (const token of parts.match(/[a-z]{3,}/g) ?? []) {
      const word = base(token, dictionary);
      if (!word) continue;
      if (!found.has(word))
        found.set(word, {
          word,
          meaning: dictionary.get(word),
          ...(context ? { context: snippet(line) } : {}),
          hits: 0,
        });
      found.get(word).hits++;
    }
  }
  return [...found.values()].sort((a, b) => b.hits - a.hits || a.word.localeCompare(b.word));
}

// Convert local calendar dates to integer days so DST never shifts a review.
export function day(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}
export const iso = n => new Date(n * 86400000).toISOString().slice(0, 10);
export const intervals = [1, 2, 4, 7, 15, 30];

function deckDirectory() {
  return resolve(process.env.VOCAB_TRACKER_HOME || join(homedir(), '.vocab-tracker'));
}

export function deckInfo(dir = deckDirectory()) {
  const file = join(dir, 'deck.sqlite');
  const stat = statSync(file, { throwIfNoEntry: false });
  if (stat && !stat.isFile()) throw Error('Expected a regular deck.sqlite file.');
  return { file, exists: Boolean(stat) };
}

export function openDeck(dir = deckDirectory(), readOnly = false) {
  const { file, exists } = deckInfo(dir);
  // Preview and lookup must work in a read-only sandbox, even before the first save.
  if (readOnly && exists) {
    const db = new DatabaseSync(file, { readOnly: true });
    db.exec('PRAGMA busy_timeout = 5000');
    return db;
  }
  if (!readOnly) mkdirSync(dir, { recursive: true, mode: 0o700 });
  const previousMask = process.umask(0o077);
  let db;
  try {
    db = new DatabaseSync(readOnly ? ':memory:' : file);
  } finally {
    process.umask(previousMask);
  }
  db.exec(`
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS cards (
      word TEXT PRIMARY KEY, meaning TEXT NOT NULL, context TEXT,
      added INTEGER NOT NULL, due INTEGER NOT NULL, level INTEGER DEFAULT 0,
      known INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS reviews (
      word TEXT, day INTEGER, result TEXT, PRIMARY KEY(word, day)
    );
  `);
  return db;
}

export function transaction(db, action) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = action();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function grade(db, word, result, today = day()) {
  if (!['again', 'good'].includes(result)) throw Error('Choose again or good.');
  return transaction(db, () => {
    const card = db
      .prepare('SELECT * FROM cards WHERE word=? AND known=0 AND due<=?')
      .get(word, today);
    if (!card) throw Error('No due card for ' + word + '.');
    const level = result === 'good' ? Math.min(card.level + 1, intervals.length) : 0;
    const due = today + intervals[Math.max(level - 1, 0)];
    db.prepare('UPDATE cards SET level=?, due=? WHERE word=?').run(level, due, word);
    db.prepare('INSERT OR REPLACE INTO reviews VALUES (?,?,?)').run(word, today, result);
    return { word, result, due: iso(due) };
  });
}

export function summary(db, today = day()) {
  const counts = db
    .prepare(
      `SELECT count(*) AS total, count(*) FILTER(WHERE known=1) AS known,
    count(*) FILTER(WHERE added=?) AS added, count(*) FILTER(WHERE known=0 AND due<=?) AS due
    FROM cards`
    )
    .get(today, today);
  const dates = new Set(
    db
      .prepare('SELECT DISTINCT day FROM reviews')
      .all()
      .map(r => r.day)
  );
  let streak = 0;
  const start = dates.has(today) ? today : today - 1;
  while (dates.has(start - streak)) streak++;
  const reviewed = db.prepare('SELECT count(*) AS n FROM reviews WHERE day=?').get(today).n;
  return { ...counts, reviewed, streak };
}
