// Watching a video: no suggestions beside it and no comments below it.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { becomes, finish, fixture, startExtension, visible, waitFor } from '../harness.mjs';

const VIDEO = 'https://www.youtube.com/watch?v=abc';
const watch = fixture('youtube/watch');
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));
const GONE = ['#related', 'ytd-comments', '#comment-teaser', '[target-id="engagement-panel-comments-section"]'];
const KEPT = ['#player', '#description', '#playlist', '#chat-container', '[target-id="engagement-panel-searchable-transcript"]'];

let ext;
before(async () => { ext = await startExtension(); }, { timeout: 30_000 });
after(() => ext?.stop());
beforeEach(() => ext.reset());

test('hides the suggestions and comments, loads none, and keeps the rest of the page', async () => {
  const page = await ext.open(VIDEO, watch);
  await page.eval('scrollTo(0, 1e6)');
  await settle();
  for (const part of GONE) assert.equal(await visible(page, part), false, part);
  for (const part of KEPT) assert.equal(await visible(page, part), true, part);
  assert.equal(await page.eval('loads'), 0);
  await finish(page);
});

test('turning hiding off brings them back, and they load', async () => {
  const page = await ext.open(VIDEO, watch);
  await ext.store('youtube', { enabled: false });
  for (const part of GONE) await becomes(page, part, 'visible');
  await waitFor(() => page.eval(`Boolean(document.querySelector('yt-lockup-view-model') && document.querySelector('ytd-comment-thread-renderer'))`), 'both lists to load');
  await finish(page);
});

test('leaves comments below a channel\'s post alone', async () => {
  const page = await ext.open('https://www.youtube.com/post/abc', '<!doctype html><body><ytd-browse><ytd-comments id="comments">Comments</ytd-comments></ytd-browse>');
  assert.equal(await visible(page, 'ytd-comments'), true);
  await finish(page);
});

test('the popup warns when it cannot find them', async () => {
  for (const [html, expected] of [
    [watch, /^$/],
    [watch.replace('id="related"', '').replace('id="comments"', '').replace('id="comment-teaser"', '').replace('engagement-panel-comments-section', 'panel'),
      /Can't find the suggestions beside a video or comments on/],
  ]) {
    const page = await ext.open(VIDEO, html);
    const popup = await ext.clickToolbarIcon(page);
    await settle(); // the check is async and may stay silent
    assert.match(await popup.eval(`document.querySelector('#youtube .warning').textContent`), expected);
    await finish(popup);
    await finish(page);
  }
});
