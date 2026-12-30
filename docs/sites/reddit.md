# Reddit (old layout)

| Part | Page | What it is |
|---|---|---|
| `feed` | Home, r/all and r/popular, in every order (hot, new, top, ...) | The posts and the "next" link |
| `top-bar` | every page | The row of subreddits at the very top, with home, popular and all, and its "edit" link |
| `all-link` | every page, but the panel is only on some | "all" in the panel on the left |

Everything else stays. To repair the selectors, follow "Repairing a site" in `AGENTS.md`.

Only the old layout is covered; the owner uses nothing else. An account can have it on `www.reddit.com` as well as `old.reddit.com`, so both hosts are listed. If the new layout loads on `www`, nothing is hidden there and the popup says it can't find the feed.

## Selectors in use

Built on 2026-12-29 from two sources: the owner's copied Home (`www.reddit.com`, signed in), and [Reddit's published server code](https://github.com/reddit-archive/reddit/tree/master/r2/r2) from 2017, whose templates match that copy. Not yet confirmed on the live site.

| Part | Selector | Source |
|---|---|---|
| `feed` | `#siteTable` | copy; `listing.html` |
| `top-bar` | `#sr-header-area .sr-list`, `#sr-more-link` | copy; `subreddittopbar.html` |
| `all-link` | `.listing-chooser li:has(> a[href$="/r/all/"])` | copy; `listingchooser.html`. `$=` because the copy does not show whether the address is absolute. |

`#siteTable` is on subreddits, posts, custom feeds and saved posts too, so the address must decide. That is safe here: every page is a full page load.

Addresses that count as r/all, from `set_subreddit` in `reddit_base.py`: `/r/all`, `/r/all-pics` (all but r/pics) and any list with "all" in it, such as `/r/pics+all`. Popular is newer than that code and is treated the same way.

## Structure (2026-12-29)

```
div#header[role="banner"]
  div#sr-header-area > div.width-clip
    button#redesign-beta-optin-btn
    div.dropdown.srdrop                       "my subreddits"
    div.drop-choices.srdrop                   its menu, closed
    div.sr-list
      ul.sr-bar                               home, popular, all, ...
      ul.sr-bar                               the owner's subreddits
      ul#sr-bar.sr-bar                        about 47 suggestions; only with fewer than 10 subscriptions
    a#sr-more-link                            "edit"
  div#header-bottom-left                      logo, tabs: best, hot, new, ...
  div#header-bottom-right                     messages, notifications, chat, log out
div.side                                      search and boxes on the right (not in the copy by name)
div.listing-chooser                           panel on the left
  div.contents
    ul.global                                 home
    ul.multis                                 custom feeds
    ul.other                                  all, ...
div.content[role="main"]
  div#siteTable
    div.thing.link ...                        posts and adverts (from the templates)
    div.nav-buttons                           "view more: next" (from the templates)
    div#noresults                             instead of posts: a welcome with a button to r/popular
div.footer-parent
```

The owner's Home was empty when it was copied, so posts have not been seen there.

## Decisions

- **r/all and r/popular show a notice, not another page.** Home is hidden as well, so there is nowhere better to send them.
- **"my subreddits" in the top strip stays,** though the rest of the strip goes. With Home hidden it is the quickest way to the owner's own subreddits, and it holds no suggestions. To remove the strip altogether, replace both `top-bar` selectors with `#sr-header-area`.
- **The owner's own subreddits in the row go too.** They are also in that menu.
- **Subreddits, custom feeds, `/r/friends`, `/r/mod` and search stay,** including search within r/all.

## Traps

- **An agent cannot open Reddit.** On 2026-12-29 the test Chrome was answered with "You've been blocked by network security" and sent to a login page. Do not try to get around it; ask the owner for "Copy page layout".
- The published code can also show `#siteTable_organic` (a spotlight box) and `.trending-subreddits` above the posts on Home. The owner's Home had neither, so there are no rules for them.
- A custom feed may be named "all": `/user/<name>/m/all/`. Keep `/r/` in the link selector.
