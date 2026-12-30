# LinkedIn

Hidden: the home feed at `/feed/`. Everything else stays. To repair the selectors, follow "Repairing a site" in `AGENTS.md`.

## Selectors in use

LinkedIn changes its markup without notice. Check the dates before trusting this.

| Order | Selector | Evidence |
|---|---|---|
| 1 | `[data-testid="mainFeed"]` | Inspected live on 2026-12-16 by [linkedin-filter](https://github.com/alighazal/linkedin-filter) and [linkedin-feed-filter](https://github.com/rmanak/linkedin-feed-filter); also used by [linkedin-feed-blocker](https://github.com/andrewpollack/linkedin-feed-blocker) and [linkedin-feed-hider](https://github.com/jenstools/linkedin-feed-hider) |
| 2 | `main section[aria-label="Primary content"] > [role="list"]` | Same element by structure, inspected live on 2026-12-16. The label is English only. |
| 3 | `main .scaffold-finite-scroll` | Layout before late 2025. Unknown whether anyone still gets it; harmless if not. |

This project has not confirmed them on a logged-in page itself (as of 2026-12-29).

## Structure (2026-12-16)

```
main#workspace                                   the scrolling element
  aside[aria-label="Sidebar"]                    profile card, stays visible
  section[aria-label="Primary content"]
    div[role=list][data-testid=mainFeed][data-component-type=LazyColumn]
      div[data-lazy-mount-id]                    one per item, inline display: contents
        ... div[role=listitem]                   "Start a post", sort bar, or a post
      div                                        empty; more posts load when it is visible
  aside[aria-label="Aside"]                      LinkedIn News, stays visible
```

The exact nesting around the two asides was not recorded.

## Decisions

- **Only `/feed/`.** The older layout's `.scaffold-finite-scroll` is also used by lists on other pages. Single posts at `/feed/update/...` stay readable because people reach them from messages and notifications.
- **Notification links go to the post.** Some open `/feed/?highlightedUpdateUrn=...`, the full feed with one post on top. With the feed hidden that is a dead end, so the extension opens `/feed/update/<urn>/`. The URN must match a strict pattern before it goes into a URL.
- **"Start a post" is hidden with the feed.** It sits inside the feed list. Keeping it would depend on its position (first child) or its English label, and both can change. A 5 minute pause covers posting. Revisit if the owner posts often.
- **LinkedIn News stays.** The owner asked for the feed to go, and the news box does not scroll endlessly. If they ask, the hook is `main aside[aria-label="Aside"]`.

## Traps

Reported by similar projects.

- Class names are build-time hashes such as `cvajv0`. The old `.scaffold-layout__main` and `.feed-shared-update-v2` are gone.
- `componentkey*="MAIN_FEED"` matches individual post cards too, not only the list ([linkedin-filter #11](https://github.com/SimonDiff/linkedin-filter/pull/11)).
- Post wrappers carry an inline `display: contents`, so overriding it needs `!important`. The fixture reproduces this.
- The scrolling element is `main#workspace`, not the window, so `window.scrollY` tells you nothing.
- Logged out, `/feed/` redirects to a login page.
