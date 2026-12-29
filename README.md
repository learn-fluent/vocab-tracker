# Vocab Tracker

Learn English from the code and documentation you read. A local CLI and a shared skill for Claude Code and Codex, by [Learn Fluent](https://learnfluent.app).

```console
$ echo "Mitigate staleCache entries" | vocab-tracker scan -
Preview · 3 new words
  cache              store a result for faster reuse
  mitigate           reduce the severity or impact of a problem
  stale              out of date
```

The CLI runs offline with Node.js 22.13+ and built-in SQLite. No npm dependencies, API keys, GPU, or background watcher. Some Node releases print an experimental SQLite warning on stderr.

## Run from source

While the repository is private, clone it with an authorized GitHub account. The npm package is private and unpublished.

```sh
gh repo clone learn-fluent/vocab-tracker
cd vocab-tracker
npm test
npm install -g .
vocab-tracker --help
```

To skip global installation, replace `vocab-tracker` with `node skills/vocab-tracker/scripts/cli.mjs` in the examples.

## Build a deck

```sh
vocab-tracker scan README.md                     # preview only
vocab-tracker scan README.md --save              # save new matches
git diff --cached | vocab-tracker scan -          # preview staged changes
vocab-tracker add immutable                      # built-in meaning
vocab-tracker add backpressure "slowing a producer when a consumer falls behind"
vocab-tracker today
vocab-tracker review --limit 5
```

The starter glossary contains 164 developer terms. Scans split camelCase and snake_case and try common English endings. Matching is approximate and can miss words or pick the wrong sense. Only glossary entries are detected automatically. Custom cards can be reviewed alongside them. There are no CEFR ratings.

Use `--context` with scan to include up to 220 characters from the start of the first matching line. With `--save` this writes those characters to disk. Rescanning skips existing cards, including paused words. Adding a new meaning to an existing word updates its definition without resetting progress.

## Practice

New cards are due immediately. Press Enter to reveal the meaning, then **g** for good, **a** for again, or **q** to stop. Good answers schedule reviews after 1, 2, 4, 7, 15 and then 30 days. Again resets progress and schedules tomorrow. Dates follow your local calendar. The streak counts consecutive review days through today or yesterday.

| Command | Purpose |
| --- | --- |
| `today` / `stats` | See today's additions or progress totals |
| `list` / `due` | Show all cards or just those ready for review |
| `grade immutable good` | Grade one due card from a script or agent |
| `known stale` / `learn stale` | Pause a word or restart a paused card |
| `speak immutable` | Use macOS say or installed espeak-ng / espeak |
| `export > deck.json` | Export cards, snippets and review history |

Add `--json` for machine-readable output except with speak and interactive review. Export always emits JSON. Use `--` before paths beginning with a dash.

## Claude Code and Codex

Each skill copy includes the whole CLI. No global npm installation is needed. From the repository root, run the relevant commands on macOS or Linux. These skip existing installs.

```sh
# Claude Code
mkdir -p ~/.claude/skills
test -e ~/.claude/skills/vocab-tracker || cp -R skills/vocab-tracker ~/.claude/skills/

# Codex
mkdir -p ~/.agents/skills
test -e ~/.agents/skills/vocab-tracker || cp -R skills/vocab-tracker ~/.agents/skills/
```

Start a new session. Try either prompt.

- Claude Code — `/vocab-tracker Find five useful terms in README.md and explain them in Vietnamese.`
- Codex — `Use $vocab-tracker to quiz me on my due words one at a time.`

The agent uses the same local database when running under the same home directory and environment. Copies must be refreshed manually after upgrades. Remove only the installed skill directories to uninstall the skills. Run `npm uninstall -g @learn-fluent/vocab-tracker` to remove the global CLI.

## Privacy

The local deck lives at `~/.vocab-tracker/deck.sqlite` in plain SQLite. Set `VOCAB_TRACKER_HOME` to a separate directory to isolate projects or tests. Even preview can initialize the database, but only explicit save or editing commands change cards. Source lines are omitted by default. Keep exports and decks outside version control. Agent sessions follow the host's own data policies. Use the standalone CLI for sensitive material.

## Contribute

Run `npm test` from the root. For glossary contributions, add one lowercase English word and an original short definition separated by a tab in `skills/vocab-tracker/scripts/words.tsv`. Include a test for changes to matching or scheduling. Use synthetic examples only.

[MIT](LICENSE)
