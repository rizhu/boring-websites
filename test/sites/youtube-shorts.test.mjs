// Watching a Short: the one that was opened stays, whatever tries to move on.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { finish, fixture, startExtension, visible } from '../harness.mjs';

const SHORT = 'https://www.youtube.com/shorts/short3';
const short = fixture('youtube/short');
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

let ext;
before(async () => { ext = await startExtension(); }, { timeout: 30_000 });
after(() => ext?.stop());
beforeEach(() => ext.reset());

const key = (page, name, code) => Promise.all(['rawKeyDown', 'keyUp'].map((type) =>
  page.send('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: code })));
const wheel = async (page, x) => {
  for (let i = 0; i < 6; i += 1) await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y: 200, deltaX: 0, deltaY: 120 });
};
const resize = (page, height) => page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height, deviceScaleFactor: 1, mobile: false });
const end = (settings) => (page) => page.eval(`Object.assign(window, ${JSON.stringify(settings)}), finishShort()`);

const WAYS = {
  'the down key': (page) => key(page, 'ArrowDown', 40),
  'the up key': (page) => key(page, 'ArrowUp', 38),
  'the mouse wheel': (page) => wheel(page, 200),
  'the down arrow': (page) => page.eval(`document.querySelector('#navigation-button-down button').click()`),
  'autoscroll': end({ autoscroll: true }),
  'autoscroll in a background tab': end({ autoscroll: true, inBackground: true }),
  'a change of window height': async (page) => resize(page, await page.eval('innerHeight') - 300),
};

async function moves(page, act) {
  const before = await page.eval('location.pathname');
  await act(page);
  await settle();
  return before !== await page.eval('location.pathname');
}

for (const [name, act] of Object.entries(WAYS)) {
  test(`${name} does not leave the Short, and does once hiding is off`, async () => {
    const page = await ext.open(SHORT, short);
    await resize(page, 900);
    await settle();
    assert.equal(await moves(page, act), false);
    assert.equal(await page.eval('index'), 0);
    await ext.store('youtube', { enabled: false });
    assert.equal(await moves(page, act), true, 'the fixture must be able to move');
    await finish(page);
  });
}

test('hides the arrows, the comments and the other Shorts, and keeps the current one and its description', async () => {
  const page = await ext.open(SHORT, short);
  await settle();
  assert.equal(await visible(page, '.navigation-container'), false);
  assert.equal(await visible(page, 'ytd-player'), true);
  for (const part of ['#comments-button', '[target-id="engagement-panel-comments-section"]']) assert.equal(await visible(page, part), false, part);
  for (const part of ['like-button-view-model', '#share-button', '[target-id="engagement-panel-structured-description"]']) assert.equal(await visible(page, part), true, part);
  const shown = `[...document.querySelectorAll('.reel-video-in-sequence-new')].map((reel) => getComputedStyle(reel).visibility === 'visible')`;
  assert.deepEqual(await page.eval(shown), [false, false, false, true, false, false, false, false, false]);
  assert.ok(await page.eval(`Math.abs(document.querySelector('ytd-player').getBoundingClientRect().top - 56) < 60`), 'the Short is in view');
  await wheel(page, 600);
  await settle();
  assert.ok(await page.eval(`document.querySelector('#anchored-panel').scrollTop > 0`), 'the description scrolls');
  await finish(page);
});

test('comments that are open when hiding starts leave no empty frame', async () => {
  const open = short.replace('target-id="engagement-panel-comments-section"', '$& visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"');
  const page = await ext.open(SHORT, open);
  assert.equal(await visible(page, '#anchored-panel'), false);
  await page.eval(`document.querySelector('[target-id="engagement-panel-comments-section"]').setAttribute('visibility', 'ENGAGEMENT_PANEL_VISIBILITY_HIDDEN')`);
  assert.equal(await visible(page, '#anchored-panel'), true, 'other panels still open');
  await finish(page);
});

test('the wheel does not even nudge the Short', async () => {
  const page = await ext.open(SHORT, short);
  await settle();
  await page.eval(`window.positions = new Set(); (function look() {
    positions.add(document.querySelector('#shorts-container').scrollTop); requestAnimationFrame(look);
  })()`);
  await wheel(page, 200);
  await settle();
  assert.equal(await page.eval('positions.size'), 1);
  await finish(page);
});

test('switching hiding on and off in the middle of the queue keeps the current Short', async () => {
  const page = await ext.open(SHORT, short);
  await ext.store('youtube', { enabled: false });
  await settle();
  assert.equal(await moves(page, WAYS['the down key']), true);
  assert.equal(await moves(page, () => ext.store('youtube', {})), false);
  assert.equal(await moves(page, WAYS['the down key']), false);
  assert.equal(await moves(page, () => ext.store('youtube', { enabled: false })), false);
  assert.equal(await moves(page, WAYS['the down key']), true);
  assert.equal(await page.eval('index'), 2);
  await finish(page);
});

test('does not make other videos repeat', async () => {
  const page = await ext.open('https://www.youtube.com/watch?v=abc', '<!doctype html><body><ytd-watch-flexy><video></video></ytd-watch-flexy>');
  await page.eval(`document.querySelector('video').dispatchEvent(new Event('timeupdate'))`);
  assert.equal(await page.eval(`document.querySelector('video').loop`), false);
  await finish(page);
});

test('the popup warns when it cannot find the arrows or the queue', async () => {
  for (const [html, expected] of [
    [short, /^$/],
    [short.replaceAll('navigation-container', 'nav').replaceAll('reel-video-in-sequence-new', 'reel'), /Can't find the arrows beside a Short or queue of other Shorts on/],
  ]) {
    const page = await ext.open(SHORT, html);
    const popup = await ext.clickToolbarIcon(page);
    await settle(); // the check is async and may stay silent
    assert.match(await popup.eval(`document.querySelector('#youtube .warning').textContent`), expected);
    await finish(popup);
    await finish(page);
  }
});
