import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import '../../extension/core.js';
import '../../extension/sites/linkedin.js';
import { becomes, finish, fixture, startExtension, visible, waitFor } from '../harness.mjs';

const { sites, partsAt } = globalThis.BP;
const site = sites.find(({ id }) => id === 'linkedin');
const FEED = 'https://www.linkedin.com/feed/';
const NETWORK = 'https://www.linkedin.com/mynetwork/grow/';
const POST = '.post [role=listitem]';
const modern = fixture('linkedin/modern');
const legacy = fixture('linkedin/legacy');
const network = fixture('linkedin/network');
const SUGGESTION = '.suggestion [role=listitem]';
const INVITATION = '#invitations [role=listitem]';

let ext;
before(async () => { ext = await startExtension(); }, { timeout: 30_000 });
after(() => ext?.stop());
beforeEach(() => ext.reset());

test('each page hides only its own parts', () => {
  const at = (pathname) => partsAt(site, { pathname }).map(({ id }) => id).join(' ');
  for (const pathname of ['/feed', '/feed/']) assert.equal(at(pathname), 'feed games follow', pathname);
  for (const pathname of ['/mynetwork/', '/mynetwork/grow', '/mynetwork/grow/']) assert.equal(at(pathname), 'suggestions', pathname);
  for (const pathname of [
    '/', '/feed/update/urn:li:activity:1/', '/feedback/', '/messaging/', '/in/feed/',
    '/mynetwork/invitation-manager/', '/mynetwork/catch-up/', '/mynetwork/discover-hub/', '/games/zip/',
  ]) assert.equal(at(pathname), '', pathname);
});

test('pinned post links resolve to the post page, and only for real post URNs', () => {
  assert.equal(
    site.redirect({ pathname: '/feed/', search: '?highlightedUpdateUrn=urn%3Ali%3Aactivity%3A7123&origin=NOTIFICATION' }),
    '/feed/update/urn:li:activity:7123/',
  );
  for (const search of ['', '?highlightedUpdateUrn=', '?highlightedUpdateUrn=urn:li:activity:1/../../x', '?highlightedUpdateUrn=//evil.example']) {
    assert.equal(site.redirect({ pathname: '/feed/', search }), null, search);
  }
  assert.equal(site.redirect({ pathname: '/mynetwork/grow/', search: '?highlightedUpdateUrn=urn:li:activity:7' }), null);
});

test('hides the posts, shows the notice, and leaves the rest of the page alone', async () => {
  const page = await ext.open(FEED, modern);
  assert.equal(await visible(page, POST), false);
  for (const part of ['nav', '#profile-card', '#news-card', '#site-footer']) {
    assert.equal(await visible(page, part), true, part);
  }
  const notice = await page.eval(`getComputedStyle(document.querySelector('[data-testid=mainFeed]'), '::after').content`);
  assert.match(notice, /Feed hidden/);
  await finish(page);
});

test('keeps "Start a post" and nothing else of the feed', async () => {
  const COMPOSER = '[aria-label="Start a post"]';
  for (const [name, html] of Object.entries({ modern, renamed: modern.replace('data-testid="mainFeed"', '') })) {
    const page = await ext.open(FEED, html);
    assert.equal(await visible(page, COMPOSER), true, name);
    for (const part of ['#sort-bar [role=listitem]', '#new-posts [role=listitem]', POST]) {
      assert.equal(await visible(page, part), false, `${name} ${part}`);
    }
    const clickable = await page.eval(`(() => {
      const composer = document.querySelector('${COMPOSER}');
      const { x, y, width, height } = composer.getBoundingClientRect();
      return composer.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    })()`);
    assert.equal(clickable, true, name);
    await finish(page);
  }

  // The older layout keeps it outside the list.
  const older = await ext.open(FEED, legacy);
  assert.equal(await visible(older, '.share-box-feed-entry__closed-share-box'), true);
  await finish(older);
});

