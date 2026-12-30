// Behaviour every site gets from the shared code, exercised through LinkedIn.
// What to hide on a particular site belongs in test/sites/<id>.test.mjs.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { becomes, finish, fixture, startExtension, visible, waitFor } from './harness.mjs';

const FEED = 'https://www.linkedin.com/feed/';
const POST = '.post [role=listitem]';
const modern = fixture('linkedin/modern');
const redesigned = modern.replace('data-testid="mainFeed"', '').replace('aria-label="Primary content"', '');

let ext;
const openFeed = (html = modern) => ext.open(FEED, html);
const inPopup = (selector) => `document.querySelector('#linkedin ${selector}')`;

before(async () => { ext = await startExtension(); }, { timeout: 30_000 });
after(() => ext?.stop());
beforeEach(() => ext.reset());

test('content is hidden before it can flash on screen', async () => {
  const page = await openFeed();
  assert.equal(await page.eval('postHeightDuringParse'), 0);
  assert.equal(await visible(page, POST), false);
  await finish(page);
});

test('the popup switch turns hiding off and on in an open tab', async () => {
  const page = await openFeed();
  await ext.popup.eval(`${inPopup('input')}.click()`);
  await becomes(page, POST, 'visible');
  assert.equal(await ext.popup.eval(`${inPopup('.status')}.textContent`), 'Visible.');
  await ext.popup.eval(`${inPopup('input')}.click()`);
  await becomes(page, POST, 'hidden');
  await finish(page);
});

test('"off" survives a page load', async () => {
  await ext.store('linkedin', { enabled: false });
  const page = await openFeed();
  await becomes(page, POST, 'visible');
  await finish(page);
});

test('settings of another site change nothing here', async () => {
  await ext.store('another-site', { enabled: false });
  const page = await openFeed();
  await ext.store('another-site', { enabled: false, pausedUntil: 1 });
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.equal(await visible(page, POST), false);
  await finish(page);
});

test('a pause shows the content, and "Hide it now" ends it', async () => {
  const page = await openFeed();
  await ext.popup.eval(`${inPopup('[data-minutes="5"]')}.click()`);
  await becomes(page, POST, 'visible');
  const left = await ext.popup.eval(`chrome.storage.local.get('linkedin').then((s) => s.linkedin.pausedUntil - Date.now())`);
  assert.ok(left > 4.9 * 60_000 && left <= 5 * 60_000, `pause of ${left} ms`);
  await waitFor(() => ext.popup.eval(`!${inPopup('.resume')}.hidden`), 'the resume button');
  await ext.popup.eval(`${inPopup('.resume')}.click()`);
  await becomes(page, POST, 'hidden');
  await finish(page);
});

test('content hides itself again when a pause runs out', async () => {
  const page = await openFeed();
  await ext.store('linkedin', { pausedUntil: Date.now() + 700 });
  await becomes(page, POST, 'visible');
  await becomes(page, POST, 'hidden');
  await finish(page);
});

test('hides each page\'s own parts while following single-page navigation', async () => {
  const page = await openFeed();
  await page.eval(`history.pushState({}, '', '/messaging/')`);
  await becomes(page, POST, 'visible');
  await page.eval(`history.pushState({}, '', '/feed/')`);
  await becomes(page, POST, 'hidden');
  assert.equal(await page.eval('document.documentElement.dataset.beProductive'), 'feed games follow');
  await page.eval(`history.pushState({}, '', '/mynetwork/grow/')`);
  await becomes(page, POST, 'visible');
  assert.equal(await page.eval('document.documentElement.dataset.beProductive'), 'suggestions');
  await page.eval('history.go(-2)');
  await waitFor(() => page.eval(`!('beProductive' in document.documentElement.dataset)`), 'nothing to be hidden');
  await finish(page);
});

test('stays hidden when the page strips attributes from <html>', async () => {
  const page = await openFeed();
  await page.eval(`document.documentElement.removeAttribute('data-be-productive')`);
  await becomes(page, POST, 'hidden');
  await finish(page);
});

async function warningOn(page) {
  const popup = await ext.clickToolbarIcon(page);
  await new Promise((resolve) => setTimeout(resolve, 200)); // the check is async and may stay silent
  const warning = await popup.eval(`${inPopup('.warning')}.textContent`);
  await finish(popup);
  return warning;
}

test('the popup warns only when the content cannot be found', async () => {
  const known = await openFeed();
  assert.equal(await warningOn(known), '');
  await finish(known);
  const unknown = await openFeed(redesigned);
  assert.match(await warningOn(unknown), /Can't find the home feed on.*docs\/sites\/linkedin\.md/);
  await finish(unknown);
});

test('"Copy page layout" copies the structure and nothing personal', async () => {
  const personal = modern
    .replace('aria-label="Sidebar"', 'aria-label="Conversation with Secret Name"')
    .replace('data-lazy-mount-id="2"', 'data-lazy-mount-id="2" id="urn-7123456789" componentkey="secretkey7123456789"');
  const page = await ext.open(FEED, personal);
  const popup = await ext.clickToolbarIcon(page);
  await waitFor(() => popup.eval(`!document.getElementById('report').hidden`), 'the report button');
  // Stubbed because headless Chrome may share the real clipboard with the owner.
  await popup.eval(`navigator.clipboard.writeText = async (text) => { window.copied = text; }`);
  await popup.eval(`document.querySelector('#report button').click()`);
  const text = await waitFor(() => popup.eval('window.copied'), 'the layout');
  assert.match(await popup.eval(`document.querySelector('#report span').textContent`), /Copied/);

  const layout = JSON.parse(text);
  assert.equal(layout.hiding, 'feed games follow');
  assert.deepEqual(layout.parts, { feed: [1, 1, 0], games: [1, 1, 0], follow: [1, 1, 0] });
  assert.ok(layout.namedElements.some((line) => line.includes('[data-testid="mainFeed"]')));
  for (const leak of ['Secret', 'secretkey', '7123456789', 'First post', 'Some Person', 'href', '/in/', 'Solve']) {
    assert.ok(!text.includes(leak), `the layout contains "${leak}"`);
  }
  await finish(popup);
  await finish(page);
});

// Keep this last; see reloadExtension.
test('the popup asks for a reload in tabs that predate the extension', async () => {
  const page = await openFeed();
  await ext.reloadExtension();
  assert.match(await warningOn(page), /Reload this tab/);
  await finish(page);
});
