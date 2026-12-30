# Boring Websites: agent guide

A Chrome extension for sites that are useful but also waste the owner's time. For each site it removes the doomscrolling part and keeps the rest working. On LinkedIn the home feed, puzzle games, "Add to your feed" box and endless people suggestions are hidden, while "Start a post", messages, invitations, notifications, jobs and profiles stay. On Instagram the Reels tab, the suggested posts after "You're all caught up", the "Suggested for you" box beside the feed, the stories already seen and the posts on Explore are hidden, search keeps working, and a reel that is opened does not lead to the next. On YouTube the Shorts entry in the sidebar, the whole Home feed, the suggestions beside a video and all comments on videos and Shorts are hidden, and a Short that is opened does not lead to the next. On Reddit's old layout the Home feed, r/all, r/popular and the row of subreddits at the top are hidden.

Breaking a useful part of a site is worse than briefly showing a feed. All sites live in this one extension; do not split it.

Plain Manifest V3. No build step, no dependencies, no `npm install`.

## Where things are

| Path | Role |
|---|---|
| `extension/` | The folder Chrome loads. Only shipped files go here. |
| `extension/core.js` | Site registry, default settings, the "is it hiding now" rule, the "which swipe is next" rule and the "which parts are on this page" rule |
| `extension/content.js` | Runs on every supported site. Works out the state and lists the parts to hide in `<html data-boring-websites="feed games">` |
| `extension/sites/<id>.js` | One site's rules: hosts, its parts (each with an id, a page test, selectors and optionally `intercept` or `check`), and the optional hooks `redirect` and `startOver` |
| `extension/sites/<id>.css` | One rule per part, active while the attribute lists that part |
| `extension/describe-page.js` | Describes any live page's structure without its content; the popup runs it for "Copy page layout" |
| `extension/popup.*` | One section per site: the swipe and wait that unlock its settings, the swipe that shows it for 5 minutes, the on/off switch, warnings, "Copy page layout" |
| `test/unit.test.mjs` | Fast checks, including that every site is wired up completely |
| `test/core.test.mjs` | Shared behaviour in real Chrome |
| `test/describe-page.test.mjs` | "Copy page layout": what it must contain, and what must never get out |
| `test/sites/<id>.test.mjs` | One site's behaviour in real Chrome, using `test/fixtures/<id>/` |
| `test/harness.mjs`, `test/chrome.mjs` | Browser test helpers, DevTools Protocol client |
| `docs/sites/<id>.md` | A site's markup, evidence, decisions and repair notes |
| `docs/DECISIONS.md` | Why the extension is built this way, and what was rejected |
| `docs/LESSONS.md` | Mistakes already made, here and in similar projects |

`core.js`, `content.js`, `describe-page.js` and `popup.js` must not mention any site by name.

Settings live in `chrome.storage.local` as `{ <site id>: { enabled, pausedUntil, waitUntil } }`. `pausedUntil` is when a pause ends and `waitUntil` when the settings unlock, both in epoch ms and 0 for none. Only the popup uses `waitUntil`. The flow is popup → storage → `content.js` in every open tab → attribute → CSS.

## Commands

- `npm test`: everything, about 10 seconds. Runs real headless Chrome with throwaway profiles and no network. It never touches the owner's browser.
- `npm run test:unit`: under a second.
- `CHROME_PATH=/path/to/chrome npm test`: use another Chrome or Chromium.
- Rebuild icons: `for s in 16 32 48 128; do magick -background none -density 384 tools/icon.svg -resize ${s}x${s} PNG32:extension/icons/$s.png; done`

## Git

The owner allows every agent to commit directly to `master`, without asking, branching or opening a pull request. Run `npm test` first, keep each commit to one change, and say why in the message. The remote is `origin`, https://github.com/rizhu/boring-websites, and it is public: never commit personal data. Push only when asked.

## Adding a site

1. Agree on what is useful and what is not. Hide only the second part.
2. Get the real structure. Ask the owner to scroll until the distracting part is showing, open the popup on that page, click "Copy page layout" and paste the result to you. It works on any page. If it lacks a text or address you need, add that to the fixed lists in `describe-page.js`. Do not write selectors from memory.
3. Add `extension/sites/<id>.js` and `<id>.css`, using the LinkedIn pair as the pattern. The id becomes an HTML id and a storage key, so use lowercase letters and hyphens.
4. Add an entry to `content_scripts` in `manifest.json` and a `<script>` line in `popup.html`.
5. Add `docs/sites/<id>.md`, `test/fixtures/<id>/` and `test/sites/<id>.test.mjs`.
6. Run `npm test`. The "wiring" tests name anything you missed.

