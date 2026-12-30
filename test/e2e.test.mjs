// Drives the real extension in real Chrome. LinkedIn is replaced by test/fixtures at its real URLs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { launch, waitFor } from './chrome.mjs';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), 'utf8');
const modern = fixture('modern');
const legacy = fixture('legacy');
const renamedTestId = modern.replace('data-testid="mainFeed"', '');
const redesigned = renamedTestId.replace('aria-label="Primary content"', '');
const FEED = 'https://www.linkedin.com/feed/';
const extensionPath = fileURLToPath(new URL('../extension', import.meta.url));

let chrome;
let popup; // popup.html opened as a tab: real popup code, plus access to chrome.storage

const visible = (page, selector = '.post [role=listitem]') =>
  page.eval(`document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect().height > 0`);
const becomes = (page, state) =>
  waitFor(async () => (await visible(page)) === (state === 'visible'), `the feed to be ${state}`);
const store = (values) => popup.eval(`chrome.storage.local.set(${JSON.stringify(values)})`);

async function openFeed(html = modern, url = FEED) {
  const page = await chrome.open(url, () => `${html}<meta name="fixture" content="${fixtureName(html)}">`);
  assert.equal(await page.eval(`document.querySelector('meta[name=fixture]').content`), fixtureName(html));
  return page;
}
const fixtureName = (html) => Object.entries({ modern, legacy, renamedTestId, redesigned }).find(([, value]) => value === html)[0];

async function done(page) {
  assert.deepEqual(page.errors, []);
  await page.close();
}

before(async () => {
  chrome = await launch(extensionPath);
  popup = await chrome.open(`chrome-extension://${chrome.extensionId}/popup.html`);
}, { timeout: 30_000 });
after(() => chrome?.close());
beforeEach(() => popup.eval('chrome.storage.local.clear()'));

test('hides the feed from the first moment and leaves the rest of the page alone', async () => {
  const page = await openFeed();
  assert.equal(await page.eval('postHeightDuringParse'), 0, 'feed flashed before it was hidden');
  assert.equal(await visible(page), false);
  for (const part of ['nav', '[aria-label="Sidebar"]', '[aria-label="Aside"]']) {
    assert.equal(await visible(page, part), true, part);
  }
  const notice = await page.eval(`getComputedStyle(document.querySelector('[data-testid=mainFeed]'), '::before').content`);
  assert.match(notice, /Feed hidden/);
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(await page.eval('loads'), 0, 'hidden feed kept loading posts');
  await done(page);
});

test('the popup switch turns hiding off and on in an open tab', async () => {
  const page = await openFeed();
  await popup.eval(`document.getElementById('enabled').click()`);
  await becomes(page, 'visible');
  await waitFor(() => page.eval('loads > 0'), 'the visible feed to load more posts');
  assert.equal(await popup.eval(`document.getElementById('status').textContent`), 'Feed is visible.');
  await popup.eval(`document.getElementById('enabled').click()`);
  await becomes(page, 'hidden');
  await done(page);
});

test('"off" survives a page load', async () => {
  await store({ enabled: false });
  const page = await openFeed();
  await becomes(page, 'visible');
  await done(page);
});

test('a pause shows the feed, and "Hide it now" ends it', async () => {
  const page = await openFeed();
  await popup.eval(`document.querySelector('[data-minutes="5"]').click()`);
  await becomes(page, 'visible');
  const left = await popup.eval(`chrome.storage.local.get('pausedUntil').then((s) => s.pausedUntil - Date.now())`);
  assert.ok(left > 4.9 * 60_000 && left <= 5 * 60_000, `pause of ${left} ms`);
  await waitFor(() => popup.eval(`!document.getElementById('resume').hidden`), 'the resume button');
  await popup.eval(`document.getElementById('resume').click()`);
  await becomes(page, 'hidden');
  await done(page);
});

test('the feed hides itself again when a pause runs out', async () => {
  const page = await openFeed();
  await store({ pausedUntil: Date.now() + 700 });
  await becomes(page, 'visible');
  await becomes(page, 'hidden');
  await done(page);
});

test('follows single-page navigation and hides nothing outside the home feed', async () => {
  const page = await openFeed();
  await page.eval(`history.pushState({}, '', '/messaging/')`);
  await becomes(page, 'visible');
  await page.eval(`history.pushState({}, '', '/feed/')`);
  await becomes(page, 'hidden');
  await page.eval('history.back()');
  await becomes(page, 'visible');
  await done(page);

  for (const path of ['update/urn:li:activity:1/', '../jobs/', '../notifications/']) {
    const other = await openFeed(legacy, new URL(path, FEED).href);
    assert.equal(await visible(other), true, path);
    await done(other);
  }
});

test('a notification link opens the post itself, unless hiding is off', async () => {
  const link = `${FEED}?highlightedUpdateUrn=urn%3Ali%3Aactivity%3A42`;
  const page = await openFeed(modern, link);
  await waitFor(() => page.eval(`location.pathname === '/feed/update/urn:li:activity:42/'`).catch(() => false), 'the post page');
  await done(page);

  await store({ enabled: false });
  const untouched = await openFeed(modern, link);
  await becomes(untouched, 'visible');
  assert.equal(await untouched.eval('location.pathname'), '/feed/');
  await done(untouched);
});

test('falls back to the page structure and to the older LinkedIn layout', async () => {
  for (const html of [renamedTestId, legacy]) {
    const page = await openFeed(html);
    assert.equal(await visible(page), false, fixtureName(html));
    await done(page);
  }
});

test('stays hidden when the page strips attributes from <html>', async () => {
  const page = await openFeed();
  await page.eval(`document.documentElement.removeAttribute('data-lns')`);
  await becomes(page, 'hidden');
  await done(page);
});

// Opens the popup the way a toolbar click does, which is what grants activeTab.
async function warningFor(page) {
  await chrome.send('Target.activateTarget', { targetId: page.targetId });
  // triggerAction wants the "tab" target that wraps the page, which getTargets omits by default.
  const url = await page.eval('location.href');
  const tabs = await chrome.send('Target.getTargets', { filter: [{ type: 'tab' }] });
  const tab = tabs.targetInfos.find((t) => t.url === url);
  await chrome.send('Extensions.triggerAction', { id: chrome.extensionId, targetId: tab.targetId });
  const target = await waitFor(async () => {
    const { targetInfos } = await chrome.send('Target.getTargets');
    return targetInfos.find((t) => t.url.endsWith('/popup.html') && t.targetId !== popup.targetId);
  }, 'the popup to open');
  const opened = await chrome.attach(target.targetId);
  await waitFor(() => opened.eval(`document.getElementById('status')?.textContent`), 'the popup to render');
  await new Promise((resolve) => setTimeout(resolve, 200));
  const warning = await opened.eval(`document.getElementById('warning').textContent`);
  await done(opened);
  return warning;
}

test('the popup warns only when the feed cannot be found', async () => {
  const known = await openFeed();
  assert.equal(await warningFor(known), '');
  await done(known);
  const unknown = await openFeed(redesigned);
  assert.match(await warningFor(unknown), /Can't find the feed/);
  await done(unknown);
});

// Keep this last: reloading the extension closes the shared popup tab.
test('the popup asks for a reload in tabs that predate the extension', async () => {
  const page = await openFeed();
  await chrome.send('Extensions.loadUnpacked', { path: extensionPath });
  assert.match(await warningFor(page), /Reload this LinkedIn tab/);
  await done(page);
});
