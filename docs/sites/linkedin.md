# LinkedIn

| Part | Page | What it is |
|---|---|---|
| `feed` | `/feed/` | The home feed |
| `games` | `/feed/` | "LinkedIn Puzzle Games" box on the right |
| `follow` | `/feed/` | "Add to your feed" box on the right |
| `suggestions` | `/mynetwork/grow/` | The "Suggestions for you" people list that never ends |

Everything else stays. To repair the selectors, follow "Repairing a site" in `AGENTS.md`.

## Selectors in use

LinkedIn changes its markup without notice. Check the dates before trusting this. On 2026-12-29 the owner confirmed on the live site that `feed`, `games` and `follow` work, and that `suggestions` does not. Which selector of each list matched is not known.

### feed

| Order | Selector | Evidence |
|---|---|---|
| 1 | `[data-testid="mainFeed"]` | Inspected live on 2026-12-16 by [linkedin-filter](https://github.com/alighazal/linkedin-filter) and [linkedin-feed-filter](https://github.com/rmanak/linkedin-feed-filter); also used by [linkedin-feed-blocker](https://github.com/andrewpollack/linkedin-feed-blocker) and [linkedin-feed-hider](https://github.com/jenstools/linkedin-feed-hider) |
| 2 | `main section[aria-label="Primary content"] > [role="list"]` | Same element by structure, inspected live on 2026-12-16. The label is English only. |
| 3 | `main .scaffold-finite-scroll` | Layout before late 2025. Unknown whether anyone still gets it; harmless if not. |

### games

| Order | Selector | Evidence |
|---|---|---|
| 1 | `aside > div > div > div:has(#feedRightNavGamesComponentRef)` | Seen live on 2026-11-23 by [tweaks-for-linkedin](https://github.com/VatslauX/tweaks-for-linkedin). [linkedin-focus](https://github.com/jjarndt/linkedin-focus) uses the same name as a `componentkey`, updated 2026-12-29. |
| 2 | `section ~ aside div:has(> div > div > a[href*="/games/"])` | Same nesting in [shbernal/linkedin-feed-blocker](https://github.com/shbernal/linkedin-feed-blocker), updated 2026-12-13 |
| 3 | `#games-entrypoints-module` | Older layout, from [stop-linkedin-slop](https://github.com/mainarthur/stop-linkedin-slop). It sits inside the News module there, and News must stay. |

### follow

| Order | Selector | Evidence |
|---|---|---|
| 1 | `section ~ aside > div > div > div:has(a[href*="/mynetwork/discover-hub"])` | Seen live on 2026-11-23 by tweaks-for-linkedin |
| 2 | `section ~ aside div:has(> div > a[href*="/mynetwork/discover-hub"])` | Same nesting in shbernal/linkedin-feed-blocker |
| 3 | `.feed-follows-module` | Older layout, from stop-linkedin-slop |

`section ~ aside` means the right column, because the left one comes before the feed. It needs no language-dependent label.

### suggestions

| Order | Selector | Evidence |
|---|---|---|
| 1 | `[data-sdui-screen$="mynetwork.Grow"]`, unless it contains invitations | Seen live on 2026-11-23 by tweaks-for-linkedin, on an account with no pending invitations |

**This rule fails on the live site** (owner, 2026-12-29): the list still shows. The likely cause, not yet confirmed, is that the container also holds the invitations, so the guard described here backs off. Get a copied page layout before changing it. Do not guess: hiding the people while the element that triggers loading stays visible could make LinkedIn load more without end from the owner's account.

Nobody recorded the invitations and this container on the same page, so the selector gives up if it finds either `componentkey="pending-invitations-preview"` (live-tested by shbernal/linkedin-feed-blocker) or a link to the invitation manager inside. The popup then says it "can't find the endless suggestions". If that happens, `namedElements` in the copied page layout shows how the two are nested.

## Structure of Home (2026-11-23 to 2026-12-16)

```
main#workspace                                   the scrolling element
  aside[aria-label="Sidebar"]                    profile card, stays visible
  section[aria-label="Primary content"]
    div[role=list][data-testid=mainFeed][data-component-type=LazyColumn]
      div[data-lazy-mount-id]                    one per item, inline display: contents
        ... div[role=listitem]                   "Start a post", sort bar, or a post
      div                                        empty; more posts load when it is visible
  aside[aria-label="Aside"]
    div > div                                    top group
      div                                        games, holds #feedRightNavGamesComponentRef
      div (inline display: contents)             "Add to your feed", links to /mynetwork/discover-hub/
    div > div (sticky)                           ad and site footer
```

Where LinkedIn News sits in the right column was not recorded, so its place in the fixture is a guess.

## Structure of My Network (2026-11-23)

```
section                                          the main column
  section[componentkey="pending-invitations-preview"]
  section[componentkey^="auto-component-"]       "People you may know from ...", a puzzle, Premium
  div[data-sdui-screen$="mynetwork.Grow"]
    div[role=list] > div[data-display-contents] > div[role=listitem]     one person each
```

## Decisions

- **Only `/feed/`.** The older layout's `.scaffold-finite-scroll` is also used by lists on other pages. Single posts at `/feed/update/...` stay readable because people reach them from messages and notifications.
- **Notification links go to the post.** Some open `/feed/?highlightedUpdateUrn=...`, the full feed with one post on top. With the feed hidden that is a dead end, so the extension opens `/feed/update/<urn>/`. The URN must match a strict pattern before it goes into a URL.
- **"Start a post" is hidden with the feed.** It sits inside the feed list. Keeping it would depend on its position (first child) or its English label, and both can change. A 5 minute pause covers posting. Revisit if the owner posts often.
- **LinkedIn News stays.** The owner listed what should go, and News was not on the list.
- **Only the endless list goes from My Network.** The short modules above it ("People you may know from ...", a puzzle card) were not on the list either. Their hook is `section[componentkey="pending-invitations-preview"] ~ section`.
- **The other My Network tabs are untouched,** including the invitation manager.

## Traps

Reported by similar projects.

- Class names are build-time hashes such as `cvajv0`. The old `.scaffold-layout__main` and `.feed-shared-update-v2` are gone.
- `componentkey*="MAIN_FEED"` matches individual post cards too, not only the list ([linkedin-filter #11](https://github.com/SimonDiff/linkedin-filter/pull/11)).
- Post wrappers carry an inline `display: contents`, so overriding it needs `!important`. The fixture reproduces this.
- The scrolling element is `main#workspace`, not the window, so `window.scrollY` tells you nothing.
- Logged out, `/feed/` redirects to a login page.
