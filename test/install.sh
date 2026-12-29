#!/bin/sh
# Optional integration test. Only use disposable profiles and the local plugin.
set -eu
cd "$(dirname "$0")/.."
sandbox=$(mktemp -d)
trap 'rm -rf "$sandbox"' EXIT
export HOME="$sandbox" CLAUDE_CONFIG_DIR="$sandbox/claude" CODEX_HOME="$sandbox/codex"
export VOCAB_TRACKER_HOME="$sandbox/deck" CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1
mkdir -p "$CLAUDE_CONFIG_DIR" "$CODEX_HOME" "$sandbox/source"
cp -R .agents .claude-plugin .codex-plugin assets skills plugin.json LICENSE "$sandbox/source/"
version=$(node -p 'require("./package.json").version')
cd "$sandbox/source"

plugin=vocab-tracker@vocab-tracker-local
claude plugin marketplace add ./
claude plugin install "$plugin"
claude plugin details "$plugin"
codex plugin marketplace add ./
codex plugin add "$plugin"
codex plugin list --marketplace vocab-tracker-local --json > "$sandbox/status.json"
node -e 'const {installed}=require(process.argv[1]); if (!installed.some(p => p.enabled && p.pluginId===process.argv[2])) process.exit(1)' "$sandbox/status.json" "$plugin"

entry="plugins/cache/vocab-tracker-local/vocab-tracker/$version/skills/vocab-tracker/scripts/cli.mjs"
cd "$sandbox"
node "$CLAUDE_CONFIG_DIR/$entry" add immutable --json
node "$CODEX_HOME/$entry" grade immutable good --json
node "$CLAUDE_CONFIG_DIR/$entry" stats --json > stats.json
node -e 'const {reviewed,due}=require("./stats.json"); if (reviewed!==1 || due!==0) process.exit(1)'
echo "Both installed copies share review progress."
