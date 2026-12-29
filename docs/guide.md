# Using Vocab Tracker

## Build a deck

```sh
vocab-tracker scan README.md                     # preview only
vocab-tracker scan README.md --limit 5 --save    # save the top five new matches
git diff --cached | vocab-tracker scan -          # preview staged changes
vocab-tracker add immutable                      # built-in meaning
vocab-tracker add backpressure "slowing a producer when a consumer falls behind"
vocab-tracker today
vocab-tracker review --limit 5
```

Use `--limit N` to take up to N new words. Matches are ordered by frequency,
then alphabetically. Previously saved and paused words do not count toward
the limit. Repeating a limited save takes the next batch.

The starter glossary contains 164 developer terms. Scans split camelCase and snake_case and try common English endings. Matching is approximate and can miss words or pick the wrong sense. Only glossary entries are detected automatically. Custom cards can be reviewed alongside them. There are no CEFR ratings.

Scans accept a regular UTF-8 text file or stdin up to 2 MiB. Direct symbolic links are rejected on macOS and Linux.

Use `--context` with scan to include up to 220 characters from the start of the first matching line. The scanner omits lines over 1,000 characters and lines that match common credential or email patterns. This filter can miss sensitive data. With `--save` this writes those characters to disk. Rescanning skips existing cards, including paused words. Adding a new meaning to an existing word updates its definition without resetting progress.

## Spelling practice

Run `vocab-tracker practice` for ten definitions. Missed words come first,
followed by the earliest review dates. Use `--limit N` for a shorter or
longer session and `--missed` to focus on active cards last marked again.

Type the English word, **?** for a hint, Enter to skip or **/quit** to stop.
The drill ignores capitalization and gives each wrong answer one retry at
the end. The summary separates first attempts from hints and retries.
Practice leaves due dates, grades and streaks unchanged. The JSON mode
returns only the words and meanings, without source snippets.

## Scheduled review

New cards are due immediately. Press Enter to reveal the meaning, then **g** for good, **a** for again, or **q** to stop. Good answers schedule reviews after 1, 2, 4, 7, 15 and then 30 days. Again resets progress and schedules tomorrow. Dates follow your local calendar. The streak counts consecutive review days through today or yesterday.

| Command | Purpose |
| --- | --- |
| `today` / `stats` | See today's additions or progress totals |
| `list` / `due` | Show all cards or just those ready for review |
| `grade immutable good` | Grade one due card from a script or agent |
| `known stale` / `learn stale` | Pause a word or restart a paused card |
| `speak immutable` | Use macOS say or Linux espeak-ng / espeak in /usr/bin |
| `export > deck.json` | Export cards, snippets and review history |

Add `--json` for machine-readable output except with speak, interactive review and --anki. Export always emits JSON unless you choose the Anki format. Use `--` before paths beginning with a dash.

## Recall and export

- `vocab-tracker lookup immutable` checks your definition first and then the built-in glossary. It never adds a card.
- `vocab-tracker review --reverse --limit 5` shows the definition and reveals only the word when you press Enter. Grade yourself as usual.
- `vocab-tracker missed` lists active words whose last grade was again, including cards due tomorrow. It leaves the schedule alone.
- `vocab-tracker export --anki > words.txt` writes active words and definitions only. Choose a new filename to avoid overwriting an existing file. In Anki import the [text file](https://docs.ankiweb.net/importing/text-files.html) with Basic notes, matching the first field to Front and the second to Back. Preview the import and check duplicate handling. The file specifies tab separation and disables HTML. It carries no due dates or progress.

## Deck access

Run `vocab-tracker deck` or ask the agent to check the active deck with
`deck --json`. This reports the local path and whether the database exists.
Avoid posting this output publicly. It can include your account name.

Both clients need the same deck path to share progress. Use an absolute
`VOCAB_TRACKER_HOME` directory when overriding the default. Agent shells may
filter environment variables or restrict writes outside the project. If the
paths differ, stop before saving. Do not place a real deck in a checkout.

If a sandbox blocks a grade, check `vocab-tracker due` in your own terminal
with the same deck. If the word is still due, run the intended command there,
for example `vocab-tracker grade immutable good`. Verify the result with
`vocab-tracker stats`. You can keep the sandbox restrictions in place.

## Privacy

The local deck lives at `~/.vocab-tracker/deck.sqlite` in plain SQLite. Set `VOCAB_TRACKER_HOME` to a separate directory to isolate projects or tests. Previews, lookups and progress checks work without creating a database. Source lines are omitted by default. Keep exports and decks outside version control. Agent sessions follow the host's own data policies. Use the standalone CLI for sensitive material.
