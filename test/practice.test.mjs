import assert from 'node:assert/strict';
import test from 'node:test';
import { drill } from '../skills/vocab-tracker/scripts/practice.mjs';

const cards = ['immutable', 'stale', 'retry', 'cache'].map((word, i) => ({
  word,
  meaning: 'Definition ' + i,
}));

async function play(answers) {
  const lines = [];
  const result = await drill(
    cards,
    async () => {
      assert.ok(answers.length, 'Unexpected prompt');
      return answers.shift();
    },
    text => lines.push(text)
  );
  assert.equal(answers.length, 0);
  return { result, lines };
}

test('a hint, a skip, a first-pass answer and a successful retry count separately', async () => {
  const { result, lines } = await play(['?', 'immutable', 'wrong', '', ' Cache ', 'STALE']);
  assert.deepEqual(result, { correct: 1, assisted: 1, missed: 1, skipped: 1, recovered: 1 });
  assert.ok(lines.includes('i________'));
  assert.equal(lines.filter(line => line.includes('Retry ')).length, 1);
  assert.ok(lines.at(-1).includes('unchanged'));
});

test('quit ends practice immediately and a second miss never loops', async () => {
  assert.equal((await play(['wrong', '/quit'])).result.missed, 1);
  const { result } = await play(['wrong', 'stale', 'retry', 'cache', 'wrong']);
  assert.equal(result.correct, 3);
  assert.equal(result.recovered, 0);
});

test('a perfect round reports first attempts without an empty retry score', async () => {
  const { result, lines } = await play(cards.map(card => card.word));
  assert.equal(result.correct, 4);
  assert.match(lines.at(-2), /4 correct on first try/);
  assert.doesNotMatch(lines.at(-2), /0\/0/);
});
