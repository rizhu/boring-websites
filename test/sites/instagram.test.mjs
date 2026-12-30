import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import '../../extension/core.js';
import '../../extension/sites/instagram.js';
import { becomes, finish, fixture, startExtension, visible, waitFor } from '../harness.mjs';

const site = globalThis.BP.sites.find(({ id }) => id === 'instagram');
const HOME = 'https://www.instagram.com/';
const home = fixture('instagram/home');
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let ext;
before(async () => { ext = await startExtension(); }, { timeout: 30_000 });
after(() => ext?.stop());
beforeEach(() => ext.reset());

// Scrolls like a person would until the end-of-feed block has loaded.
const scrollToEnd = (page) => waitFor(
  () => page.eval(`scrollTo(0, 1e6), Boolean(document.querySelector('#end'))`), 'the end of the feed to load');
const anyVisible = (page, selector) =>
  page.eval(`[...document.querySelectorAll('${selector}')].some((el) => el.getBoundingClientRect().height > 0)`);

test('hides the Reels tab on every page and keeps the rest of the menu', async () => {
  for (const path of ['', 'direct/inbox/', 'some_user/']) {
    const page = await ext.open(HOME + path, home);
    assert.equal(await visible(page, '#reels-item'), false, path);
    for (const item of ['#home-item', '#messages-item', '#search-item']) assert.equal(await visible(page, item), true, `${path} ${item}`);
    await finish(page);
  }
  // If the menu's nesting changes, the link itself must still go.
  const nested = await ext.open(HOME, home.replace('<a href="/reels/" role="link">Reels</a>', '<b><a href="/reels/" role="link">Reels</a></b>'));
  assert.equal(await visible(nested, '#reels-item a'), false);
  await finish(nested);
});

test('leaves links to single reels and to a profile\'s own Reels alone', async () => {
  const links = '<p><a id="sent" href="/reels/ABC123/">sent</a> <a id="reel" href="/reel/ABC123/">reel</a> <a id="profile" href="/some_user/reels/">profile</a></p>';
  const page = await ext.open(`${HOME}direct/inbox/`, home.replace('<main role="main">', `$&${links}`));
  for (const link of ['#sent', '#reel', '#profile']) assert.equal(await visible(page, link), true, link);
  await finish(page);
});

test('the feed loads all followed posts, then ends at "You\'re all caught up"', async () => {
  const page = await ext.open(HOME, home);
  await scrollToEnd(page);
  for (let i = 0; i < 5; i += 1) { // keep trying to get further
    await page.eval('scrollTo(0, 0), scrollTo(0, 1e6)');
    await pause(60);
  }
  assert.equal(await page.eval('loads'), 3, 'nothing loads after the end');
  assert.equal(await page.eval(`document.querySelectorAll('.followed').length`), 2);
  for (const part of ['.followed', '.followed + .followed', '#caught-up', '#seen-all', '#end img', '#right-column', '[data-pagelet=story_tray]', 'footer']) {
    assert.equal(await visible(page, part), true, part);
  }
  for (const part of ['#suggested-heading', '.suggested', '#loader']) assert.equal(await anyVisible(page, part), false, part);
  await finish(page);
});

test('hides "Suggested for you" beside the feed and keeps the rest of that column', async () => {
  const page = await ext.open(HOME, home);
  assert.equal(await visible(page, '#suggested-accounts'), false);
  for (const part of ['#own-account', '#site-links', '.followed']) assert.equal(await visible(page, part), true, part);
  await page.eval(`history.pushState({}, '', '/p/ABC123/')`); // a post opened on top of Home
  await pause(60);
  assert.equal(await visible(page, '#suggested-accounts'), false);
  await ext.store('instagram', { enabled: false });
  await becomes(page, '#suggested-accounts', 'visible');
  await finish(page);
});

test('a link to suggested accounts inside the feed hides no posts', async () => {
  const link = '<div><div><div><a href="/explore/people/" role="link">See all</a></div></div></div>';
  const page = await ext.open(HOME, home.replace("A friend's video", `$&${link}`));
  assert.equal(await visible(page, '.followed a[href="/explore/people/"]'), true);
  await finish(page);
});

test('turning hiding off brings the suggested posts back', async () => {
  const page = await ext.open(HOME, home);
  await scrollToEnd(page);
  await ext.store('instagram', { enabled: false });
  await becomes(page, '.suggested', 'visible');
  assert.equal(await visible(page, '#suggested-heading'), true);
  assert.equal(await visible(page, '#reels-item'), true);
  await waitFor(() => page.eval('scrollTo(0, 1e6), loads > 3'), 'more suggested posts to load');
  await finish(page);
});

test('stays hidden behind a post or story opened on top of the feed', async () => {
  const page = await ext.open(HOME, home);
  await scrollToEnd(page);
  for (const path of ['/p/ABC123/', '/stories/some_user/1/']) {
    await page.eval(`history.pushState({}, '', '${path}')`);
    await pause(60);
    assert.equal(await anyVisible(page, '.suggested'), false, path);
  }
  await finish(page);
});

