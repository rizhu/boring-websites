# Instagram

| Part | Page | What it is |
|---|---|---|
| `reels-tab` | every page | The "Reels" entry in the menu |
| `suggested-posts` | every page, but it only matches on Home | Everything in the feed after "You're all caught up. You've seen all new posts from the past 3 days." |
| `suggested-accounts` | every page, but it only matches beside the Home feed | The "Suggested for you" box in the right column |
| `seen-stories` | every page, but it only matches on Home | People in the story row whose stories the owner has already seen |
| `reels-arrows` | every page, but it only matches while watching a reel | The up and down arrows on the right |
| `reels-queue` | the same | Every way to get from the opened reel to another: scrolling, keys, scripts |

Everything else stays. To repair the selectors, follow "Repairing a site" in `AGENTS.md`.

## Selectors in use

All are built from the owner's live page, copied on 2026-12-29 (desktop, English). A second copy that day, with hiding on, shows `reels-tab` and `suggested-posts` working there: the Reels entry, the "Suggested Posts" heading, the posts after it and the loader all have a height of 0. `suggested-accounts` is built from that second copy and not yet confirmed.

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

[instagram-feed-blocker](https://github.com/shbernal/instagram-feed-blocker) reports that hiding the loader stops Instagram from loading more. We have not seen that ourselves. If the owner reports a slow or busy Home page, check this first. The second copy had 54 hidden posts after the end-of-feed block. They may have loaded during a pause or before the tab was reloaded, or hiding the loader may not stop loading; the copy cannot tell which.

### suggested-accounts

| Selector | Why |
|---|---|
| `main > div > div + div > div > div:has(> div > div > div > a[href^="/explore/people/"])` | `div + div` is the column beside the feed. The "See all" link finds the box in any language, and the fixed depth keeps the rule to that box. |

The same link inside the feed must not match, or it could hide a followed post. A test covers this.

### seen-stories

`[data-pagelet="story_tray"]` is the row. `markStories` puts `data-be-productive-ring` on each `li` and the CSS hides the grey ones.

The ring is a `canvas`. Its script, `PolarisStoryRing.react`, is public and shows the colors (dark theme, 2026-12-29):

| Ring | Color |
|---|---|
| Seen | one flat grey, `54, 54, 54` |
| New | gradient from yellow `255, 214, 0` to pink `255, 1, 105` to purple |
| New, close friends | green, `28, 209, 79` |

So a ring with any strong color is new, and one with only grey is seen. An entry without a ring stays, and so does everyone if Instagram stops using a canvas.

Each `li` has a fixed place, `transform: translateX(<index × width>px)`, and only those near the visible part are in the page (`PolarisVirtualHSnapScroll.react`). Hiding some would leave holes, so the others are moved with `translate`, which adds to `transform` instead of replacing it.

The label may also say it ("Story by ..., not seen"), but no source confirms that. "Copy page layout" now reports the color of small drawings and labels that end in "seen". If the part fails, ask for a new copy first.

### reels-arrows

`main > [role="toolbar"]`. It holds only the two arrows. Narrow windows have none.

### reels-queue

| Order | Selector | Why |
|---|---|---|
| 1 | `main > div:has(+ [role="toolbar"])` | The scrolling list, found by the arrows after it |
| 2 | `main > div:has(> [data-be-productive-keep])` | The same in a narrow window, once a reel is marked |

The list has `scroll-snap-type: y mandatory`. Instagram plays whichever reel is in view and puts it in the address, so a list that cannot scroll cannot move on. No element says which reel is current. `keepReelInView` marks the one in view when it first plays or when a key is pressed, not earlier, because Instagram may still be scrolling to the reel that was opened. It marks only a list that snaps, since Home has a `main > div > div` too.

| Route | What stops it |
|---|---|
| Wheel, touch | `overflow: hidden` |
| Arrow keys, Page Down, End | The browser scrolls, even with `overflow: hidden`. Only the marked reel keeps its snap point, so it lands where it started. |
| Arrow buttons | Hidden. They call `scrollBy`, which lands where it started too. |
| The variant `enable_scroll_animation`, which some accounts get | It sets `scroll-snap-type: none` on the list and moves `scrollTop` every frame. The CSS keeps snapping on with `!important`. |

A reel repeats when it ends. No autoscroll was found.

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
