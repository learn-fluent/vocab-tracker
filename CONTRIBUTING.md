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