test('works for a feed that has no followed posts left to show', async () => {
  const page = await ext.open(HOME, home.replaceAll('class="followed"', 'class="followed" hidden style="display: none"')
    .replace("list.insertAdjacentHTML('beforeend', ", "$&window.loads < 2 ? '' : "));
  await scrollToEnd(page);
  assert.equal(await page.eval(`document.querySelectorAll('.followed').length`), 0);
  assert.equal(await visible(page, '#caught-up'), true);
  assert.equal(await anyVisible(page, '.suggested'), false);
  assert.equal(await visible(page, '#suggested-heading'), false);
  await finish(page);
});

// Instagram removes posts that are far off screen, and the end-of-feed block with them.
test('goes back to the top when a pause ends among suggested posts', async () => {
  const page = await ext.open(HOME, home);
  await ext.store('instagram', { enabled: false });
  await waitFor(() => page.eval('scrollTo(0, 1e6), loads > 6'), 'suggested posts to load');
  await page.eval(`document.getElementById('end').remove()`);
  assert.ok(await page.eval('scrollY > 1000'));
  await ext.store('instagram', {});
  await waitFor(() => page.eval('scrollY === 0'), 'the page to return to the top');
  await finish(page);
});

test('keeps the scroll position when the end of the feed is still there, or on other pages', async () => {
  for (const [name, change] of [['end present', ''], ['a profile', `history.pushState({}, '', '/some_user/'); document.getElementById('end').remove()`]]) {
    const page = await ext.open(HOME, home);
    await ext.store('instagram', { enabled: false });
    await scrollToEnd(page);
    await page.eval(`scrollTo(0, 500); ${change}`);
    await ext.store('instagram', {});
    await becomes(page, '#reels-item', 'hidden');
    await pause(60);
    assert.equal(await page.eval('scrollY'), 500, name);
    await finish(page);
    await ext.reset();
  }
});

test('switching tabs does not move a feed that is still being read', async () => {
  const page = await ext.open(HOME, home);
  await page.eval('scrollTo(0, 100)');
  assert.equal(await page.eval(`document.querySelector('#end')`), null);
  await page.eval(`document.dispatchEvent(new Event('visibilitychange'))`);
  await pause(60);
  assert.equal(await page.eval('scrollY'), 100);
  await finish(page);
});

// Which kinds of posts are playing, and which have ever started.
const PLAYING = `[...document.querySelectorAll('article :is(video, audio)')].filter((el) => !el.paused).map((el) => el.closest('article').className)`;
const toTheEnd = async (page) => {
  await page.eval(`window.started = []; addEventListener('play', ({ target }) => started.push(target.closest('article').className), true)`);
  await waitFor(() => page.eval(`scrollTo(0, 1e6), Boolean(document.querySelector('.suggested video'))`), 'the end of the feed');
};

test('suggested posts do not play, and a friend\'s video still does', async () => {
  const page = await ext.open(HOME, home);
  await waitFor(async () => (await page.eval(PLAYING)).join() === 'followed', 'the friend\'s video to play');
  await toTheEnd(page);
  await waitFor(async () => (await page.eval(PLAYING)).length === 0, 'the friend\'s video to stop when it is off screen');
  await pause(300); // six of Instagram's checks
  assert.deepEqual(await page.eval('started'), [], 'Instagram must not even try');
  await page.eval('scrollTo(0, 0)');
  await waitFor(async () => (await page.eval(PLAYING)).join() === 'followed', 'the friend\'s video to play again');
  await finish(page);
});

test('stops anything in a suggested post that plays anyway', async () => {
  const page = await ext.open(HOME, home);
  await toTheEnd(page);
  await page.eval(`{
    const post = document.querySelector('.suggested');
    const music = Object.assign(document.createElement('audio'), { src: SILENCE, muted: true, loop: true });
    post.append(music);
    for (const el of [music, post.querySelector('video')]) el.play().catch(() => {});
  }`);
  await waitFor(() => page.eval(`started.filter((kind) => kind === 'suggested').length === 2`), 'both to start');
  await waitFor(async () => (await page.eval(PLAYING)).length === 0, 'both to stop');
  await finish(page);
});

test('a suggested post plays while hiding is off and stops when it is back on', async () => {
  const page = await ext.open(HOME, home);
  await ext.store('instagram', { enabled: false });
  await toTheEnd(page);
  await waitFor(async () => (await page.eval(PLAYING)).join() === 'suggested', 'the suggested video to play');
  await ext.store('instagram', { enabled: true });
  await waitFor(async () => !(await page.eval(PLAYING)).includes('suggested'), 'it to stop');
  await finish(page);
});

test('all parts except Explore\'s apply to every page', () => {
  for (const pathname of ['/', '/direct/inbox/', '/p/ABC/']) {
    assert.deepEqual(globalThis.BP.partsAt(site, { pathname }).map(({ id }) => id), ['reels-tab', 'suggested-posts', 'suggested-accounts', 'seen-stories', 'reels-arrows', 'reels-queue'], pathname);
  }
});
