# LinkedIn

| Part | Page | What it is |
|---|---|---|
| `feed` | `/feed/` | The home feed, except "Start a post" |
| `games` | `/feed/` | "LinkedIn Puzzle Games" box on the right |
| `follow` | `/feed/` | "Add to your feed" box on the right |
| `suggestions` | `/mynetwork/grow/` | The "Suggestions for you" people list that never ends |

Everything else stays. To repair the selectors, follow "Repairing a site" in `AGENTS.md`.

## Selectors in use

LinkedIn changes its markup without notice. Check the dates before trusting this. On 2026-12-29 the owner confirmed on the live site that `feed`, `games` and `follow` work. `suggestions` was rewritten that day and is not confirmed yet. The layout they copied that day shows that the first two selectors of `feed`, `games` and `follow` each match one element on their page, and the third none.

### feed

| Order | Selector | Evidence |
|---|---|---|
| 1 | `[data-testid="mainFeed"]` | Inspected live on 2026-12-16 by [linkedin-filter](https://github.com/alighazal/linkedin-filter) and [linkedin-feed-filter](https://github.com/rmanak/linkedin-feed-filter); also used by [linkedin-feed-blocker](https://github.com/andrewpollack/linkedin-feed-blocker) and [linkedin-feed-hider](https://github.com/jenstools/linkedin-feed-hider) |
| 2 | `main section[aria-label="Primary content"] > [role="list"]` | Same element by structure, inspected live on 2026-12-16. The label is English only. |
| 3 | `main .scaffold-finite-scroll` | Layout before late 2025. Unknown whether anyone still gets it; harmless if not. |

The rule hides every item of the list except a first one that holds its list item directly: `> :not(:first-child:has(> [role="listitem"]))`. That one is "Start a post".

- **It is the first item.** linkedin-filter found `div[role=button][aria-label="Start a post"]` inside the first list item on 2026-12-16. linkedin-feed-hider keeps the first child for the same reason, and linkedin-feed-filter lists the first four as "Start a post", an empty spacer, the sort bar and "New posts".
- **Its shape differs from a post's.** On the owner's page (2026-12-29) the first item holds a `div[role=listitem]` directly. Every post holds its own at the fourth level, inside a `div[componentkey]`. If a post ever comes first, it is hidden.
- **If it disappears,** LinkedIn moved it or wrapped it. "Copy page layout" locates the text "Start a post" since 1.17.0, on English pages.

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
| 1 | `[data-sdui-screen$="mynetwork.Grow"] [data-testid="lazy-column"] > :last-child > section:has(> div > [role="list"])`, unless it is the invitations | The owner's live page, copied on 2026-12-29. Not yet confirmed to work there. |

- **Why the last block:** the page is one column of blocks, and the endless list is the last. The blocks between the invitations and the list have no recorded name, and some may have the same shape as the list, so position is the only known difference.
- **Invitations are protected twice:** by `componentkey="pending-invitations-preview"` and by a link to the invitation manager. Either one alone switches the rule off, and the popup then says it "can't find the endless suggestions".
- **Loading:** in the copied layout nothing follows the list except an empty footer, so the element that triggers loading should be inside the hidden section. This is an inference: the layout does not show what triggers loading. If the owner reports a slow or busy My Network page, check this first.
- **The first rule (until 1.3.0) failed.** It took the whole `mynetwork.Grow` container for the list. The container also holds the invitations, so the guard always switched the rule off.

## Structure of Home (2026-11-23 to 2026-12-16, feed list 2026-12-29)

```
main#workspace                                   the scrolling element
  aside[aria-label="Sidebar"]                    profile card, stays visible
  section[aria-label="Primary content"]
    div[role=list][data-testid=mainFeed][data-component-type=LazyColumn]
      div[data-lazy-mount-id]                    one per item, inline display: contents
        div[role=listitem]                       first item: "Start a post"
      div[data-lazy-mount-id] ×3                 spacer, sort bar, "New posts"; insides not recorded
      div[data-lazy-mount-id]                    a post
        div[data-display-contents] > div > div[componentkey] > div[role=listitem][componentkey]
      div                                        empty; more posts load when it is visible
  aside[aria-label="Aside"]
    div > div                                    top group
      div                                        games, holds #feedRightNavGamesComponentRef
      div (inline display: contents)             "Add to your feed", links to /mynetwork/discover-hub/
    div > div (sticky)                           ad and site footer
```

Where LinkedIn News sits in the right column was not recorded, so its place in the fixture is a guess.

## Structure of My Network (owner's page, 2026-12-29)

```
section[aria-label="Primary content"] > div
  div[data-sdui-screen$="mynetwork.Grow"] > div[data-display-contents]
    div[data-testid="lazy-column"][data-component-type="LazyColumn"]          6 blocks, 9968px in total
      div[data-display-contents]
        section[componentkey="pending-invitations-preview"]                   387px
          div > div#MyNetwork_InvitationsPreview > div
            div > a[componentkey="pending-invitations-headline-ref-key"]
            div[role=list][data-testid="lazy-column"]                         a second lazy-column
      section                                                                 124px, content unknown
      div[data-display-contents]                                              three of these; one holds a carousel
      div[data-display-contents]                                              the last block
        section[componentkey] > div
          div[role=list]                                                      108 children, 7857px
            div[data-display-contents] > div[role=listitem]                   one person each
footer                                                                        0px
```

`display: contents` wrappers report a height of 0px. This copy was made with 1.3.0, which listed identical paths once and left out all headings. So it does not show whether other blocks are shaped like the endless list, or where the heading "Suggestions for you" sits; the fixture puts it inside the last section. A copy made with 1.4.0 or later would show both.

## Decisions

- **Only `/feed/`.** The older layout's `.scaffold-finite-scroll` is also used by lists on other pages. Single posts at `/feed/update/...` stay readable because people reach them from messages and notifications.
- **Notification links go to the post.** Some open `/feed/?highlightedUpdateUrn=...`, the full feed with one post on top. With the feed hidden that is a dead end, so the extension opens `/feed/update/<urn>/`. The URN must match a strict pattern before it goes into a URL.
- **"Start a post" stays, since 1.17.0.** It sits inside the feed list, so it was hidden at first, and posting took a pause. The owner asked for it back on 2026-12-29. The rule uses its position and shape, not its English label. If either changes, the box is hidden again but no post shows up.
- **LinkedIn News stays.** The owner listed what should go, and News was not on the list.
- **Only the endless list goes from My Network.** The short modules above it ("People you may know from ...", a puzzle card) were not on the list either.
- **The other My Network tabs are untouched,** including the invitation manager.

## Traps

Reported by similar projects.

- Class names are build-time hashes such as `cvajv0`. The old `.scaffold-layout__main` and `.feed-shared-update-v2` are gone.
- `componentkey*="MAIN_FEED"` matches individual post cards too, not only the list ([linkedin-filter #11](https://github.com/SimonDiff/linkedin-filter/pull/11)).
- Post wrappers carry an inline `display: contents`, so overriding it needs `!important`. The fixture reproduces this.
- The scrolling element is `main#workspace`, not the window, so `window.scrollY` tells you nothing.
- Logged out, `/feed/` redirects to a login page.
