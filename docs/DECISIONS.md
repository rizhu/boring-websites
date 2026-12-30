# Design decisions

Choices that apply to every site. Site-specific ones are in `docs/sites/`. All made on 2026-12-29 unless dated otherwise. When you reverse one, edit it and say why.

## 1. One extension, one small set of files per site

The project began as "LinkedIn No Scroll". The owner then widened the goal to any site that mixes useful parts with doomscrolling, and wants it all in one extension.

The core knows nothing about particular sites. Each site is a rules file and a CSS file, and each web page loads only its own. The manifest and popup list the sites by hand, because a build step or runtime script registration would cost more than two lines per site. The "wiring" unit tests catch a forgotten line.

- **A site is a list of parts.** Each part has its own pages and selectors, for example LinkedIn's `feed` and `suggestions`. Added when the owner asked for three more things to go, on two different pages.
- **Still one switch per site.** The owner asked for those things to be removed, not for separate controls. Give parts their own switches only when the owner wants to keep one of them.
- **Settings are stored per site,** so changing one never disturbs another.

## 2. CSS hides content; JavaScript sets one attribute and, rarely, intercepts an event

`content.js` lists the parts to hide in `data-boring-websites` on `<html>`, and the site's CSS does the rest. CSS keeps working while the page re-renders, needs no scan of the page, and is undone by removing the attribute.

- **An attribute, not a class,** because React rewrites `className` when it re-renders.
- **Rejected: removing feed nodes.** React throws or restores them.
- **Rejected: a MutationObserver over the whole page,** including to find boxes by their heading text. Several similar extensions do this. It runs constantly, depends on the interface language and invites feedback loops. `:has()` with link addresses and component ids has been enough. The only observer here watches that single attribute on `<html>`.
- **`intercept`, for what CSS cannot stop.** A part can list event handlers that run before the page's own, and only while the part is hidden. Added for YouTube Shorts, where autoscroll in a background tab loads the next Short without scrolling. Use it last: whatever CSS can do survives redesigns better and undoes itself. **Rejected: blocking the wheel and keys this way,** because it misses routes nobody listed and could swallow keys the owner is typing.
- **`check`, for what changes without any event.** `content.js` calls it four times a second while the part is hidden and the tab is visible. Added for Instagram's stories, where only the color of a drawn ring tells whether one was seen. It looks at one short row, so it does not reopen the case against observing the whole page.
- **A mark, for what a site does not say.** Nothing on Instagram's page tells which reel is the current one, so an `intercept` handler puts `data-boring-websites-keep` on it and the CSS does the rest. React leaves attributes it does not know alone. `content.js` removes the mark when hiding goes off, because the owner may move on before it comes back.

## 3. For endless lists, hide the items and keep the list element

Side boxes are hidden whole. For endless lists the CSS targets the list's children, which leaves the list free to show "Feed hidden by Boring Websites" through `::before`, or `::after` where the first item stays, as on LinkedIn. The notice makes it clear that the page is not broken, without inserting a node the site's framework does not know about.

`display: none` is intentional. Infinite scroll usually loads more when the end of the list becomes visible, so a hidden list should also stop loading. For LinkedIn, [linkedin-feed-filter](https://github.com/rmanak/linkedin-feed-filter) saw this on the live site, and our fixture imitates it.

## 4. Hidden until proven otherwise

Reading storage is asynchronous. Until it answers, content is treated as hidden. With hiding off, a feed may appear a few milliseconds late. The other way round, it would flash on every visit, which is the thing the owner wants gone.

## 5. Each site says exactly which pages it affects

Each part's `on` limits hiding to the distracting pages, because sites reuse the same markup on useful ones.

Route changes come from the Navigation API's `currententrychange` event, which content scripts receive. **Rejected:** patching `history.pushState` (a content script's isolated world cannot) and polling the URL.

A part may apply to every page if its selectors match nothing else. Most of Instagram's do, because opening a post there changes the address while the feed stays underneath, and an address test would bring the suggestions back behind it. YouTube's do, because it changes the address before it swaps the page, and an address test would flash the feed. Instagram's `explore` does not: search results and profiles are too similar, so it goes by the exact address and accepts that its posts may flash while leaving the page. A part that applies everywhere can set `expectedOn`, so that the popup still warns when it is missing from the page it belongs to.

## 6. A switch and a pause, both behind a slow swipe and a wait

