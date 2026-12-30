# Instagram

| Part | Page | What it is |
|---|---|---|
| `reels-tab` | every page | The "Reels" entry in the menu |
| `suggested-posts` | every page, but it only matches on Home | Everything in the feed after "You're all caught up. You've seen all new posts from the past 3 days." |
| `explore` | `/explore/` only | All posts on Explore. The search bar stays. |
| `suggested-accounts` | every page, but it only matches beside the Home feed | The "Suggested for you" box in the right column |
| `seen-stories` | every page, but it only matches on Home | People in the story row whose stories the owner has already seen |
| `reels-arrows` | every page, but it only matches while watching a reel | The up and down arrows on the right |
| `reels-queue` | the same | Every way to get from the opened reel to another: scrolling, keys, scripts |

Everything else stays. To repair the selectors, follow "Repairing a site" in `AGENTS.md`.

## Selectors in use

All are built from the owner's live page, copied on 2026-12-29 (desktop, English). A second copy that day, with hiding on, shows `reels-tab` and `suggested-posts` working there: the Reels entry, the "Suggested Posts" heading, the posts after it and the loader all have a height of 0. A third copy shows the same for `suggested-accounts`.

### reels-tab

| Order | Selector | Why |
|---|---|---|
| 1 | `div[data-visualcompletion="ignore-dynamic"] > div:has(> span > div > a[href="/reels/"])` | The whole menu entry, so no gap is left |
| 2 | `a[href="/reels/"]` | The link itself, if the nesting changes. Also used by every similar project read. |

### suggested-posts

