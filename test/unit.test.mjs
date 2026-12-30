// Fast checks. The "wiring" tests cover every file in extension/sites, including future ones.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import '../extension/core.js';

const project = new URL('../', import.meta.url);
const extension = new URL('extension/', project);
const read = (name) => readFileSync(new URL(name, extension), 'utf8');

const ids = readdirSync(new URL('sites/', extension)).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));
for (const id of ids) await import(new URL(`sites/${id}.js`, extension));
const { sites, DEFAULTS, WAIT_MS, READY_MS, isHiding, swipeAt } = globalThis.BP;
const manifest = JSON.parse(read('manifest.json'));

test('hides by default, not while paused or disabled', () => {
  assert.equal(isHiding(DEFAULTS, 1000), true);
  assert.equal(isHiding({ enabled: true, pausedUntil: 1001 }, 1000), false);
  assert.equal(isHiding({ enabled: true, pausedUntil: 1000 }, 1000), true);
  assert.equal(isHiding({ enabled: false, pausedUntil: 0 }, 1000), false);
});

test('the second swipe opens after the wait, and only for a while', () => {
  const waitUntil = 1_000_000 + WAIT_MS;
  assert.equal(swipeAt(DEFAULTS, Date.now()), 'first');
  assert.equal(swipeAt({ enabled: true, pausedUntil: 0 }, Date.now()), 'first'); // saved by an older version
  assert.equal(swipeAt({ waitUntil }, waitUntil - 1), 'wait');
  assert.equal(swipeAt({ waitUntil }, waitUntil), 'second');
  assert.equal(swipeAt({ waitUntil }, waitUntil + READY_MS - 1), 'second');
  assert.equal(swipeAt({ waitUntil }, waitUntil + READY_MS), 'first');
});

test('wiring: each site file registers one site named after the file', () => {
  assert.deepEqual(sites.map((site) => site.id), ids);
});

test('wiring: the manifest has one matching entry per site', () => {
  const byMatch = (a, b) => a.matches[0].localeCompare(b.matches[0]);
  const expected = sites.map(({ id, hosts }) => ({
    matches: hosts.map((host) => `https://${host}/*`),
    css: [`sites/${id}.css`],
    js: ['core.js', `sites/${id}.js`, 'content.js'],
    run_at: 'document_start',
  }));
  assert.deepEqual(manifest.content_scripts.toSorted(byMatch), expected.toSorted(byMatch));
});

test('wiring: the popup loads core.js, then every site, then popup.js', () => {
  const scripts = [...read('popup.html').matchAll(/<script src="([^"]+)">/g)].map((m) => m[1]);
  assert.equal(scripts[0], 'core.js');
  assert.equal(scripts.at(-1), 'popup.js');
  assert.deepEqual(scripts.slice(1, -1).toSorted(), ids.map((id) => `sites/${id}.js`).toSorted());
});

test('wiring: files named by the manifest exist', () => {
  for (const file of [manifest.action.default_popup, ...Object.values(manifest.icons)]) {
    assert.ok(existsSync(new URL(file, extension)), file);
  }
});

for (const site of sites) {
  test(`wiring: ${site.id} has scoped CSS that uses its own selectors`, () => {
    const css = read(`sites/${site.id}.css`).replace(/\/\*[\s\S]*?\*\//g, '').trim();
    // One rule per part, one selector per line. Any other top-level rule would hide things always.
    const rules = [...css.matchAll(/^html\[data-boring-websites~="([^"]+)"\] :is\(\n([\s\S]*?)\n\) \{$/gm)];
    const topLevel = css.split('\n').filter((line) => /^[^\s})]/.test(line));
    assert.equal(topLevel.length, rules.length, 'every rule must start with html[data-boring-websites~="<part>"] :is(');
    const inCss = rules.map(([, id, list]) => [id, list.split(',\n').map((selector) => selector.trim())]);
    assert.deepEqual(Object.fromEntries(inCss), Object.fromEntries(site.parts.map((part) => [part.id, part.selectors])));
  });

  test(`wiring: ${site.id} has documentation and browser tests`, () => {
    for (const file of [`docs/sites/${site.id}.md`, `test/sites/${site.id}.test.mjs`]) {
      assert.ok(existsSync(new URL(file, project)), file);
    }
  });
}
