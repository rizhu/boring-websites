# Design decisions

All made on 2026-12-29 unless dated otherwise. When you reverse one, edit it and say why.

## 1. CSS hides the feed; JavaScript only sets one attribute

`content.js` writes `data-lns="hide"` on `<html>`, and `feed.css` does the rest. CSS keeps working while React re-renders the list, needs no scan of the page, and is undone by removing the attribute.

- **An attribute, not a class,** because React rewrites `className` when it re-renders.
- **Rejected: removing feed nodes.** React throws or restores them.
- **Rejected: a MutationObserver over the whole page.** Several similar extensions do this. It runs constantly and invites feedback loops. The only observer here watches that single attribute on `<html>`.

## 2. Hide the posts, keep the list element

The rule targets the list's children, which leaves the list free to show "Feed hidden by LinkedIn No Scroll" through `::before`. The notice makes it clear that the page is not broken, without inserting a node into React's tree.

`display: none` is intentional. [linkedin-feed-filter](https://github.com/rmanak/linkedin-feed-filter) found on the live site that LinkedIn loads more posts when the end of the list becomes visible, so a hidden list should also stop loading. Our fixture imitates this. Extensions that filter individual posts must avoid `display: none` for exactly that reason.

## 3. Hidden until proven otherwise

Reading storage is asynchronous. Until it answers, the feed is treated as hidden. With hiding off, the feed may appear a few milliseconds late. The other way round, it would flash on every visit, which is the thing the owner wants gone.

## 4. Only `/feed/`

The attribute is set only on the home feed, because the older layout's `.scaffold-finite-scroll` is also used by lists on other pages. Single posts at `/feed/update/...` stay readable because people reach them from messages and notifications.

Route changes come from the Navigation API's `currententrychange` event, which content scripts receive. **Rejected:** patching `history.pushState` (a content script's isolated world cannot) and polling the URL.

## 5. Notification links go to the post

Some notifications open `/feed/?highlightedUpdateUrn=...`, the full feed with one post on top. With the feed hidden that is a dead end, so the extension opens `/feed/update/<urn>/`. The URN must match a strict pattern before it goes into a URL.

## 6. A switch plus timed pauses

The owner asked for on and off. The pauses were added because switching off "just for a minute" tends to become permanent, while a pause ends by itself.

- Evidence: a study of the one sec app found that being offered a way to back out reduced use the most, a delay also helped, and a reflective message did not ([PMC9974409](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)). It covers phone apps, so treat it as a hint.
- **No "show feed" button on the page.** Going to the toolbar is a small, deliberate step.
- **No forced delay, quotes or statistics.** Nobody asked for them, and people drop tools that annoy them.

## 7. No service worker

Nothing needs one. The popup writes to storage, tabs react to it, and each tab times its own pause (rechecking at least once a minute, since timers stop while the computer sleeps). The shortcut uses `_execute_action`, which opens the popup without background code.

The cost is no toolbar badge: a badge could not be kept correct when a pause ends.

## 8. Permissions: `storage` and `activeTab`

`activeTab` lets the popup read the current tab's URL after a click, so it can explain why hiding is not working. It shows no install warning. **Rejected: `declarativeNetRequest`** to block feed requests. Another project does this, but it adds a second thing that breaks when LinkedIn changes, and decision 2 should already stop loading.

## 9. "Start a post" is hidden with the feed

It sits inside the feed list. Keeping it would depend on its position (first child) or its English label, and both can change. A 5 minute pause covers posting. Revisit if the owner posts often.

## 10. The LinkedIn News column stays

The owner asked for the feed to go, and the news box does not scroll endlessly. If they ask, the hook is `main aside[aria-label="Aside"]`.

## 11. Tests drive real Chrome without packages

A small DevTools Protocol client (`test/chrome.mjs`) replaces Puppeteer. A fresh agent can run `npm test` straight away, and the owner's disk is nearly full. Fixtures are served at real linkedin.com URLs, so the manifest's match patterns are tested too.
