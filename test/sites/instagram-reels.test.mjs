// Watching a reel: the one that was opened stays, whatever tries to move on.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { finish, fixture, startExtension, visible, waitFor } from '../harness.mjs';

const REEL = 'https://www.instagram.com/reels/reel2/';
const reel = fixture('instagram/reel');
const settle = () => new Promise((resolve) => setTimeout(resolve, 600)); // a smooth scroll takes a while

let ext;
before(async () => { ext = await startExtension(); }, { timeout: 30_000 });
after(() => ext?.stop());
beforeEach(() => ext.reset());

const key = (name, code) => (page) => Promise.all(['rawKeyDown', 'keyUp'].map((type) =>
  page.send('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: code })));
const wheel = (x) => async (page) => {
  for (let i = 0; i < 6; i += 1) await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y: 200, deltaX: 0, deltaY: 120 });
};
const resize = (page, height) => page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height, deviceScaleFactor: 1, mobile: false });
const click = (id) => (page) => page.eval(`document.getElementById('${id}').click()`);
const animated = (act) => async (page) => {
  await page.eval('window.animated = true');
  await act(page);
};

const locked = (page) => waitFor(() => page.eval(`Boolean(document.querySelector('[data-boring-websites-keep]'))`), 'the reel to be marked');
const current = (page) => page.eval('[index, location.pathname, Math.round(list.scrollTop / list.clientHeight * 100) / 100].join()');
async function moves(page, act) {
  const before = await current(page);
  await act(page);
  for (const start = Date.now(); Date.now() - start < 600;) { // long enough for a smooth scroll
    await new Promise((resolve) => setTimeout(resolve, 50));
    const now = await current(page);
    if (now !== before && /,\d+$/.test(now)) return true; // arrived at another reel
  }
  return before !== await current(page);
}

const WAYS = {
  'the down key': key('ArrowDown', 40),
  'the up key': key('ArrowUp', 38),
  'page down': key('PageDown', 34),
  'the end key': key('End', 35),
  'the mouse wheel': wheel(200),
  'the down arrow': click('next'),
  'the up arrow': click('previous'),
  'the down key, animated': animated(key('ArrowDown', 40)),
  'the space bar, animated': animated(key(' ', 32)),
  'the down arrow, animated': animated(click('next')),
};

for (const [name, act] of Object.entries(WAYS)) {
  test(`${name} does not leave the reel, and does once hiding is off`, async () => {
    const page = await ext.open(REEL, reel);
    await locked(page);
    assert.equal(await moves(page, act), false);
    assert.equal(await page.eval('index'), 2, 'the reel that was opened');
    await ext.store('instagram', { enabled: false });
    await waitFor(() => page.eval(`!('boringWebsites' in document.documentElement.dataset)`), 'hiding to stop');
    assert.equal(await moves(page, act), true, 'the fixture must be able to move');
    await finish(page);
  });
}

test('hides the arrows and the other reels, and keeps the current one and its comments', async () => {
  const page = await ext.open(REEL, reel);
  await locked(page);
  assert.equal(await visible(page, '[role="toolbar"]'), false);
  assert.deepEqual(await page.eval(`reels.map((el) => getComputedStyle(el).visibility === 'visible')`), [false, false, true, false, false, false, false]);
  assert.equal(await page.eval(`Math.round(reels[2].getBoundingClientRect().top)`), 0, 'the reel is in view');
  await wheel(900)(page);
  await settle();
  assert.ok(await page.eval(`document.getElementById('comments').scrollTop > 0`), 'comments scroll');
  await finish(page);
});

test('a change of window height keeps the reel', async () => {
  const page = await ext.open(REEL, reel);
  await locked(page);
  for (const height of [500, 1000]) assert.equal(await moves(page, () => resize(page, height)), false, String(height));
  await finish(page);
});

