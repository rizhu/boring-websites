# Lessons

Mistakes that already cost time. Add new ones at the top of the right section, with a date. Lessons about one site's markup go in `docs/sites/`.

## From building this project

- **2026-12-29: some sites publish their old templates.** Reddit blocks automated browsers, and the owner's copied Home was empty, so neither could show a filled feed. Reddit's server code is public and matched the copy. It also showed which addresses count as r/all, which no page layout would. Look for published source before asking for another paste.
- **2026-12-29: hiding things can break the page's own arithmetic.** YouTube computes the current Short from scroll positions, so `display: none` on the others made it jump to a wrong one, and left its controls broken after hiding went off. Where a page measures its content, use `visibility: hidden`, and always test switching on and off in the middle.
- **2026-12-29: test the cause, not only the visible route.** Every scroll was blocked, yet autoscroll in a background tab would have moved on, because it does not scroll. Reading the site's handler (`Runtime.getProperties`, then `Debugger.getScriptSource`) showed it at once.
- **2026-12-29: run the same steps without the extension.** Shorts also changed when the window was resized. A control run showed that YouTube does this by itself.
- **2026-12-29: the address can change before the page does.** YouTube kept Home on screen for up to 426 ms after the address had moved on, so hiding by address would have flashed the feed. When a site marks its pages in the markup, select on that mark.
- **2026-12-29: a site's own color variable can vanish.** The YouTube notice used one from memory that no longer exists, and was black on black in the dark theme. The tests passed; only a screenshot showed it. Look at every notice in both themes, and give variables a fallback.
- **2026-12-29: some sites can be checked live without the owner.** YouTube works signed out, in the throwaway Chrome from `test/chrome.mjs`: call `open` without `respond`. Where a feed needs an account, try the rule on a public page built from the same elements.
- **2026-12-29: long feeds drop posts that are far off screen.** Instagram's copied list was 15,596px tall while its posts added up to about 4,600px. A rule of the form "everything after X" stops working once X is dropped. Compare a list's height with the sum of its children before relying on such a marker.
- **2026-12-29: the first version of the layout copy left out the order of blocks.** On My Network it could not show what sat between the invitations and the endless list, because it listed identical paths once. It now lists the children of each container in order. Before asking the owner for a paste, check on a fixture that it would answer the question.
- **2026-12-29: instructions that need DevTools do not get followed.** The owner was asked to paste a script into the console and send the output; they reported the problem but skipped that step. "Copy page layout" in the popup replaced it. Make reporting one click.
- **2026-12-29: a rule stitched together from two sources failed on the live site.** The LinkedIn `suggestions` selector combined two projects' notes, neither of which had seen the invitations and the list together. The rules that copied one project's live structure all worked. The owner's copied layout showed the cause at once: both sit in one container, so the guard for invitations switched the rule off.
- **2026-12-29: overlapping selectors hide dead ones.** With several selectors per part, deleting one broke no test because another still matched. Give each selector a fixture variant that only it can match, then delete it and check that a test fails.
- **2026-12-29: Chrome refuses JavaScript through AppleScript** unless "Allow JavaScript from Apple Events" is on in View > Developer. It is off on the owner's machine. That is a security setting, so ask instead of switching it on.
- **2026-12-29: top-level `const` in site files would collide.** Classic scripts in the popup share one global scope, so site files wrap their helpers in braces.
- **2026-12-29: renaming the project folder makes Chrome see a new extension.** An unpacked extension's id comes from its path, so the old install breaks and its settings are lost. Avoid moving the folder; if you must, tell the owner to remove the old entry and load the new one.
- **2026-12-29: `minimum_chrome_version` was too low.** It said 111 while the popup's CSS used `light-dark()`, which needs 123. Check it when using a newer browser feature.
- **2026-12-29: a test passed against the wrong page.** Request handlers in `test/chrome.mjs` were not tied to their page, so the first page's handler answered for later ones. The older-layout test passed without ever loading that layout. Handlers now check the session, and `open` in `test/harness.mjs` asserts which fixture it received. When a test passes on the first try, break the code and check that it fails.
- **2026-12-29: live, logged-in sites could not be reached from an agent session.** The Mac was locked, so Apple Events to Chrome timed out (the first attempt hung for two minutes). macOS also blocked reading Chrome's profile folder and taking screenshots. Ask the owner for "Copy page layout" from the popup, or use a browser tool they have connected. Put a short timeout on every `osascript` call.
- **2026-12-29: `Extensions.triggerAction` rejects page targets.** It needs the enclosing "tab" target, which `Target.getTargets` lists only with `filter: [{ type: 'tab' }]`.
- **2026-12-29: `--load-extension` no longer works in branded Chrome** (since 137). Use `Extensions.loadUnpacked`, which requires both `--remote-debugging-pipe` and `--enable-unsafe-extension-debugging`. A debugging port is not enough.

## From similar projects

Read from their code, specs and issues on 2026-12-29. Not reproduced here unless stated.

- **Class names are the first thing to break.** In late 2025 LinkedIn moved to hashed class names, and extensions relying on the old ones stopped working ([news-feed-eradicator #362](https://github.com/jordwest/news-feed-eradicator/issues/362), [escapethealgorithm #32](https://github.com/nestolobo/escapethealgorithm/pull/32)). A markup change is the most likely way for any site here to break.
- **Three rounds of fixes passed on a mock and failed on the real site** ([linkedin-filter #11](https://github.com/SimonDiff/linkedin-filter/pull/11)), because the mock lacked wrapper elements the real page has. Build fixtures from a recorded structure, never from memory.
- **Text labels are fragile.** They depend on the interface language. Use them only as a fallback.
- **Growing a box outwards from its heading takes too much.** [PeaceBeStill](https://github.com/nascosto/PeaceBeStill) needed a long list of exceptions after hiding an advert also hid "Manage my network" and the site footer. Anchor on a component id or link address at a fixed depth instead.
