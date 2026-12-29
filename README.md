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
- Practice spelling with hints and one retry per missed word.
- Revisit missed words and track your daily streak.
- Share one local SQLite deck across both skills and the CLI.
- Export active cards to Anki or keep a JSON copy of the full deck.

Installation
----------------------

Use Node.js 22.13 or newer. The CLI runs offline with no runtime packages,
GPU or API key. Some versions of Node print a SQLite warning on stderr.

Clone the repository into a clean folder.

    git clone https://github.com/learn-fluent/vocab-tracker.git
    cd vocab-tracker

### Claude Code

Run these commands from the repository root.

    claude plugin marketplace add ./
    claude plugin install vocab-tracker@vocab-tracker-local

Start a new Claude Code session and try the namespaced skill.

    /vocab-tracker:vocab-tracker Find five terms in README.md and explain them in Vietnamese.

### Codex

    codex plugin marketplace add ./
    codex plugin add vocab-tracker@vocab-tracker-local

Open a new Codex session and try a practice prompt.

    Use $vocab-tracker to save immutable and quiz me on it.

Both plugins include the CLI. Keep the checkout in place for local marketplace
updates. Use a clean clone because a local install can copy the entire directory
into the plugin cache. If you previously copied the skill by hand, move the old
skill folder out of the discovery path to avoid duplicate entries. Your deck
lives separately in `~/.vocab-tracker` by default.

If your session is read-only, previews and lookups still work. Saving and
grading require write access to the deck directory. See the
[deck and permissions guide](docs/guide.md#deck-access) for how to check the
location and finish a review without changing your sandbox settings.

### Standalone CLI

For direct use from the terminal, install the optional command.

    npm install -g . --ignore-scripts
    vocab-tracker scan README.md --limit 5
    vocab-tracker scan README.md --limit 5 --save
    vocab-tracker practice --limit 5

Use `practice` to rehearse without changing review dates. Use `review` when
you want to grade cards and schedule the next review. To retry just the
words you last marked **again**, run `vocab-tracker practice --missed`.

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

With both client CLIs installed, test the local marketplaces in temporary
profiles. The test saves a sample word in one client’s plugin and grades it
with the other. It does not start a model session.

    sh test/install.sh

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
