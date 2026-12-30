import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import '../../extension/core.js';
import '../../extension/sites/instagram.js';
import { becomes, finish, fixture, startExtension, visible, waitFor } from '../harness.mjs';

const { sites, partsAt } = globalThis.BP;
const site = sites.find(({ id }) => id === 'instagram');
const EXPLORE = 'https://www.instagram.com/explore/';
const explore = fixture('instagram/explore');
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const playing = (page) => page.eval(`[...document.querySelectorAll('video, audio')].some((el) => !el.paused)`);

let ext;
before(async () => { ext = await startExtension(); }, { timeout: 30_000 });
after(() => ext?.stop());
beforeEach(() => ext.reset());

test('only Explore itself is affected, not search results, hashtags or places', () => {
  const applies = (pathname) => partsAt(site, { pathname }).some(({ id }) => id === 'explore');
  for (const pathname of ['/explore', '/explore/']) assert.equal(applies(pathname), true, pathname);
  for (const pathname of ['/', '/explore/search/', '/explore/search/keyword/', '/explore/tags/cats/', '/explore/locations/1/x/', '/explore/people/', '/p/ABC123/', '/explorer/']) {
    assert.equal(applies(pathname), false, pathname);
  }
});

test('hides the posts, keeps the search bar and stops loading', async () => {
  const page = await ext.open(EXPLORE, explore);
  assert.equal(await visible(page, '.tile'), false);
  assert.equal(await visible(page, '#loader'), false);
  for (const part of ['#search-input', 'footer']) assert.equal(await visible(page, part), true, part);
  assert.match(await page.eval(`getComputedStyle(document.querySelector('#posts'), '::before').content`), /Posts hidden/);
  await pause(300);
  assert.equal(await page.eval('loads'), 1, 'nothing loads after the first posts');
  await ext.store('instagram', { enabled: false });
  await becomes(page, '.tile', 'visible');
  await waitFor(() => page.eval('scrollTo(0, 1e6), loads > 1'), 'more posts to load');
  await finish(page);
});

test('searching works, and its results can be clicked', async () => {
  const page = await ext.open(EXPLORE, explore);
  await page.eval(`document.querySelector('#search-input').focus()`);
  await page.send('Input.insertText', { text: 'some' });
  await becomes(page, '#results a', 'visible');
  assert.equal(await visible(page, '#search-input'), true);
  assert.equal(await page.eval(`(() => {
    const { x, y, width, height } = document.querySelector('#results a').getBoundingClientRect();
    return document.elementFromPoint(x + width / 2, y + height / 2)?.matches('#results a');
  })()`), true);
  await finish(page);
});

test('finds the posts by the loader alone and by the posts alone', async () => {
  for (const [name, html] of Object.entries({
    'no loader': explore.replace('role="progressbar" style="height: 48px"', 'style="height: 48px"'),
    'posts renamed': explore.replace('tile" data-interactable=""', 'tile"'),
  })) {
    const page = await ext.open(EXPLORE, html);
    assert.equal(await visible(page, '.tile'), false, name);
    assert.equal(await visible(page, '#search-input'), true, name);
    await finish(page);
  }
});

test('never hides the search bar, even if it takes the shape of the posts', async () => {
  const box = /<div id="search-block"[\s\S]*?(?=<div class="html-div" style="height: 24px")/;
  for (const [name, shaped] of Object.entries({
    loader: '<div id="search-block"><div><input id="search-input"></div><div id="search-box"><div role="progressbar">Loading</div></div></div>',
    posts: '<div id="search-block"><div><div><div><div id="search-box"><div data-interactable=""><input id="search-input"></div></div></div></div></div></div>',
  })) {
    const page = await ext.open(EXPLORE, explore.replace(box, shaped));
    assert.equal(await visible(page, '#search-input'), true, name);
    assert.equal(await visible(page, '.tile'), false, name);
    await finish(page);
  }
});

test('hidden posts do not play, and one that plays stops when hiding comes back', async () => {
  const page = await ext.open(EXPLORE, explore);
  await pause(300); // six of Instagram's checks
  assert.equal(await page.eval('started'), 0, 'Instagram must not even try');
  await page.eval(`{ // a player that does not look whether it is hidden
    const music = Object.assign(document.createElement('audio'), { src: SILENCE, muted: true, loop: true });
    document.querySelector('.tile').append(music);
    music.play().catch(() => {});
  }`);
  await waitFor(() => page.eval('started > 0'), 'a hidden post to be started anyway');
  await waitFor(async () => !(await playing(page)), 'it to stop');

  await ext.store('instagram', { enabled: false });
  await waitFor(() => playing(page), 'a visible post to play');
  await ext.store('instagram', { enabled: true });
  await waitFor(async () => !(await playing(page)), 'it to stop');
  await finish(page);
});

test('leaves the same layout alone at other addresses', async () => {
  for (const path of ['search/keyword/?q=cats', 'tags/cats/', '../some_user/']) {
    const page = await ext.open(new URL(path, EXPLORE).href, explore);
    assert.equal(await visible(page, '.tile'), true, path);
    await finish(page);
  }
});

test('follows the address when moving between Explore and search results', async () => {
  const page = await ext.open(EXPLORE, explore);
  await page.eval(`history.pushState({}, '', '/explore/search/keyword/?q=cats')`);
  await becomes(page, '.tile', 'visible');
  await page.eval('history.back()');
  await becomes(page, '.tile', 'hidden');
  await finish(page);
});
