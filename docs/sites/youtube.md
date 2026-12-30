# YouTube

| Part | Page | What it is |
|---|---|---|
| `shorts-tab` | every page | The "Shorts" entry in the left sidebar, wide and narrow |
| `feed` | every page, but it only matches on Home | Everything on Home: the row of topics under the search bar (All, Music, ...), the videos and the Shorts shelves |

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
    ytd-watch-flexy, ytd-shorts                                           video and Shorts players
```

## Checked on the live site, signed out, 2026-12-29

- Shorts is gone from both sidebars, and the other entries stay.
- Signed out, Home has no feed. As a stand-in, a channel's grid was relabelled `page-subtype="home"`: all 27 videos went, and scrolling loaded none. With the label restored, the same scrolling loaded up to 207.
- The notice is readable in the light and dark themes.

Not checked: the owner's signed-in Home.

## Decisions

- **One part for the whole Home grid.** The owner asked for the row of topics and the videos to go. They share one container, so one rule covers both, along with any advert above them.
- **Videos beside and after a video stay,** as do Shorts in Subscriptions, search and channels. The owner asked about the sidebar and the feed only.
- **`/shorts/<id>` still opens,** because people send links to them.

## Traps

- **The address changes before the page does.** Home stayed on screen for 78 ms to 426 ms after the address had moved on. A rule tied to the address `/` flashes the feed on the way out, so `feed` is on everywhere and `expectedOn` limits only the popup's warning.
- **Color variables get renamed.** `--yt-spec-text-primary` is now empty, which made the notice black on black in the dark theme. Keep a fallback color.
- Signed out, YouTube replaces the grid with "Try searching to get started", so the popup may say it can't find the feed.
