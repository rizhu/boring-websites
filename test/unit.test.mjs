import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import '../extension/logic.js';

const { DEFAULTS, FEED_SELECTORS, isHiding, isHomeFeed, pinnedPostPath } = globalThis.LNS;
const extension = new URL('../extension/', import.meta.url);
const read = (name) => readFileSync(new URL(name, extension), 'utf8');

test('only the home feed counts as the feed', () => {
  for (const path of ['/feed', '/feed/']) assert.equal(isHomeFeed(path), true, path);
  for (const path of ['/', '/feed/update/urn:li:activity:1/', '/feedback/', '/messaging/', '/in/feed/']) {
    assert.equal(isHomeFeed(path), false, path);
  }
});

test('hides by default, not while paused or disabled', () => {
  assert.equal(isHiding(DEFAULTS, 1000), true);
  assert.equal(isHiding({ enabled: true, pausedUntil: 1001 }, 1000), false);
  assert.equal(isHiding({ enabled: true, pausedUntil: 1000 }, 1000), true);
  assert.equal(isHiding({ enabled: false, pausedUntil: 0 }, 1000), false);
});

test('pinned post links resolve to the post page, and only for real post URNs', () => {
  assert.equal(
    pinnedPostPath('?highlightedUpdateUrn=urn%3Ali%3Aactivity%3A7123&origin=NOTIFICATION'),
    '/feed/update/urn:li:activity:7123/',
  );
  for (const search of ['', '?highlightedUpdateUrn=', '?highlightedUpdateUrn=urn:li:activity:1/../../x', '?highlightedUpdateUrn=//evil.example']) {
    assert.equal(pinnedPostPath(search), null, search);
  }
});

test('feed.css and logic.js use the same selectors', () => {
  const css = read('feed.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const lists = [...css.matchAll(/:is\(([\s\S]*?)\n\)/g)].map((m) => m[1].split(',').map((s) => s.trim()));
  assert.equal(lists.length, 2);
  for (const list of lists) assert.deepEqual(list, FEED_SELECTORS);
});

test('the DOM probe checks the same selectors', () => {
  const probe = readFileSync(new URL('../tools/probe-feed-dom.js', import.meta.url), 'utf8');
  for (const selector of FEED_SELECTORS) assert.ok(probe.includes(`'${selector}'`), selector);
});

test('every file the manifest names exists', () => {
  const manifest = JSON.parse(read('manifest.json'));
  const files = [
    manifest.action.default_popup,
    ...Object.values(manifest.icons),
    ...manifest.content_scripts.flatMap((entry) => [...entry.css, ...entry.js]),
  ];
  for (const file of files) assert.ok(existsSync(new URL(file, extension)), file);
});
