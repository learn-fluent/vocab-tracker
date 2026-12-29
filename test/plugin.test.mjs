import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const read = file => JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));
const pkg = read('package.json');
const portable = read('plugin.json');
const claude = read('.claude-plugin/plugin.json');
const codex = read('.codex-plugin/plugin.json');

test('all plugin clients expose the same release and local skill', () => {
  for (const manifest of [portable, claude, codex]) {
    assert.equal(manifest.name, 'vocab-tracker');
    assert.equal(manifest.version, pkg.version);
    assert.equal(manifest.description, pkg.description);
    assert.equal(manifest.license, pkg.license);
    assert.equal(manifest.hooks, undefined);
    assert.equal(manifest.mcpServers, undefined);
  }
  assert.deepEqual(portable.extensions['com.openai'].interface, codex.interface);
  assert.equal(codex.skills, './skills/');
  for (const file of [
    codex.interface.logo,
    codex.interface.composerIcon,
    pkg.bin[portable.name],
    'skills/vocab-tracker/SKILL.md',
    'skills/vocab-tracker/references/practice.md',
  ]) {
    assert.ok(existsSync(new URL('../' + file, import.meta.url)), file);
  }
});

test('both marketplace entries install from this checkout', () => {
  const a = read('.claude-plugin/marketplace.json');
  const b = read('.agents/plugins/marketplace.json');
  for (const catalog of [a, b]) {
    assert.equal(catalog.name, 'vocab-tracker-local');
    assert.equal(catalog.plugins.length, 1);
    assert.equal(catalog.plugins[0].name, portable.name);
    assert.equal(catalog.plugins[0].version, pkg.version);
  }
  assert.equal(a.plugins[0].source, './');
  assert.deepEqual(b.plugins[0].source, { source: 'local', path: './' });
});
