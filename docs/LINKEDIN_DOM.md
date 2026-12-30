# LinkedIn's feed markup

LinkedIn changes this without notice. Check the dates before trusting it.

## Selectors in use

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

## Repairing the selectors

1. Rule out the simple causes: hiding is switched on, no pause is running, and the tab was reloaded after the extension was.
2. Get the current structure. On `https://www.linkedin.com/feed/`, with the feed visible, run `tools/probe-feed-dom.js` in the DevTools console. If you have no access to a logged-in browser, ask the owner to paste it and send back the output. It contains no post text or names.
3. Find the list in `likelyFeedLists`: usually the most children and by far the tallest. Prefer `data-testid`, then `role` with landmarks. Never use hashed classes.
4. Update `extension/logic.js`, both lists in `extension/feed.css`, and `tools/probe-feed-dom.js`.
5. Update `test/fixtures/modern.html` to the new structure first and watch the tests fail, then run `npm test` with the fix.
6. Record the date and evidence in the table above, and drop selectors that are clearly dead.
