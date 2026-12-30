# Instagram (planned, not supported yet)

The owner asked on 2026-12-29 for two things to go:

| Planned part | What it is |
|---|---|
| Reels tab | The "Reels" link in the sidebar |
| Suggested posts | Everything in the home feed after "You're all caught up. You've seen all new posts from the past 3 days." The feed should end there. |

Waiting for the owner's copied page layout. Below is what similar projects recorded, read on 2026-12-29. None of it has been checked on the owner's page.

## Leads

- **End of the feed:** the "all caught up" block holds a picture whose address contains `illo-confirm-refresh`. [Instagram Purified](https://gist.github.com/viki53/74ab17ce5eb3c30699aae5620ad031e0) hides `main article + div:has(img[src$="...illo-confirm-refresh-light.png"])` and every `article` after it. [InstagramBlockerAddOn](https://github.com/epord/InstagramBlockerAddOn), last changed 2025-12-23, looks for the same picture. That needs no text, so it would work in any language. There may be a dark version of the picture.
- **Loading:** Instagram Purified also hides `main div[data-visualcompletion="loading-state"][role="progressbar"]`. If the loader stays visible while the posts are hidden, the page may load without end.
- **Reels link:** `a[href="/reels/"]`, used by every project read. The sidebar is outside `main`. A profile's own Reels tab is `/<user>/reels/` and does not match.
- **Structure:** [instagram-feed-blocker](https://github.com/shbernal/instagram-feed-blocker) copied live desktop markup in September 2026: posts are sibling `article` elements in one plain `div`, seven `div` levels below `main[role="main"]`. It did not record the end of the feed.

## Traps

- Reels sent in messages open at `/reels/<id>/` or `/reel/<id>/`. Do not block those with the tab.
- After leaving Reels, the address can stay at `/reels/<id>/` while Messages is showing (seen by instagram-feed-blocker). Do not hide by that address alone.
- Class names are hashes, and almost nothing has a `data-testid`.
