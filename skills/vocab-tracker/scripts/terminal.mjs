/** Terminal-only I/O. Keep the deck independent of input streams and speech. */
import { openSync, readSync, closeSync, constants, fstatSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { drill } from './practice.mjs';
import { clean, grade } from './deck.mjs';

export function pronounce(word) {
  const programs =
    process.platform === 'darwin'
      ? ['/usr/bin/say']
      : process.platform === 'linux'
        ? ['/usr/bin/espeak-ng', '/usr/bin/espeak']
        : [];
  for (const program of programs) {
    const job = spawnSync(program, [word], {
      stdio: 'ignore',
      timeout: 15000,
      shell: false,
    });
    if (job.status === 0) return;
  }
  throw Error('Speech needs macOS say or Linux espeak-ng / espeak under /usr/bin.');
}

// Read a bounded snapshot, including when a pipe has no declared size.
export function scanInput(source) {
  const stdin = source === '-';
  const fd = stdin
    ? 0
    : openSync(source, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW);
  try {
    if (!stdin && !fstatSync(fd).isFile()) throw Error('Choose a regular text file.');
    const max = 2 * 1024 * 1024;
    const buffer = Buffer.alloc(max + 1);
    let size = 0;
    while (size <= max) {
      const count = readSync(fd, buffer, size, buffer.length - size, null);
      if (!count) break;
      size += count;
    }
    if (size > max) throw Error('Scan up to 2 MiB at a time.');
    const input = buffer.subarray(0, size);
    if (input.includes(0)) throw Error('Expected UTF-8 text, received binary data.');
    return new TextDecoder('utf-8', { fatal: true }).decode(input);
  } finally {
    if (!stdin) closeSync(fd);
  }
}

export function ankiText(cards) {
  const lines = ['#separator:tab', '#html:false'];
  for (const card of cards) {
    if (card.known) continue;
    const field = text => '"' + clean(text).replaceAll('"', '""') + '"';
    lines.push(field(card.word) + '\t' + field(card.meaning));
  }
  return lines.join('\n');
}

export async function quiz(db, cards, reverse) {
  if (!cards.length) return console.log('All caught up. Scan a file with --save to add words.');
  if (!process.stdin.isTTY) throw Error('For scripts, use due --json and grade instead.');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (const [i, card] of cards.entries()) {
      console.log(
        '\n' + (i + 1) + '/' + cards.length + '  ' + (reverse ? card.meaning : card.word)
      );
      if (!reverse && card.context) console.log('  ' + card.context);
      if ((await rl.question('Enter to reveal, q to quit > ')) === 'q') break;
      console.log(reverse ? card.word : card.meaning);
      let answer;
      do {
        answer = (await rl.question('[g]ood  [a]gain  [q]uit > ')).trim().toLowerCase();
      } while (!['g', 'a', 'q', 'again', 'good'].includes(answer));
      if (answer === 'q') break;
      console.log(
        'Next review · ' + grade(db, card.word, answer.startsWith('g') ? 'good' : 'again').due
      );
    }
  } finally {
    rl.close();
  }
}

export async function practice(cards, missedOnly) {
  if (!cards.length)
    return console.log(
      missedOnly
        ? 'No missed words to practice.'
        : 'No active cards. Try vocab-tracker add immutable.'
    );
  if (!process.stdin.isTTY) throw Error('Use practice --json for a scripted drill.');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await drill(cards, prompt => rl.question(prompt), console.log);
  } finally {
    rl.close();
  }
}