test('holds when the snap points sit inside the reels', async () => {
  const page = await ext.open(REEL, reel.replace('scroll-snap-align: start; width', 'width').replace('video {', '.snap { height: 100%; scroll-snap-align: start }\n video {'));
  await locked(page);
  assert.equal(await moves(page, WAYS['the down arrow']), false);
  await finish(page);
});

test('holds in a narrow window, which has no arrows', async () => {
  const page = await ext.open(REEL, reel.replace('<div role="toolbar"', '<div hidden').replace('</main>', '</main><!--')
    .replace('</section>', '--></section>'));
  await locked(page);
  assert.equal(await page.eval(`document.querySelector('[role="toolbar"]')`), null);
  for (const way of ['the mouse wheel', 'the down key', 'the down arrow']) assert.equal(await moves(page, WAYS[way]), false, way);
  await finish(page);
});

test('before the reel plays, Instagram can still scroll to it, and the owner cannot leave it', async () => {
  const page = await ext.open(REEL, reel.replace('window.playing = true', 'window.playing = false'));
  assert.equal(await moves(page, WAYS['the mouse wheel']), false);
  assert.equal(await moves(page, () => page.eval('list.scrollTop = 4 * list.clientHeight')), true);
  for (const way of ['the down key', 'page down', 'the down arrow']) assert.equal(await moves(page, WAYS[way]), false, way);
  assert.equal(await page.eval('index'), 4);
  await finish(page);
});

test('keys still reach the page', async () => {
  const page = await ext.open(REEL, reel.replace('<div role="dialog"', '<input id="reply"><div role="dialog"'));
  await locked(page);
  await page.eval(`document.getElementById('reply').focus()`);
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', text: ' ', windowsVirtualKeyCode: 32 });
  assert.equal(await page.eval(`document.getElementById('reply').value`), ' ');
  await finish(page);
});

test('switching hiding on and off in the middle of the queue keeps the current reel', async () => {
  const page = await ext.open(REEL, reel);
  await locked(page);
  await ext.store('instagram', { enabled: false });
  await settle();
  assert.equal(await moves(page, WAYS['the down arrow']), true);
  assert.equal(await moves(page, () => ext.store('instagram', {})), false);
  await locked(page);
  assert.equal(await moves(page, WAYS['the down arrow']), false);
  assert.equal(await moves(page, () => ext.store('instagram', { enabled: false })), false);
  assert.equal(await moves(page, WAYS['the down arrow']), true);
  assert.equal(await page.eval('index'), 4);
  await finish(page);
});

// Home has a "main > div > div" as well. Marking it would hide the column next to the feed.
test('a video playing in the feed or a message marks nothing', async () => {
  for (const [path, html] of [
    ['', fixture('instagram/home').replace("A friend\\'s post", '$&<video></video>')],
    ['reels/reel2/', '<!doctype html><body><main><div><div><video></video></div><div>Messages</div></div></main>'], // the address can lag behind
  ]) {
    const page = await ext.open(`https://www.instagram.com/${path}`, html);
    await page.eval(`document.querySelector('video').dispatchEvent(new Event('timeupdate'))`);
    await WAYS['the down key'](page);
    assert.equal(await page.eval(`document.querySelectorAll('[data-boring-websites-keep]').length`), 0, path);
    assert.equal(await page.eval(`getComputedStyle(document.querySelector('main > div')).overflowY`), 'visible', path);
    await finish(page);
  }
});

test('the popup warns when it cannot find the queue', async () => {
  for (const [html, expected] of [
    [reel, /^$/],
    [reel.replace('<div role="toolbar"', '<div').replace('scroll-snap-type: y mandatory;', ''), /Can't find the queue of other reels on/],
  ]) {
    const page = await ext.open(REEL, html);
    const popup = await ext.clickToolbarIcon(page);
    await new Promise((resolve) => setTimeout(resolve, 150)); // the check is async and may stay silent
    assert.match(await popup.eval(`document.querySelector('#instagram .warning').textContent`), expected);
    await finish(popup);
    await finish(page);
  }
});
