# YouTube

| Part | Page | What it is |
|---|---|---|
| `shorts-tab` | every page | The "Shorts" entry in the left sidebar, wide and narrow |
| `feed` | every page, but it only matches on Home | Everything on Home: the row of topics under the search bar (All, Music, ...), the videos and the Shorts shelves |
| `suggestions` | every page, but it only matches while watching a video | The suggested videos in the right column |
| `comments` | every page, but it only matches while watching a video or a Short | All comments, and the button that opens them beside a Short |
| `shorts-arrows` | every page, but it only matches while watching a Short | The up and down arrows on the right |
| `shorts-queue` | the same | Every way to get from the opened Short to another: scrolling, arrow keys, autoscroll |

Everything else stays. To repair the selectors, follow "Repairing a site" in `AGENTS.md`.

## Selectors in use

Built on 2026-12-29 from the owner's copied Home page (desktop, English, signed in) and from the live site, signed out.

### shorts-tab

| Order | Selector | Why |
|---|---|---|
| 1 | `ytd-guide-entry-renderer:has(> a[href="/"]) + ytd-guide-entry-renderer:has(> a:not([href]))` | Wide sidebar: the entry after Home, if it has no link. Shorts is the only such entry there. Works in any language. |
| 2 | `ytd-guide-section-renderer > #items > ytd-guide-entry-renderer:has(> a[title="Shorts"])` | The same by title, if the order changes. Subscribed channels sit deeper, so one named "Shorts" is safe. |
| 3 | `ytd-mini-guide-entry-renderer:has(> a[href^="/shorts"])` | Narrow sidebar, where the entry does have a link: `/shorts/` |

The title alone is not enough: it stays "Shorts" in German, Arabic and Chinese, but is "ショート" in Japanese.

### feed

`ytd-browse[page-subtype="home"] ytd-rich-grid-renderer`. The grid stays and shows the notice; its children go.

`page-subtype` must stay in the selector. Subscriptions (`subscriptions`) and channels (`channels`) use the same elements. If it disappears, `#page-header-portal-home`, the first child of the same `ytd-browse`, also marks Home.

### suggestions

`ytd-watch-flexy #related`. The same column, `#secondary-inner`, also holds panels such as the transcript (`#panels`), the live chat (`#chat-container`) and a playlist (`#playlist`), so do not hide the column. In a narrow window `#related` moves below the video and the rule still applies.

### comments

| Order | Selector | What it hides |
|---|---|---|
| 1 | `ytd-watch-flexy ytd-comments#comments` | Comments below a video. Without `ytd-watch-flexy` it would also hide those below a channel's post. |
| 2 | `ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"]` | The panel beside a Short. The video page has one too. |
| 3 | `ytd-shorts #anchored-panel:has(> ...[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"])` | The empty frame that is left if the panel is open when a pause ends. Other panels, such as the description, use the same frame. |
| 4 | `ytd-watch-metadata #comment-teaser` | A preview of one comment. Present but hidden when checked. |
| 5 | `reel-action-bar-view-model > button-view-model:has(button[aria-label*="comment" i])` | The button beside a Short ("View 509 comments"). English only. In other languages it stays and opens nothing. |

### shorts-arrows

`ytd-shorts > .navigation-container`. It holds only the two arrows.

### shorts-queue

`ytd-shorts #shorts-container:has(.reel-video-in-sequence-new ytd-player)`. The container is a scrolling list with about 10 to 25 Shorts and `scroll-snap-type: y mandatory`. One player moves from Short to Short, so the Short that holds `ytd-player` is the current one.

| Route | What stops it |
|---|---|
| Wheel, touch | `overflow: hidden` on the container |
| Arrow keys, arrow buttons, autoscroll in a visible tab | They scroll by script, which `overflow: hidden` allows. Only the current Short keeps its snap point, so the scroll lands where it started. |
| Autoscroll in a background tab | It loads the next Short without scrolling, once the player reports the end. `intercept.timeupdate` keeps `video.loop` on, so the end never comes and the Short repeats, as it does without autoscroll. |
| A change of window height, such as full screen | YouTube computes the wrong Short from the scroll position. It does this without the extension too. `intercept.scroll` keeps the event from it. |

## Structure (2026-12-29)

