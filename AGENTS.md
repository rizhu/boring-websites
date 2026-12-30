# LinkedIn No Scroll: agent guide

A Chrome extension that hides the LinkedIn **home feed** and nothing else. The owner wastes time scrolling it but needs messages, notifications, jobs and profiles, so breaking any of those is worse than briefly showing the feed.

Plain Manifest V3. No build step, no dependencies, no `npm install`. The project is deliberately not in git (owner's request), so these docs are its only history.

## Where things are

| Path | Role |
|---|---|
| `extension/` | The folder Chrome loads. Only shipped files go here. |
| `extension/logic.js` | Pure rules and `FEED_SELECTORS`, shared by content script, popup and tests |
| `extension/content.js` | Works out the state and writes `<html data-lns="hide">` |
| `extension/feed.css` | Hides the feed and shows the notice while that attribute is set |
| `extension/popup.*` | On/off switch, 5 and 15 minute pauses, warnings |
| `test/` | `unit.test.mjs`, `e2e.test.mjs`, `chrome.mjs` (DevTools Protocol client), `fixtures/` |
| `tools/` | `probe-feed-dom.js` (inspects the live page), `icon.svg` |
| `docs/LINKEDIN_DOM.md` | Selectors, their evidence, and how to repair them |
| `docs/DECISIONS.md` | Why it is built this way, and what was rejected |
| `docs/LESSONS.md` | Mistakes already made, here and in similar projects |

State lives in `chrome.storage.local`: `enabled` (boolean) and `pausedUntil` (epoch ms, 0 for none). The flow is popup → storage → `content.js` in every open tab → attribute → CSS.

## Commands

- `npm test`: everything, about 6 seconds. Runs real headless Chrome with a throwaway profile and no network. It never touches the owner's browser.
- `npm run test:unit`: under a second.
- `CHROME_PATH=/path/to/chrome npm test`: use another Chrome or Chromium.
- Rebuild icons: `for s in 16 32 48 128; do magick -background none -density 384 tools/icon.svg -resize ${s}x${s} PNG32:extension/icons/$s.png; done`

## Common tasks

- **"The feed is showing again."** LinkedIn probably changed its markup. Follow the repair steps in `docs/LINKEDIN_DOM.md`.
- **Changing a selector.** Edit `logic.js`, both lists in `feed.css`, and `tools/probe-feed-dom.js`. A unit test fails if they differ. Update the fixture and the evidence table as well.
- **After any edit.** The owner must click reload on `chrome://extensions` and then reload open LinkedIn tabs.

## Rules

- Read `docs/DECISIONS.md` before adding a permission, a service worker, a dependency or DOM insertion. Each was considered and left out for a stated reason.
- Never select on LinkedIn's hashed class names such as `cvajv0`. They change with every build.
- Passing tests do not prove the live site works, because the fixtures are copies. Say which of the two you checked.
- When you learn something the hard way, add it to `docs/LESSONS.md`. When you make or reverse a design choice, update `docs/DECISIONS.md`. Record dates and evidence.

## Status

2026-12-29, version 1.0.0: all tests pass in Chrome 159. **Not yet confirmed on a logged-in LinkedIn page.** The selectors come from other projects' live inspections (see `docs/LINKEDIN_DOM.md`). Update this line once someone confirms it.
