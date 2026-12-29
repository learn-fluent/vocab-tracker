<h1 align="center">
<img src="assets/icon.svg" width="140" alt="Vocab Tracker">
<br>Vocab Tracker
</h1><br>

[![License MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js 22.13+](https://img.shields.io/badge/node-22.13%2B-339933.svg)](https://nodejs.org)
[![Claude Code and Codex](https://img.shields.io/badge/skill-Claude%20Code%20%2B%20Codex-7454C8.svg)](skills/vocab-tracker/SKILL.md)
[![Contributions welcome](https://img.shields.io/badge/contributions-welcome-E1523D.svg)](CONTRIBUTING.md)

Vocab Tracker turns English words from your code, docs and terminal into
flashcards you can review in the terminal, Claude Code or Codex.

A project by **[LearnFluent](https://learnfluent.app)**.

- **Skill guide** · [skills/vocab-tracker/SKILL.md](skills/vocab-tracker/SKILL.md)
- **Documentation** · [CLI commands, reviews and Anki export](docs/guide.md)
- **Source code** · [learn-fluent/vocab-tracker](https://github.com/learn-fluent/vocab-tracker)
- **Contributing** · [CONTRIBUTING.md](CONTRIBUTING.md)
- **Bug reports** · [GitHub Issues](https://github.com/learn-fluent/vocab-tracker/issues)
- **Security reports** · [Private reporting instructions](CONTRIBUTING.md#security)

Try it with a line from a code review.

```console
$ echo "Mitigate staleCache entries" | vocab-tracker scan -
Preview · 3 new words
  cache              store a result for faster reuse
  mitigate           reduce the severity or impact of a problem
  stale              out of date
```

What you can do
----------------------

- Find words inside identifiers like `retryQueue` and `stale_cache`.
- Start with 164 developer terms and add definitions in your own language.
- Recall a meaning from a word or work backwards from the definition.
- Revisit missed words and track your daily streak.
- Share one local SQLite deck across both skills and the CLI.
- Export active cards to Anki or keep a JSON copy of the full deck.

Installation
----------------------

Use Node.js 22.13 or newer. The CLI runs offline with no runtime packages,
GPU or API key. Some versions of Node print a SQLite warning on stderr.

Clone the repository with an account that has access.

    git clone https://github.com/learn-fluent/vocab-tracker.git
    cd vocab-tracker

For the **CLI**, install from this checkout.

    npm install -g . --ignore-scripts
    vocab-tracker scan README.md
    vocab-tracker add immutable
    vocab-tracker review --reverse

For **Claude Code**, copy the self-contained skill on macOS or Linux.

    mkdir -p ~/.claude/skills
    test -e ~/.claude/skills/vocab-tracker || cp -R skills/vocab-tracker ~/.claude/skills/

For **Codex**, use the same skill folder.

    mkdir -p ~/.agents/skills
    test -e ~/.agents/skills/vocab-tracker || cp -R skills/vocab-tracker ~/.agents/skills/

The skill commands skip existing copies. To upgrade, compare your installed
copy with this checkout and replace it after saving your edits. The skills
work without a global CLI install. Start a new session and try these prompts.

    /vocab-tracker Find five useful words in README.md and explain them in Vietnamese.

    Use $vocab-tracker to quiz me on my due words, one at a time.

Privacy
----------------------

Scans preview matches. Use `--save` to add cards and `--context` only when
you want source lines included. The CLI has no network client, background
watcher or install hook. Agent sessions follow the host's data policies.
Keep the [local deck and exports](docs/guide.md#privacy) out of version control.

Testing
----------------------

From the repository root, run the tests with Node alone.

    node --test test/*.test.mjs

Code of Conduct
----------------------

Treat learners and contributors with respect. Give feedback on the work
and make room for people learning English. Keep personal information and
private code out of examples. Maintainers may remove harassment or abuse.

Call for Contributions
----------------------

Found a word that trips you up in a pull request? Suggest a clear definition,
share a small synthetic example, or help us improve how Vocab Tracker
recognizes words. We also welcome testing on different terminals and
feedback on the practice prompts.

Read the [contribution guide](CONTRIBUTING.md) before sending a change.
