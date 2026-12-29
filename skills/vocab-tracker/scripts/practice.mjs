/** Extra recall practice is deliberately independent of scheduled grades. */
export function practiceCards(db, limit, missedOnly = false) {
  return db
    .prepare(
      `
    SELECT c.word, c.meaning
    FROM cards c
    LEFT JOIN reviews r ON r.word = c.word
      AND r.day = (SELECT max(day) FROM reviews WHERE word = c.word)
    WHERE c.known = 0 AND (? = 0 OR r.result = 'again')
    ORDER BY CASE WHEN r.result = 'again' THEN 0 ELSE 1 END,
      c.due, c.word
    LIMIT ?
  `
    )
    .all(Number(missedOnly), limit);
}

function hint(word) {
  return word.slice(0, 1) + word.slice(1).replace(/[a-z]/gi, '_');
}

export async function drill(cards, ask, show) {
  const retries = [];
  const result = { correct: 0, assisted: 0, missed: 0, skipped: 0, recovered: 0 };
  show('Type the word · ? hint · Enter skip · /quit stop');
  rounds: for (const round of [cards, retries]) {
    const retry = round === retries;
    for (const [index, card] of round.entries()) {
      show(`\n${retry ? 'Retry ' : ''}${index + 1}/${round.length}  ${card.meaning}`);
      let answer,
        helped = false;
      do {
        answer = (await ask('> ')).trim().toLowerCase();
        if (answer === '?') {
          show(hint(card.word));
          helped = true;
        }
      } while (answer === '?');
      if (answer === '/quit') break rounds;
      if (answer === card.word) {
        if (retry) result.recovered++;
        else if (helped) result.assisted++;
        else result.correct++;
        show('Correct · ' + card.word);
      } else {
        if (!retry) {
          if (answer) {
            result.missed++;
            retries.push(card);
          } else result.skipped++;
        }
        show('Answer · ' + card.word);
      }
    }
  }
  const summary = [
    result.correct + ' correct on first try',
    result.assisted + ' with hints',
    result.skipped + ' skipped',
  ];
  if (result.missed) summary.push(`${result.recovered}/${result.missed} recovered on retry`);
  show('\n' + summary.join(' · '));
  show('Practice only · review dates unchanged');
  return result;
}
