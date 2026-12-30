# Lessons

Mistakes that already cost time. Add new ones at the top of the right section, with a date.

## From building this project

- **2026-12-29: a test passed against the wrong page.** Request handlers in `test/chrome.mjs` were not tied to their page, so the first page's handler answered for later ones. The older-layout test passed without ever loading that layout. Handlers now check the session, and `openFeed` asserts which fixture it received. When a test passes on the first try, break the code and check that it fails.
- **2026-12-29: the live site could not be reached from an agent session.** The Mac was locked, so Apple Events to Chrome timed out (the first attempt hung for two minutes). macOS also blocks reading Chrome's profile folder and taking screenshots. Logged out, `/feed/` redirects to a login page. Ask the owner to run the probe, or use a browser tool they have connected. Put a short timeout on every `osascript` call.
- **2026-12-29: `Extensions.triggerAction` rejects page targets.** It needs the enclosing "tab" target, which `Target.getTargets` lists only with `filter: [{ type: 'tab' }]`.
- **2026-12-29: `--load-extension` no longer works in branded Chrome** (since 137). Use `Extensions.loadUnpacked`, which requires both `--remote-debugging-pipe` and `--enable-unsafe-extension-debugging`. A debugging port is not enough.

## From similar projects

Read from their code, specs and issues on 2026-12-29. Not reproduced here unless stated.

- **Class-based selectors died in late 2025.** LinkedIn moved to hashed class names, and extensions relying on `.scaffold-layout__main` or `.feed-shared-update-v2` stopped working ([news-feed-eradicator #362](https://github.com/jordwest/news-feed-eradicator/issues/362), [escapethealgorithm #32](https://github.com/nestolobo/escapethealgorithm/pull/32)). This is the most likely way for this extension to break.
- **Do not match `componentkey*="MAIN_FEED"`.** Individual post cards contain it too, not only the list ([linkedin-filter #11](https://github.com/SimonDiff/linkedin-filter/pull/11)).
- **Three rounds of fixes passed on a mock and failed on the real site** (same link), because the mock lacked wrapper elements the real page has. Build fixtures from a recorded structure, never from memory.
- **Post wrappers carry an inline `display: contents`.** Overriding it needs `!important` ([linkedin-feed-filter](https://github.com/rmanak/linkedin-feed-filter)). The fixture reproduces this.
- **LinkedIn scrolls `main#workspace`, not the window** (same source). `window.scrollY` tells you nothing there.
- **English labels are fragile.** Text such as "Promoted" or "Start a post" depends on the interface language. The primary selector here uses no text; the second one does and is only a fallback.