```
ytd-app > div
  div#frosted-glass.with-chipbar                          blurred strip, 112px: search bar + row of topics
  div#masthead-container > ytd-masthead                   search bar
  tp-yt-app-drawer#guide ... ytd-guide-section-renderer > div#items       wide sidebar
    ytd-guide-entry-renderer > a[title="Home"][href="/"]
    ytd-guide-entry-renderer > a[title="Shorts"]                          no href
    ytd-guide-collapsible-section-entry-renderer ×3                       You, Subscriptions, Explore
  ytd-mini-guide-renderer > div#items > ytd-mini-guide-entry-renderer     narrow sidebar
  ytd-page-manager#page-manager
    ytd-browse[page-subtype="home"][role="main"]
      yt-page-header-portal#page-header-portal-home
      ytd-two-column-browse-results-renderer > div#primary > ytd-rich-grid-renderer
        div#header > ytd-feed-filter-chip-bar-renderer                    the row of topics
        div#masthead-ad
        div#contents
          ytd-rich-item-renderer                                          a video
          ytd-rich-section-renderer                                       a Shorts shelf
          ytd-continuation-item-renderer                                  loads more when visible
    ytd-browse[page-subtype="subscriptions"]                              visited pages stay, hidden
    ytd-watch-flexy                                                       video page
    ytd-shorts[role="main"]                                               watching a Short
      div#shorts-container > div#shorts-inner-container                   the scrolling list
        div.reel-video-in-sequence-new                                    one per Short, earlier ones first
          ... ytd-reel-video-renderer ... ytd-player#player               only in the current one
      div#shorts-panel-container > div#anchored-panel                     comments, description
      div.navigation-container                                            the arrows
```

## Checked on the live site, signed out, 2026-12-29

- Shorts is gone from both sidebars, and the other entries stay.
- Signed out, Home has no feed. As a stand-in, a channel's grid was relabelled `page-subtype="home"`: all 27 videos went, and scrolling loaded none. With the label restored, the same scrolling loaded up to 207.
- The notice is readable in the light and dark themes.
- Watching a Short opened from a channel: arrow keys, wheel and changes of window height stay on it, with and without earlier Shorts in the queue. Going back and opening another Short works.
- Autoscroll: the setting is not offered signed out, so it was forced on with `ytcfg.data_.EXPERIMENT_FLAGS.kevlar_shorts_auto_advance_client_only = true`. With hiding off, Shorts moved on; with hiding on, they repeated, in visible and background tabs.
- Watching a video: no suggestions and no comments, and none load (0 comments after scrolling, 20 with hiding off). The player stays 880x660.
- Watching a Short: the comments button is gone, and Like, Save, Share and Remix stay. Comments left open during a pause go with their frame when hiding resumes.
- Switching hiding on or off mid-queue keeps the current Short, and YouTube's own controls work again afterwards.

Not checked: anything signed in, including the owner's Home and their autoscroll setting; touch.

## Decisions

- **One part for the whole Home grid.** The owner asked for the row of topics and the videos to go. They share one container, so one rule covers both, along with any advert above them.
- **Videos beside a video and all comments go** (asked for by the owner on 2026-12-29). Videos beside a video had stayed before, because they were not on the first list.
- **Suggestions inside the player stay:** those at the end of a video, below it in full screen, and autoplay. So do Shorts in Subscriptions, search and channels. The owner has not asked about them.
- **The right column stays empty** instead of widening the player, because YouTube computes the player's size itself.
- **`/shorts/<id>` still opens,** because people send links to them. Only moving on from it is blocked (asked for by the owner on 2026-12-29).
- **The Short repeats instead of stopping.** That is YouTube's own behavior without autoscroll.

## Traps

- **The address changes before the page does.** Home stayed on screen for 78 ms to 426 ms after the address had moved on. A rule tied to the address `/` flashes the feed on the way out, so `feed` is on everywhere and `expectedOn` limits only the popup's warning.
- **Color variables get renamed.** `--yt-spec-text-primary` is now empty, which made the notice black on black in the dark theme. Keep a fallback color.
- **Do not hide the other Shorts with `display: none`.** It blocks every scroll, but YouTube then computes positions from a collapsed list: it jumped to another Short when hiding came on mid-queue, and its arrows stayed broken after hiding went off. `visibility: hidden` keeps the space.
- **Seeking to the last second of a Short reports the end at once,** even with `loop` on. When testing autoscroll, start about 3 seconds before the end.
- After hiding is switched off, the current Short keeps repeating. Autoscroll returns with the next one.
- Signed out, YouTube replaces the grid with "Try searching to get started", so the popup may say it can't find the feed.
