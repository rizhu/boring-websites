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

const switchShown = () => ext.popup.eval(`${inPopup('input')}.getBoundingClientRect().height > 0`);

test('the popup switch turns hiding off only after the wait, and on at any time', async () => {
  const page = await openFeed();
  const clickLabel = () => ext.popup.eval(`${inPopup('label')}.click()`);
  for (const settings of [{}, { waitUntil: Date.now() + 60_000 }, { waitUntil: Date.now() - 6 * 60_000 }]) {
    await ext.store('linkedin', settings);
    await waitFor(async () => !(await switchShown()), 'the switch to be hidden');
    await clickLabel(); // reaches a switch that is only hidden
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal((await saved()).enabled, true, JSON.stringify(settings));
  }

  await ext.store('linkedin', { waitUntil: Date.now() });
  await waitFor(switchShown, 'the switch');
  await clickLabel();
  await becomes(page, POST, 'visible');
  assert.equal(await ext.popup.eval(`${inPopup('.status')}.textContent`), 'Visible.');

  await ext.store('linkedin', { enabled: false }); // as it is long after the wait
  await waitFor(switchShown, 'the switch while hiding is off');
  await clickLabel();
  await becomes(page, POST, 'hidden');
  await waitFor(async () => !(await switchShown()), 'the switch to be locked again');
  await finish(page);
});

test('a pause does not offer the switch, which would make it permanent', async () => {
  await ext.store('linkedin', { pausedUntil: Date.now() + 60_000 });
  await waitFor(() => ext.popup.eval(`!${inPopup('.resume')}.hidden`), 'the resume button');
  assert.equal(await switchShown(), false);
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

// Drags the handle in one sweep through the given stops, as shares of the way to the left end, and
// lets go at the last. The pointer stops at the edge of the screen, as a real one does. Returns how
// far the handle was at each stop.
async function drag(stops, { from = 'handle', popupX = 900 } = {}) {
  await ext.popup.send('Page.bringToFront'); // Chrome takes seconds per mouse event in a background tab
  const { x, y, way, ratio } = await ext.popup.eval(`(async () => {
    document.documentElement.style.marginLeft = '${popupX}px'; // 900: at the right, like the real popup
    await Promise.all(${inPopup('.handle')}.getAnimations().map(({ finished }) => finished)); // sliding back
    const track = ${inPopup('.swipe')}.getBoundingClientRect();
    const handle = ${inPopup('.handle')}.getBoundingClientRect();
    const x = ${JSON.stringify(from)} === 'handle' ? handle.x + handle.width / 2 : track.left + 10;
    return { x, y: handle.y + handle.height / 2, way: handle.left - track.left, ratio: DRAG_RATIO };
  })()`);
  const mouse = (type, at) => ext.popup.send('Input.dispatchMouseEvent', { type, x: at, y, button: 'left', buttons: 1, clickCount: 1 });
  const positions = [];
  let at = x;
  await mouse('mousePressed', at);
  for (const stop of stops) {
    at = Math.max(x - way * ratio * stop, 0);
    await mouse('mouseMoved', at);
    positions.push(await ext.popup.eval(`-parseFloat(${inPopup('.handle')}.style.translate || 0)`));
  }
  await mouse('mouseReleased', at);
  return positions;
}
const saved = () => ext.popup.eval(`chrome.storage.local.get('linkedin').then((s) => s.linkedin)`);
const hint = () => ext.popup.eval(`${inPopup('.hint')}.textContent`);
const hintSays = (pattern) => waitFor(async () => pattern.test(await hint()), `the hint ${pattern}`);
const swipeable = () => ext.popup.eval(`!${inPopup('.swipe')}.hidden && !${inPopup('.handle')}.hidden`);

test('showing takes a swipe, a minute of waiting and a second swipe', async () => {
  const page = await openFeed();
  await hintSays(/^Swipe to configure$/);
  await drag([1]);
  await hintSays(/^Wait \d+ s to configure$/);
  const wait = (await saved()).waitUntil - Date.now();
  assert.ok(wait > 55_000 && wait <= 60_000, `wait of ${wait} ms`);
  assert.equal(await swipeable(), false);
  assert.equal(await visible(page, POST), false);

  await ext.store('linkedin', { waitUntil: Date.now() + 1500 }); // the rest of the minute, cut short
  await hintSays(/^Wait [12] s/);
  await hintSays(/^Swipe to show for 5 min$/); // without any event, so the popup must notice by itself
  assert.equal(await visible(page, POST), false);
  await drag([1]);
  await becomes(page, POST, 'visible');
  const left = (await saved()).pausedUntil - Date.now();
  assert.ok(left > 4.9 * 60_000 && left <= 5 * 60_000, `pause of ${left} ms`);

  await waitFor(() => ext.popup.eval(`!${inPopup('.resume')}.hidden`), 'the resume button');
  await ext.popup.eval(`${inPopup('.resume')}.click()`);
  await becomes(page, POST, 'hidden');
  await hintSays(/^Swipe to configure/); // and the next time starts from the beginning
  await finish(page);
});

test('a click, or a swipe that stops early or goes back, does nothing', async () => {
  await waitFor(swipeable, 'the handle');
  await drag([]);
  await drag([], { from: 'the end' });
  const ratio = await ext.popup.eval('DRAG_RATIO');
  const [moved] = await drag([1 / ratio]); // the mouse goes as far as the handle has to
  assert.ok(moved > 1 && moved < 100, `the handle moved by ${moved} of about 220`);
  await drag([0.9]);
  const [end, back] = await drag([1, 0.5]);
  assert.ok(end > 200 && back > 0.4 * end && back < 0.6 * end, `the handle was at ${end}, then at ${back}`);
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.equal(await saved(), undefined);
  assert.equal(await ext.popup.eval(`${inPopup('.handle')}.style.translate`), '', 'the handle goes back');
});

test('one sweep is enough even with the popup at the left edge of the screen', async () => {
  await waitFor(swipeable, 'the handle');
  await drag([1], { popupX: 0 });
  await hintSays(/^Wait/);
});

test('a second swipe that comes too late starts the wait again', async () => {
  const page = await openFeed();
  await ext.store('linkedin', { waitUntil: Date.now() - 6 * 60_000 });
  await hintSays(/^Swipe to configure/);
  await drag([1]);
  await hintSays(/^Wait/);
  assert.equal(await visible(page, POST), false);
  await finish(page);
});

test('content hides itself again when a pause runs out', async () => {
  const page = await openFeed();
  await ext.store('linkedin', { pausedUntil: Date.now() + 2000 }); // long enough to be seen on a busy computer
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
  assert.equal(await page.eval('document.documentElement.dataset.boringWebsites'), 'feed games follow');
  await page.eval(`history.pushState({}, '', '/mynetwork/grow/')`);
  await becomes(page, POST, 'visible');
  assert.equal(await page.eval('document.documentElement.dataset.boringWebsites'), 'suggestions');
  await page.eval('history.go(-2)');
  await waitFor(() => page.eval(`!('boringWebsites' in document.documentElement.dataset)`), 'nothing to be hidden');
  await finish(page);
});

test('stays hidden when the page strips attributes from <html>', async () => {
  const page = await openFeed();
  await page.eval(`document.documentElement.removeAttribute('data-boring-websites')`);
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

// Keep this last; see reloadExtension.
test('the popup asks for a reload in tabs that predate the extension', async () => {
  const page = await openFeed();
  await ext.reloadExtension();
  assert.match(await warningOn(page), /Reload this tab/);
  await finish(page);
});
