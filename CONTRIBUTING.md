# Contributing to Vocab Tracker

For a glossary change, add a lowercase word, one tab and an original definition to
[words.tsv](skills/vocab-tracker/scripts/words.tsv). Keep the entries sorted
and update the documented count. Use plain English that makes sense in code review.

For a behavior change, describe the use case, add a regression test and run
`npm test`. The skills share the CLI, so check both terminal output and
`--json`. Keep examples synthetic and use a temporary VOCAB_TRACKER_HOME.

Please discuss new dependencies, network access, background activity or storage
changes with maintainers before implementation. Keep pull requests focused.

## Security

Report vulnerabilities privately to a LearnFluent maintainer. Use GitHub's
**Report a vulnerability** button in the Security tab if available. Otherwise
contact a maintainer directly through a private channel. If you need a contact,
open an issue requesting a private channel without including details.

Include the affected revision, platform and a minimal synthetic reproduction.
Never attach real credentials, learner decks, transcripts or private source code.

## Plugin development

Edit the shared skill under `skills/vocab-tracker/`. Keep its entry point short
and place optional teaching instructions in `references/`. The scripts run
directly from the installed skill without a build step.

- `cli.mjs` routes commands and renders results.
- `deck.mjs` matches vocabulary, stores cards and schedules reviews.
- `practice.mjs` selects practice cards and scores spelling attempts.
- `terminal.mjs` handles input, speech, Anki text and interactive quizzes.

Follow the checked-in EditorConfig and Prettier settings. With Prettier 3
available, run `prettier --check "skills/**/*.mjs" "test/*.mjs"`.

For releases, update the package version, portable manifest, both client
manifests and both marketplace entries together. Run `npm test`,
`claude plugin validate .` and `sh test/install.sh`. The latter needs Claude
Code and Codex on PATH and exercises their local plugin caches.
