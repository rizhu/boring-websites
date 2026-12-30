import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import '../../extension/core.js';
import '../../extension/sites/linkedin.js';
import { becomes, finish, fixture, startExtension, visible, waitFor } from '../harness.mjs';

const site = globalThis.BP.sites.find(({ id }) => id === 'linkedin');
const FEED = 'https://www.linkedin.com/feed/';
const POST = '.post [role=listitem]';
const modern = fixture('linkedin/modern');
const legacy = fixture('linkedin/legacy');

let ext;
before(async () => { ext = await startExtension(); }, { timeout: 30_000 });
after(() => ext?.stop());
beforeEach(() => ext.reset());

test('only the home feed is hidden', () => {
  for (const pathname of ['/feed', '/feed/']) assert.equal(site.hidesOn({ pathname }), true, pathname);
  for (const pathname of ['/', '/feed/update/urn:li:activity:1/', '/feedback/', '/messaging/', '/in/feed/']) {
    assert.equal(site.hidesOn({ pathname }), false, pathname);
  }
});

test('pinned post links resolve to the post page, and only for real post URNs', () => {
  assert.equal(
    site.redirect({ search: '?highlightedUpdateUrn=urn%3Ali%3Aactivity%3A7123&origin=NOTIFICATION' }),
    '/feed/update/urn:li:activity:7123/',
  );
  for (const search of ['', '?highlightedUpdateUrn=', '?highlightedUpdateUrn=urn:li:activity:1/../../x', '?highlightedUpdateUrn=//evil.example']) {
    assert.equal(site.redirect({ search }), null, search);
  }
});

test('hides the posts, shows the notice, and leaves the rest of the page alone', async () => {
  const page = await ext.open(FEED, modern);
  assert.equal(await visible(page, POST), false);
  for (const part of ['nav', '[aria-label="Sidebar"]', '[aria-label="Aside"]']) {
    assert.equal(await visible(page, part), true, part);
  }
  const notice = await page.eval(`getComputedStyle(document.querySelector('[data-testid=mainFeed]'), '::before').content`);
  assert.match(notice, /Feed hidden/);
  await finish(page);
});

test('a hidden feed stops loading posts, and a shown one resumes', async () => {
  const page = await ext.open(FEED, modern);
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(await page.eval('loads'), 0);
  await ext.store('linkedin', { enabled: false });
  await waitFor(() => page.eval('loads > 0'), 'the visible feed to load more posts');
  await finish(page);
});

test('falls back to the page structure and to the older layout', async () => {
  for (const [name, html] of Object.entries({ renamed: modern.replace('data-testid="mainFeed"', ''), legacy })) {
    const page = await ext.open(FEED, html);
    assert.equal(await visible(page, POST), false, name);
    await finish(page);
  }
});

test('hides nothing on other pages, even where they share the older list markup', async () => {
  for (const path of ['update/urn:li:activity:1/', '../jobs/', '../notifications/']) {
    const page = await ext.open(new URL(path, FEED).href, legacy);
    assert.equal(await visible(page, POST), true, path);
    await finish(page);
  }
});

test('a notification link opens the post itself, unless hiding is off', async () => {
  const link = `${FEED}?highlightedUpdateUrn=urn%3Ali%3Aactivity%3A42`;
  const page = await ext.open(link, modern);
  await waitFor(() => page.eval(`location.pathname === '/feed/update/urn:li:activity:42/'`).catch(() => false), 'the post page');
  await finish(page);

  await ext.store('linkedin', { enabled: false });
  const untouched = await ext.open(link, modern);
  await becomes(untouched, POST, 'visible');
  assert.equal(await untouched.eval('location.pathname'), '/feed/');
  await finish(untouched);
});