`img[src*="illo-confirm-refresh"]` is the picture above "You're all caught up". It marks the end in any language. [Instagram Purified](https://gist.github.com/viki53/74ab17ce5eb3c30699aae5620ad031e0) and [InstagramBlockerAddOn](https://github.com/epord/InstagramBlockerAddOn) rely on it too.

| Order | Selector | What it hides |
|---|---|---|
| 1 | `main div:has(<picture>) ~ article` | The posts after the end-of-feed block |
| 2 | `main div:has(> article) > div > div > div:has(<picture>) + div` | The "Suggested Posts" heading, which sits inside that block. The exact depth matters: without it, the rule also hides the text "You're all caught up". |
| 3 | `main div:has(<picture>) + div:has(> [role="progressbar"])` | The loader. Before the end-of-feed block appears it must stay, because it loads the followed posts. |

Hiding the loader stops Instagram from loading more, as [instagram-feed-blocker](https://github.com/shbernal/instagram-feed-blocker) also reports. `IGDSInfiniteScrollTrigger.react` waits until the browser says it is on screen. The third copy fits: 7 hidden posts, which came together with the end-of-feed block. The second had 54, probably loaded during a pause.

**Hidden posts must not play.** On 2026-12-29 the owner heard sound at the end of the feed. `display: none` alone caused it, through two details of Instagram's scripts:

- `PolarisViewpointUtils.isElementHidden` reads the style of the video's own box, not of the post around it. `display` is not inherited, so the box does not look hidden.
- `PolarisDOMRectUtils.computeRectVisibility` counts a box without a size as 100% visible if it touches the screen. A hidden box measures as 0 by 0 at the top left corner.

So the video of a hidden post counted as fully on screen, and played when no visible video was nearer to the middle. `visibility: hidden` is inherited, so with it Instagram sees the box as hidden. `intercept` also pauses anything that plays in a suggested post, for players that check in another way: the one for music on photo posts is not in the public scripts.

Checked with those scripts on the live site, signed out: inside a post hidden by the old rule a box was reported as "entered, 100%", and with the new rule not at all.

### explore

| Order | Selector | Why |
|---|---|---|
| 1 | `main > div > div:has(> div + div > [role="progressbar"]):not(:has(input))` | The block with the posts, found by the loader that follows them |
| 2 | `main > div > div:has(> div > div > div > div > [data-interactable]):not(:has(input))` | The same block, found by the nesting of the posts, in case the loader goes |

- **Only at `/explore/`.** Search results (`/explore/search/`, `/explore/search/keyword/`), hashtags and places have addresses below it and must stay. So must profiles, which are grids too. The address therefore decides, not the markup.
- **Search is protected by `:not(:has(input))`.** In Instagram's public scripts (2026-12-29), `PolarisSearchBoxContainer.next.react` passes `PolarisSearchResultsPopover` to `PolarisSearchBox`, which draws it beside the input. Results that open there are inside the search block. The other two ways of showing results are `Panel`, in the side menu, and `Page`, which goes to `/explore/search/`.
- **Hidden posts must not play,** for the reasons under `suggested-posts`. Whether Explore uses the same player was not checked.
- **Known gaps:** a post opened during a pause changes the address to `/p/...`, so the grid behind it stays visible until the post is closed. The grid may also flash while leaving Explore, if Instagram changes the address before the page.

### suggested-accounts

| Selector | Why |
|---|---|
| `main > div > div + div > div > div:has(> div > div > div > a[href^="/explore/people/"])` | `div + div` is the column beside the feed. The "See all" link finds the box in any language, and the fixed depth keeps the rule to that box. |

The same link inside the feed must not match, or it could hide a followed post. A test covers this.

### seen-stories

`[data-pagelet="story_tray"]` is the row. `markStories` puts `data-boring-websites-ring` on each `li` and the CSS hides the grey ones.

The ring is a `canvas`. Its script, `PolarisStoryRing.react`, is public and shows the colors (dark theme, 2026-12-29):

| Ring | Color |
|---|---|
| Seen | one flat grey, `54, 54, 54` |
| New | gradient from yellow `255, 214, 0` to pink `255, 1, 105` to purple |
| New, close friends | green, `28, 209, 79` |

So a ring with any strong color is new, and one with only grey is seen. An entry without a ring stays, and so does everyone if Instagram stops using a canvas.

Each `li` has a fixed place, `transform: translateX(<index × width>px)`, and only those near the visible part are in the page (`PolarisVirtualHSnapScroll.react`). Hiding some would leave holes, so the others are moved with `translate`, which adds to `transform` instead of replacing it.

The owner's third copy confirms the colors: 4 stories with a colored ring whose label ends in "not seen", and 8 with a grey ring whose label ends in "seen". The labels could replace the drawing if it ever changes, but only in English.

### reels-arrows

`main > [role="toolbar"]`. It holds only the two arrows. Narrow windows have none.

### reels-queue

| Order | Selector | Why |
|---|---|---|
| 1 | `main > div:has(+ [role="toolbar"])` | The scrolling list, found by the arrows after it |
| 2 | `main > div:has(> [data-boring-websites-keep])` | The same in a narrow window, once a reel is marked |

The list has `scroll-snap-type: y mandatory`. Instagram plays whichever reel is in view and puts it in the address, so a list that cannot scroll cannot move on. No element says which reel is current. `keepReelInView` marks the one in view when it first plays or when a key is pressed, not earlier, because Instagram may still be scrolling to the reel that was opened. It marks only a list that snaps, since Home has a `main > div > div` too.

| Route | What stops it |
|---|---|
| Wheel, touch | `overflow: hidden` |
| Arrow keys, Page Down, End | The browser scrolls, even with `overflow: hidden`. Only the marked reel keeps its snap point, so it lands where it started. |
| Arrow buttons | Hidden. They call `scrollBy`, which lands where it started too. |
| The variant `enable_scroll_animation`, which some accounts get | It sets `scroll-snap-type: none` on the list and moves `scrollTop` every frame. The CSS keeps snapping on with `!important`. |

A reel repeats when it ends. No autoscroll was found.

## Structure of Explore (owner's page, 2026-12-29)

```
main[role="main"] > div
  div                                    40px, the search bar
    div > div > div.html-div > div > div > input, div[role="button"]
  div.html-div                           24px, empty
  div                                    the block with the posts
    div > div                            the rows
      div                                one row, 372px
        div ×4 > div.html-div[data-interactable]        one post each
    div > div[role="progressbar"]        the loader
```

Signed out, `/explore/` is a different page, and search needs a login.

## Structure of a reel (owner's page, 2026-12-29)

```
main[role="main"]
  div                                    the scrolling list, as high as the window
    div                                  one per reel, 828px each
      div ... div[data-virtualized]      the video
      div.html-div                       like, comment, share
  div[role="toolbar"] > div[role="button"] ×2       the arrows
```

## Reels checked on the live site, signed out, 2026-12-29

Arrow keys, Page Down, End, the wheel, the arrow buttons, `scrollTo` and a copy of the `enable_scroll_animation` code all stay on the opened reel. So do changes of window height, a narrow window, and switching hiding on and off in the middle of the queue.

Signed out, Instagram uses its own copy of the viewer (`PolarisLoggedOutDesktopWWWClipsContainerImpl`) that shares the arrows and the scrolling code with the signed-in one. Not checked: anything signed in, comments, touch.

## Structure of Home (owner's page, 2026-12-29)

```
div.html-div
  div.html-div ... div[data-visualcompletion="ignore-dynamic"]     the menu, outside main
    div > div > span > div > a[href="/"]                           one 56px entry each
    div > span > div > a[href="/reels/"]
    div > div > div > span > div > a[href="/direct/inbox/"]
    ...
  div > div > section
    main[role="main"] > div
      div > div
        div ... div[data-pagelet="story_tray"]
        div.html-div > div.html-div
          div > div                                                the feed, 15,596px
            article                                                a post
            div > div                                              the end-of-feed block
              div                                                  picture, "You're all caught up", "You've seen all ..."
              div.html-div ... h3                                  "Suggested Posts"
            article                                                suggested posts, without end
          div > div[role="progressbar"]                            the loader
      div > div.html-div                                           right column, absent in narrow windows
        div.html-div                                               the owner's account, 44px
        div.html-div > div.html-div > div                          "Suggested for you", 351px
          div.html-div > a[href="/explore/people/"]                its heading and "See all"
          div.html-div                                             five accounts with "Follow"
        div.html-div > div > nav                                   site links, 130px
    footer
```

## Decisions

- **Suggested posts above the end stay.** The owner asked for the feed to end at "You're all caught up" and confirmed this on 2026-12-29.
- **The "Suggested for you" box on the right goes; the rest of that column stays.** It stayed at first because it was not on the owner's list. They asked for it to go later on 2026-12-29.
- **Seen stories go from the row only.** The owner does not want to rewatch them easily (2026-12-29). They still open from a profile or from the ring on a post. The owner's own story follows the same rule.
- **Only the Reels tab goes, not reels.** Only moving on from an opened reel is blocked (asked for by the owner on 2026-12-29). People send reels in messages; they open at `/reels/<id>/` or `/reel/<id>/`. A profile's own tab is `/<user>/reels/`.
- **All parts apply to every page.** A post or story opened from Home changes the address while the feed stays underneath.
- **No notice.** Instagram's own message already explains why the feed ends.

## Traps

- **Posts far off screen are removed,** and the end-of-feed block with them. While hiding is on this should not matter, since nobody can scroll past the block. After a pause it does, so `startOver` sends the page back to the top.
- After leaving Reels, the address can stay at `/reels/<id>/` while Messages is showing (seen by instagram-feed-blocker). Do not hide by that address.
- Class names are hashes, apart from `html-div` and `html-span`, which are everywhere. Almost nothing has a `data-testid`.
- Posts marked "ad" had a height of 0 in the owner's copy, so something else, probably an ad blocker, already hides them.
