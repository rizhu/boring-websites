import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { becomes, finish, fixture, startExtension, visible, waitFor } from '../harness.mjs';

const HOME = 'https://www.youtube.com/';
const home = fixture('youtube/home');
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let ext;
before(async () => { ext = await startExtension(); }, { timeout: 30_000 });
after(() => ext?.stop());
beforeEach(() => ext.reset());

// The parts of a grid page that the owner would notice.
const GRID = ['ytd-feed-filter-chip-bar-renderer', '.video', '.shelf', 'ytd-continuation-item-renderer'];
const notice = (page, subtype, property = 'content') =>
  page.eval(`getComputedStyle(document.querySelector('.${subtype} ytd-rich-grid-renderer'), '::before').${property}`);

test('hides Shorts in both sidebars on every page and keeps the rest', async () => {
  for (const path of ['', 'feed/subscriptions', 'watch?v=abc', '@some-channel/videos']) {
    const page = await ext.open(HOME + path, home);
    for (const entry of ['.shorts-entry', '.mini-shorts']) assert.equal(await visible(page, entry), false, `${path} ${entry}`);
    for (const entry of ['.home-entry', '.subscriptions-entry', '.channel-entry', '.more-entry', '.mini-home', '.mini-subscriptions']) {
      assert.equal(await visible(page, entry), true, `${path} ${entry}`);
    }
    await finish(page);
  }
});

test('finds the Shorts entry in another language, and when it is no longer next to Home', async () => {
  const entry = home.match(/ *<ytd-guide-entry-renderer class="shorts-entry">.*\n/)[0];
  const variants = {
    translated: home.replace(entry, entry.replaceAll('Shorts', 'ショート')),
    moved: home.replace(entry, `<ytd-guide-entry-renderer><a href="/feed/you">You</a></ytd-guide-entry-renderer>${entry}`),
  };
  for (const [name, html] of Object.entries(variants)) {
    assert.notEqual(html, home, name);
    const page = await ext.open(HOME, html);
    assert.equal(await visible(page, '.shorts-entry'), false, name);
    await finish(page);
  }
});

test('keeps the entry after Home if YouTube removes Shorts itself', async () => {
  const page = await ext.open(HOME, home.replace(/<ytd-guide-entry-renderer class="shorts-entry">.*/,
    '<ytd-guide-entry-renderer class="next-entry"><a title="Subscriptions" href="/feed/subscriptions">Subscriptions</a></ytd-guide-entry-renderer>'));
  assert.equal(await visible(page, '.next-entry'), true);
  await finish(page);
});

test('Home shows a notice instead of topics, videos and Shorts, and loads nothing more', async () => {
  const page = await ext.open(HOME, home);
  for (const part of GRID) assert.equal(await visible(page, `.home ${part}`), false, part);
  assert.match(await notice(page, 'home'), /Feed hidden/);
  // The fixture lacks YouTube's color variables, as the live site would after renaming them.
  assert.equal(await notice(page, 'home', 'color'), 'rgb(128, 128, 128)', 'readable on light and dark');
  for (const part of ['yt-searchbox', '#logo']) assert.equal(await visible(page, part), true, part);
  for (let i = 0; i < 5; i += 1) {
    await page.eval('scrollTo(0, 0), scrollTo(0, 1e6)');
    await pause(40);
  }
  assert.equal(await page.eval('loads'), 0);
  await finish(page);
});

// They are built from the same elements as Home.
test('leaves Subscriptions, channels and videos alone', async () => {
  for (const [path, subtype] of [['feed/subscriptions', 'subscriptions'], ['@some-channel/videos', 'channels']]) {
    const page = await ext.open(HOME + path, home);
    for (const part of GRID) assert.equal(await visible(page, `.${subtype} ${part}`), true, `${path} ${part}`);
    assert.equal(await notice(page, subtype), 'none', path);
    await finish(page);
  }
  const page = await ext.open(`${HOME}watch?v=abc`, home);
  for (const part of ['#player', '#related']) assert.equal(await visible(page, part), true, part);
  await finish(page);
});

test('the feed never flashes while moving between pages', async () => {
  const page = await ext.open(HOME, home);
  await page.eval(`window.flashes = []; window.homeFrames = 0; (function look() {
    if (document.querySelector('.home').getBoundingClientRect().height > 0 && location.pathname !== '/') homeFrames += 1;
    if (document.querySelector('.home .video').getBoundingClientRect().height > 0) flashes.push(location.pathname);
    requestAnimationFrame(look);
  })()`);
  for (const path of ['/feed/subscriptions', '/', '/watch?v=abc', '/']) await page.eval(`go('${path}')`);
  assert.ok(await page.eval('homeFrames') > 0, 'the fixture must leave Home on screen after the address changes');
  assert.deepEqual(await page.eval('flashes'), []);
  await finish(page);
});

test('turning hiding off brings everything back', async () => {
  const page = await ext.open(HOME, home);
  await ext.store('youtube', { enabled: false });
  await becomes(page, '.home .video', 'visible');
  for (const part of ['.shorts-entry', '.mini-shorts', ...GRID.map((p) => `.home ${p}`)]) assert.equal(await visible(page, part), true, part);
  assert.equal(await notice(page, 'home'), 'none');
  await waitFor(() => page.eval('scrollTo(0, 1e6), loads > 0'), 'more videos to load');
  await finish(page);
});

test('the popup warns about a missing feed on Home only', async () => {
  const redesigned = home.replace('page-subtype="${subtype}"', '');
  assert.notEqual(redesigned, home);
  for (const [path, html, expected] of [
    ['', home, /^$/],
    ['', redesigned, /Can't find the home feed on.*docs\/sites\/youtube\.md/],
    ['watch?v=abc', redesigned, /^$/],
  ]) {
    const page = await ext.open(HOME + path, html);
    const popup = await ext.clickToolbarIcon(page);
    await pause(200); // the check is async and may stay silent
    assert.match(await popup.eval(`document.querySelector('#youtube .warning').textContent`), expected, path);
    await finish(popup);
    await finish(page);
  }
});