If a site needs something the core cannot do, extend the core for all sites and record it in `docs/DECISIONS.md`.

## Hiding one more thing on a site

Add a part to the site's `.js` and a matching rule to its `.css`, then extend its fixture, tests and doc. Mark the part `optional` if the site does not always show it; the popup never warns about optional parts. If a part is on everywhere but should be found only on some pages, add `expectedOn`, as YouTube's `feed` does. If hiding the wrong element could cost the owner something useful, add a `:not()` guard and a test for it, as the LinkedIn `suggestions` part does for invitations.

## Repairing a site

"The feed is showing again" usually means the site changed its markup.

1. Rule out the simple causes: hiding is on, no pause is running, and the tab was reloaded after the extension was. The popup reports a stale tab or a missing feed when opened on the affected page.
2. Ask the owner to open the popup on the affected page, click "Copy page layout" and paste the result to you. It contains no names or post text. `parts` shows how many elements each current selector matches, `signs` where known texts and links are, `aroundSigns` the blocks around them in order, and `after` what follows a list, such as an element that triggers loading.
3. Pick a feed from `likelyFeeds`: usually the most children, and by far the tallest. For a box, look through `namedElements`. Prefer `data-testid`, then `role` with landmarks. Never use hashed class names such as `cvajv0`.
4. Change the fixture to the new structure first and watch the tests fail. Then update the part's selectors in the site's `.js` and `.css`; a unit test keeps the two identical.
5. Record the date and evidence in `docs/sites/<id>.md`, and drop selectors that are clearly dead.

## Rules

- Read `docs/DECISIONS.md` before adding a permission, a service worker, a dependency or DOM insertion. Each was considered and left out for a stated reason.
- Passing tests do not prove a live site works, because the fixtures are copies. Say which of the two you checked.
- When you learn something the hard way, add it to `docs/LESSONS.md`. When you make or reverse a design choice, update `docs/DECISIONS.md`. Record dates and evidence.
- After an edit, the owner must click reload on `chrome://extensions` and then reload the affected tabs. Tell them.

## Status

| Site | Tests | Confirmed on the live site |
|---|---|---|
| LinkedIn `feed`, `games`, `follow` | pass in Chrome 159, 2026-12-29 | yes, by the owner on 2026-12-29 |
| LinkedIn `feed` keeping "Start a post" | pass in Chrome 159, 2026-12-29 | not yet. 1.17.0 is built from the layout the owner copied on 2026-12-29. Waiting for them to check it. |
| LinkedIn `suggestions` | pass in Chrome 159, 2026-12-29 | not yet. The first rule failed; 1.3.1 is built from the layout the owner copied on 2026-12-29. Waiting for them to check it. |
| Instagram `reels-tab`, `suggested-posts` | pass in Chrome 159, 2026-12-29 | yes, by the layout the owner copied on 2026-12-29 with hiding on: everything these parts target had a height of 0 |
| Instagram `suggested-accounts` | pass in Chrome 159, 2026-12-29 | yes, 2026-12-29: the owner's next copied layout shows the box at 0px. |
| Instagram `explore` | pass in Chrome 159, 2026-12-29 | not yet. Built from the layout the owner copied on 2026-12-29 and Instagram's public scripts. Signed out, Explore is a different page, so only the owner can check it. |
| Instagram `seen-stories` | pass in Chrome 159, 2026-12-29 | not yet. The owner's copied layout confirms the ring colors, but was made before the part was loaded. Signed out there are no stories, so only the owner can check it. |
| Instagram `reels-arrows`, `reels-queue` | pass in Chrome 159, 2026-12-29 | partly, by an agent, signed out, where Instagram uses a separate copy of the viewer; see `docs/sites/instagram.md`. Not yet confirmed by the owner. |
| YouTube `shorts-tab`, `feed` | pass in Chrome 159, 2026-12-29 | partly, by an agent, signed out; see `docs/sites/youtube.md`. The owner's signed-in Home is not yet confirmed. |
| YouTube `suggestions`, `comments` | pass in Chrome 159, 2026-12-29 | partly, by an agent, signed out. Not yet confirmed by the owner. |
| YouTube `shorts-arrows`, `shorts-queue` | pass in Chrome 159, 2026-12-29 | partly, by an agent, signed out and with autoscroll forced on. Not yet confirmed by the owner. |
| Reddit (old layout) `feed`, `top-bar`, `all-link` | pass in Chrome 159, 2026-12-29 | not yet. Built from the layout the owner copied on 2026-12-29 and Reddit's published templates. Reddit blocks agents, so only the owner can check it. |

Update this table once someone confirms a site.