test('hides a post that takes the place of "Start a post"', async () => {
  const [composer] = modern.match(/<div [^>]*id="composer">[\s\S]*?(?=<div data-lazy-mount-id="2")/);
  const [between] = modern.match(/<div data-lazy-mount-id="2"[\s\S]*?(?=<div data-lazy-mount-id="5")/);
  const page = await ext.open(FEED, modern.replace(composer, '').replace(between, ''));
  assert.equal(await page.eval(`document.querySelector('[data-testid=mainFeed]').firstElementChild.className`), 'post');
  assert.equal(await visible(page, POST), false);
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

test('hides the puzzle games and "Add to your feed" on Home, but not LinkedIn News', async () => {
  const page = await ext.open(FEED, modern);
  assert.equal(await visible(page, '#games-card'), false);
  assert.equal(await visible(page, '#follow-person'), false);
  assert.equal(await visible(page, '#news-card'), true);
  await ext.store('linkedin', { enabled: false });
  await becomes(page, '#games-card', 'visible');
  assert.equal(await visible(page, '#follow-person'), true);
  await finish(page);

  // Each variant leaves only one selector per box able to match.
  const [followBox] = modern.match(/<div id="follow-card"[\s\S]*?<\/div>\s*<\/div>/);
  const linksMoved = modern
    .replace('<a href="/games/zip/">Solve Zip</a>', '<p><a href="/games/zip/">Solve Zip</a></p>')
    .replace('<a href="/mynetwork/discover-hub/">View all recommendations</a>', '<p><a href="/mynetwork/discover-hub/">View all</a></p>');
  const boxesMoved = modern
    .replace('id="feedRightNavGamesComponentRef"', '')
    .replace(followBox, '')
    .replace('<aside aria-label="Aside">', `$&${followBox}`);
  await ext.reset();
  for (const [name, html, boxes, news] of [
    ['links moved', linksMoved, ['#games-card', '#follow-person'], '#news-card'],
    ['boxes moved', boxesMoved, ['#games-card', '#follow-person'], '#news-card'],
    ['legacy', legacy, ['#games-entrypoints-module', '.feed-follows-module'], '#legacy-news'],
  ]) {
    const other = await ext.open(FEED, html);
    for (const box of boxes) assert.equal(await visible(other, box), false, `${name} ${box}`);
    assert.equal(await visible(other, news), true, `${name} news`);
    await finish(other);
  }
});

test('hides the endless suggestions on My Network and stops them loading', async () => {
  const page = await ext.open(NETWORK, network);
  assert.equal(await visible(page, SUGGESTION), false);
  assert.equal(await visible(page, '#suggestions h2'), false);
  for (const part of [INVITATION, '#card-module p', '#carousel-module p', '#people-module [role=listitem]', '#manage-card']) {
    assert.equal(await visible(page, part), true, part);
  }
  const notice = await page.eval(`getComputedStyle(document.querySelector('#suggestions'), '::before').content`);
  assert.match(notice, /Suggestions hidden/);
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(await page.eval('loads'), 0);
  await ext.store('linkedin', { enabled: false });
  await becomes(page, SUGGESTION, 'visible');
  await waitFor(() => page.eval('loads > 0'), 'the visible suggestions to load more people');
  await finish(page);
});

test('never hides invitations, even if LinkedIn gives them the place and shape of the suggestions', async () => {
  const [, suggestions] = network.match(/(<section id="suggestions"[\s\S]*?<\/section>)/);
  const [, invitations] = network.match(/(<section id="invitations"[\s\S]*?<\/section>)/);
  const [, item] = invitations.match(/(<div role="listitem">[\s\S]*?<\/div>)/);
  const moved = network.replace(invitations, '').replace(suggestions, `
    <section id="invitations" componentkey="pending-invitations-preview"><div>
      <a href="/mynetwork/invitation-manager/">Invitations</a><div role="list">${item}</div>
    </div></section><i class="sentinel"></i>`);
  // Either marker alone must be enough to protect them.
  for (const html of [
    moved,
    moved.replace('componentkey="pending-invitations-preview"', ''),
    moved.replace('/mynetwork/invitation-manager/', '/somewhere/'),
  ]) {
    const page = await ext.open(NETWORK, html);
    assert.equal(await visible(page, INVITATION), true);
    const popup = await ext.clickToolbarIcon(page);
    await waitFor(() => popup.eval(`/Can't find the endless suggestions/.test(document.querySelector('.warning').textContent)`), 'the warning');
    await finish(popup);
    await finish(page);
  }

  // Without either marker the rule does match, so the checks above test the guards themselves.
  const unmarked = await ext.open(NETWORK, moved
    .replace('componentkey="pending-invitations-preview"', '')
    .replace('/mynetwork/invitation-manager/', '/somewhere/'));
  assert.equal(await visible(unmarked, INVITATION), false);
  await finish(unmarked);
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