The owner asked for on and off. The pauses were added because switching off "just for a minute" tends to become permanent, while a pause ends by itself.

- Evidence: a study of the one sec app found that being offered a way to back out reduced use the most, a delay also helped, and a reflective message did not ([PMC9974409](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)). It covers phone apps, so treat it as a hint.
- **When hiding resumes, a site can ask to go back to the top** (`startOver`). Some sites remove blocks that are far off screen, including the one that marks where the feed should end. **Rejected: reloading the page,** which would lose a half-typed message.
- **No "show feed" button on the page.** Going to the toolbar is a small, deliberate step.
- **Showing takes a swipe, a one minute wait, and then a second swipe or the switch.** On 2026-12-29 the owner asked for as much friction as possible, so that showing is always intended. This replaced one-click buttons for 5 and 15 minutes, and reversed an earlier "no forced delay".
  - The wait is stored, because Chrome closes the popup at the first click elsewhere.
  - The choice stays open for 5 minutes. Without a limit, one swipe in the morning would leave no wait for the rest of the day. The agent chose this limit; the owner did not ask for it.
  - **The handle moves 1 for every 3 the mouse moves** (`DRAG_RATIO`), about 670px in all. The owner asked for a slow handle the same day, to make the swipe longer. They could not reach the end at 100, which took about 22,000px. At 10, one sweep was not enough, so moves to the right added up and moves back were ignored; they wanted one sweep, and a handle that goes back with the mouse.
  - **It goes from right to left,** because the popup opens at the right of the screen. To the right there is only room for a ratio of about 1. When there is too little room on the left as well, the ratio drops until one sweep fits.
  - The swipe counts only when the handle is let go at the end, so letting go early is a way out. **Rejected: a range input,** which jumps to wherever it is clicked and to the end with one key. The swipe therefore has no keyboard equivalent.
  - **The switch appears only after the wait,** because it was a one-click way around all this. The owner asked for that, and for turning hiding on to stay free. During a pause it stays away, or one click would make the pause permanent.
- **No quotes or statistics.** Nobody asked for them, and people drop tools that annoy them.

## 7. No service worker

Nothing needs one. The popup writes to storage, tabs react to it, and each tab times its own pause (rechecking at least once a minute, since timers stop while the computer sleeps). The shortcut uses `_execute_action`, which opens the popup without background code.

The cost is no toolbar badge: a badge could not be kept correct when a pause ends.

## 8. Permissions: `storage`, `activeTab` and `scripting`

`activeTab` lets the popup read the current tab's URL after a click, so it can explain why hiding is not working. `scripting` lets it run `describe-page.js` in that tab (decision 11). Together they reach only the tab where the owner opens the popup, and show no install warning. **Rejected: access to all sites**, which the layout button would need if it shipped as a content script. **Rejected: `declarativeNetRequest`** to block feed requests. Another project does this, but it adds a second thing that breaks when a site changes, and decision 3 should already stop loading.

## 9. Tests drive real Chrome without packages

A small DevTools Protocol client (`test/chrome.mjs`) replaces Puppeteer. A fresh agent can run `npm test` straight away, and the owner's disk is nearly full. Fixtures are served at the sites' real URLs, so the manifest's match patterns are tested too.

## 10. When unsure, show rather than hide useful things

A selector that might catch something useful gets a guard that turns it off, and the popup then reports the part as missing. A visible distraction is a nuisance the owner will notice; a hidden invitation is a loss they will not.

## 11. "Copy page layout" in the popup

Agents cannot see the owner's logged-in pages, and every repair needs their structure. The popup copies a description to the clipboard, and nothing is sent anywhere.

It first worked on supported sites only. The owner asked for it on any page, so that new sites can be added the same way, and the popup now runs it on demand.

- **Only fixed words get out.** A few interface texts ("suggested posts"), section addresses (`/reels/`) and end-of-feed pictures are listed in the file; anything else on the page is left out. Known texts are needed because some sites, such as Instagram, have no names on their elements and mark the end of a feed only with a sentence.
- **Element names are checked against the page's links.** Some sites put user names into ids or test ids. A name that also appears in a link address is dropped.
- **The page address is masked** (`/*/status/*`), because on many sites the first segment is a user name.

## 12. Git, straight to master

The project started without version control at the owner's request. Later the same day the owner asked for git and allowed all agents to commit directly to `master`.
