// "Copy page layout": what an agent needs is in, everything personal is out.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { finish, fixture, startExtension, waitFor } from './harness.mjs';

const anyPage = fixture('any-page');
const modern = fixture('linkedin/modern');

let ext;
before(async () => { ext = await startExtension(); }, { timeout: 30_000 });
after(() => ext?.stop());
beforeEach(() => ext.reset());

async function copyLayout(url, html) {
  const page = await ext.open(url, html);
  const popup = await ext.clickToolbarIcon(page);
  // Stubbed because headless Chrome may share the real clipboard with the owner.
  await popup.eval(`navigator.clipboard.writeText = async (text) => { window.copied = text; }`);
  await popup.eval(`document.querySelector('#report button').click()`);
  const status = await waitFor(() => popup.eval(`document.querySelector('#report span').textContent`), 'an answer');
  assert.match(status, /^Copied/);
  const text = await popup.eval('window.copied');
  await finish(popup);
  await finish(page);
  return { text, layout: JSON.parse(text) };
}

test('works on a site the extension does not support, and shows the order around known texts', async () => {
  const { layout } = await copyLayout('https://any.example/secret_name/status/12345/', anyPage);
  assert.equal(layout.host, 'any.example');
  assert.equal(layout.page, '/*/status/*');
  assert.equal(layout.hiding, 'nothing');
  assert.equal(layout.parts, undefined);
  assert.deepEqual(layout.likelyFeeds[0].inOrder.map((line) => line.replace(/ \d+px$/, '')), [
    'article ×2',
    `div#end {"you're all caught up", "you've seen all new posts from the past # days", picture illo-confirm-refresh}`,
    'div {"suggested posts"}',
    'article {"suggested for you"}',
    'div[role="progressbar"] {loading}',
  ]);
  // Sidebars often sit outside <main>.
  assert.ok(layout.signs.some((line) => line.startsWith('nav > a {link /reels/}')), layout.signs.join('\n'));
  assert.ok(layout.aroundSigns.some(({ path }) => path === 'nav'));
  assert.ok(!layout.signs.some((line) => line.startsWith('main') && line.includes('{link')), 'a link to another site is not a sign');
});

test('leaves out names, texts, links and ids', async () => {
  const { text } = await copyLayout('https://any.example/secret_name/', anyPage);
  assert.ok(text.includes('.card-body') && text.includes('[data-testid]'), 'the elements themselves are described');
  assert.ok(!/secret|conversation|other\.example|12345/i.test(text), text.match(/.*(secret|conversation|other\.example|12345).*/i)?.[0]);
});

test('on a supported site it also reports the selectors in use', async () => {
  const personal = modern
    .replace('aria-label="Sidebar"', 'aria-label="Conversation with Secret Name"')
    .replace('data-lazy-mount-id="2"', 'data-lazy-mount-id="2" id="urn-7123456789" componentkey="secretkey7123456789"');
  const { text, layout } = await copyLayout('https://www.linkedin.com/feed/', personal);
  assert.equal(layout.page, '/feed');
  assert.equal(layout.hiding, 'feed games follow');
  assert.deepEqual(layout.parts, { feed: [1, 1, 0], games: [1, 1, 0], follow: [1, 1, 0] });
  assert.ok(layout.namedElements.some((line) => line.includes('[data-testid="mainFeed"]')));
  for (const leak of ['Secret', 'secretkey', '7123456789', 'First post', 'Some Person', '/in/', 'Solve']) {
    assert.ok(!text.includes(leak), `the layout contains "${leak}"`);
  }
});

// Without it, YouTube's Home cannot be told apart from Subscriptions.
test('includes the page type that some sites put on their elements', async () => {
  const { layout } = await copyLayout('https://www.youtube.com/', fixture('youtube/home'));
  assert.deepEqual(layout.parts, { 'shorts-tab': [1, 1, 1], feed: [1], suggestions: [1], comments: [0, 0, 0, 0, 0], 'shorts-arrows': [0], 'shorts-queue': [0] });
  assert.ok(layout.signs.some((line) => line.includes('ytd-browse[page-subtype="home"]')), layout.signs.join('\n'));
});

// Instagram marks a seen story only with the color of a drawn ring, and perhaps in its label.
test('says which color a small drawing has and whether a label ends in "seen", without the name', async () => {
  const labelled = fixture('instagram/home').replace('<div role="button"><canvas', '<div role="button" aria-label="Story by secret_name, not seen"><canvas');
  const { text, layout } = await copyLayout('https://www.instagram.com/', labelled);
  for (const color of ['color', 'grey', 'none']) assert.ok(layout.signs.some((line) => line.includes(`canvas {drawing ${color}}`)), color);
  assert.ok(layout.signs.some((line) => line.includes('{aria-label ends in "not seen"}')));
  assert.ok(!text.includes('secret_name'));
});

test('says so when Chrome does not let extensions read the page', async () => {
  const popup = ext.popup; // its own tab is an extension page, for which activeTab was never granted
  await popup.eval(`document.querySelector('#report button').click()`);
  const status = await waitFor(() => popup.eval(`document.querySelector('#report span').textContent`), 'an answer');
  assert.match(status, /^Could not copy this page: /);
});
