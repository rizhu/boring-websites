import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import '../../extension/core.js';
import '../../extension/sites/reddit.js';
import { becomes, finish, fixture, startExtension, visible } from '../harness.mjs';

const { sites, partsAt } = globalThis.BP;
const site = sites.find(({ id }) => id === 'reddit');
const REDDIT = 'https://www.reddit.com';
const old = fixture('reddit/old');
const LISTING = ['.post', '.promotedlink', '.nav-buttons'];
const TOP_BAR = ['.sr-list', '#sr-bar', '#sr-more-link'];
const notice = (page) => page.eval(`getComputedStyle(document.querySelector('#siteTable'), '::before').content`);

let ext;
before(async () => { ext = await startExtension(); }, { timeout: 30_000 });
after(() => ext?.stop());
beforeEach(() => ext.reset());

test('the feed is hidden on Home, r/all and r/popular in every order, and nowhere else', () => {
  const hidden = (pathname) => partsAt(site, { pathname }).some(({ id }) => id === 'feed');
  for (const pathname of [
    '/', '/best/', '/hot/', '/new', '/rising/', '/controversial/', '/top/', '/gilded/', '/comments/',
    '/r/all', '/r/all/', '/r/All/', '/r/all/new/', '/r/all/top/', '/r/all/comments/',
    '/r/popular', '/r/popular/', '/r/popular/hot/', '/r/all-pics/', '/r/all-pics-funny/top/', '/r/pics+all/', '/r/all+pics/new/',
  ]) assert.equal(hidden(pathname), true, pathname);
  for (const pathname of [
    '/r/pics/', '/r/pics/top/', '/r/pics+funny/', '/r/allthings/', '/r/popularscience/', '/r/overall/', '/r/mod/', '/r/friends/',
    '/r/pics/comments/abc/all/', '/r/all/comments/abc/a_post/', '/comments/abc/', '/r/all/search', '/search', '/search/',
    '/user/someone/', '/user/someone/saved/', '/user/someone/m/all/', '/user/all/', '/subreddits/popular/',
    '/message/inbox/', '/notifications', '/prefs/', '/submit', '/login/',
  ]) assert.equal(hidden(pathname), false, pathname);
});

test('Home, r/all and r/popular show a notice instead of posts, and keep the rest of the page', async () => {
  for (const url of [`${REDDIT}/`, `${REDDIT}/?count=25&after=t3_abc`, `${REDDIT}/r/all/top/?t=all`, `${REDDIT}/r/popular/`, 'https://old.reddit.com/', 'https://old.reddit.com/r/all/']) {
    const page = await ext.open(url, old);
    assert.equal(await page.eval('postHeightDuringParse'), 0, `${url} flashed`);
    for (const part of LISTING) assert.equal(await visible(page, part), false, `${url} ${part}`);
    assert.match(await notice(page), /Feed hidden/, url);
    for (const part of ['.tabmenu', '#mail', '#notifications', '#search', '#chooser-multi', '.footer']) {
      assert.equal(await visible(page, part), true, `${url} ${part}`);
    }
    await finish(page);
  }
});

// What the owner's Home showed on 2026-12-29: no posts, but a button that leads to r/popular.
test('an empty Home does not offer r/popular', async () => {
  const empty = old.replace(/<div class="thing link post">[\s\S]*?<div class="nav-buttons">.*?<\/div>/,
    '<div id="noresults"><h1>Welcome</h1><p><a class="c-btn c-btn-primary" href="/r/popular/">Browse popular posts</a></p></div>');
  assert.notEqual(empty, old);
  const page = await ext.open(`${REDDIT}/`, empty);
  assert.equal(await visible(page, '#noresults a'), false);
  assert.match(await notice(page), /Feed hidden/);
  await finish(page);
});

test('subreddits, posts, custom feeds and search keep their posts and comments', async () => {
  for (const path of ['/r/pics/', '/r/pics/comments/abc/a_post/', '/user/someone/m/all/', '/r/all/search?q=x', '/user/someone/saved/']) {
    const page = await ext.open(REDDIT + path, old);
    for (const part of [...LISTING, '.comment']) assert.equal(await visible(page, part), true, `${path} ${part}`);
    assert.equal(await notice(page), 'none', path);
    await finish(page);
  }
});

test('the row of subreddits is gone on every page, and "my subreddits" stays', async () => {
  for (const path of ['/', '/r/pics/', '/r/pics/comments/abc/a_post/', '/message/inbox/']) {
    const page = await ext.open(REDDIT + path, old);
    for (const part of TOP_BAR) assert.equal(await visible(page, part), false, `${path} ${part}`);
    assert.equal(await visible(page, '#my-subreddits'), true, path);
    await page.eval(`document.querySelector('.drop-choices').style.display = 'block'`); // as a click does
    assert.equal(await visible(page, '.drop-choices .choice'), true, path);
    await finish(page);
  }
});

test('the panel on the left loses r/all and nothing else', async () => {
  const relative = old.replaceAll('href="https://www.reddit.com/', 'href="/');
  for (const html of [old, relative]) {
    const page = await ext.open(`${REDDIT}/`, html);
    assert.equal(await visible(page, '#chooser-all'), false);
    for (const part of ['#chooser-home', '#chooser-multi', '#chooser-saved']) assert.equal(await visible(page, part), true, part);
    await finish(page);
  }
});

test('turning hiding off brings everything back', async () => {
  const page = await ext.open(`${REDDIT}/r/all/`, old);
  await ext.store('reddit', { enabled: false });
  await becomes(page, '.post', 'visible');
  for (const part of [...LISTING, ...TOP_BAR, '#chooser-all']) assert.equal(await visible(page, part), true, part);
  assert.equal(await notice(page), 'none');
  await finish(page);
});

test('the popup warns about a missing feed on Home only', async () => {
  const redesigned = old.replace('id="siteTable"', '');
  for (const [path, html, expected] of [
    ['/', old, /^$/],
    ['/', redesigned, /Can't find the feed on.*docs\/sites\/reddit\.md/],
    ['/r/pics/', redesigned, /^$/],
  ]) {
    const page = await ext.open(REDDIT + path, html);
    const popup = await ext.clickToolbarIcon(page);
    await new Promise((resolve) => setTimeout(resolve, 200)); // the check is async and may stay silent
    assert.match(await popup.eval(`document.querySelector('#reddit .warning').textContent`), expected, path);
    await finish(popup);
    await finish(page);
  }
});
