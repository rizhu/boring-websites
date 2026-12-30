// The story row on Home: only people with a story the owner has not seen.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { finish, fixture, startExtension, waitFor } from '../harness.mjs';

const HOME = 'https://www.instagram.com/';
const home = fixture('instagram/home');

let ext;
before(async () => { ext = await startExtension(); }, { timeout: 30_000 });
after(() => ext?.stop());
beforeEach(() => ext.reset());

// Which stories can be seen, and at which place in the row.
const LOOK = `[...document.querySelectorAll('#tray li:has(span)')]
  .filter((el) => getComputedStyle(el).visibility === 'visible' && el.getBoundingClientRect().height > 0)
  .map((el) => [Number(el.id.slice(6)), (el.getBoundingClientRect().left - tray.getBoundingClientRect().left + tray.scrollLeft) / WIDTH])
  .sort(([a], [b]) => a - b)`;
const shows = (page, expected, what) => waitFor(
  async () => JSON.stringify(await page.eval(LOOK)) === JSON.stringify(expected), what,
).catch(async (error) => { throw new Error(`${error.message}; it shows ${JSON.stringify(await page.eval(LOOK))}`); });
const inARow = (...stories) => stories.map((story, place) => [story, place]);
const change = (page, story, ring) => page.eval(`stories[${story}] = '${ring}'; showStories()`);

test('shows only new stories, pink or green, without holes, and keeps an entry that has no ring', async () => {
  const page = await ext.open(HOME, home);
  await shows(page, inARow(0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11), 'only new stories'); // 4 and 12 are grey
  await finish(page);
});

test('a story goes once it has been watched, and comes back when there is a new one', async () => {
  const page = await ext.open(HOME, home);
  await shows(page, inARow(0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11), 'only new stories');
  await change(page, 1, 'grey');
  await change(page, 2, 'grey');
  await shows(page, inARow(0, 3, 5, 6, 7, 8, 9, 10, 11), 'the watched ones to go');
  await change(page, 2, 'green');
  await shows(page, inARow(0, 2, 3, 5, 6, 7, 8, 9, 10, 11), 'one to come back');
  await finish(page);
});

test('leaves no holes after scrolling the row', async () => {
  const page = await ext.open(HOME, home);
  await shows(page, inARow(0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11), 'only new stories');
  await page.eval(`tray.scrollLeft = 10 * WIDTH`); // now the first five, with the grey one, are not in the page
  await waitFor(() => page.eval(`!document.getElementById('story-4')`), 'the first stories to be removed');
  await shows(page, [[5, 4], [6, 5], [7, 6], [8, 7], [9, 8], [10, 9], [11, 10]], 'the rest to keep their places');
  await finish(page);
});

test('a seen story is never on screen, not even at first', async () => {
  const watch = `<script>window.flashed = []; (function look() {
    for (const [story] of ${LOOK}) if (stories[story] === 'grey') flashed.push(story);
    requestAnimationFrame(look);
  })()</script>`;
  const page = await ext.open(HOME, home + watch);
  await shows(page, inARow(0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11), 'only new stories');
  assert.deepEqual(await page.eval('flashed'), []);
  await finish(page);
});

test('turning hiding off shows every story in its own place', async () => {
  const page = await ext.open(HOME, home);
  await shows(page, inARow(0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11), 'only new stories');
  await ext.store('instagram', { enabled: false });
  await shows(page, inARow(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12), 'all stories');
  await finish(page);
});

test('shows everyone if Instagram ever draws the ring in another way', async () => {
  const page = await ext.open(HOME, home.replaceAll("querySelector('canvas')", "querySelector('i')")
    .replace(/<canvas .*?<\/canvas>/, '<i></i>').replace('drawRing(shown', '(() => {})(shown'));
  await new Promise((resolve) => setTimeout(resolve, 600)); // more than two checks
  assert.equal((await page.eval(LOOK)).length, 13);
  await finish(page);
});
