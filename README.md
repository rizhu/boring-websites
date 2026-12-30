# Be Productive

Some sites are useful and also eat your day. This Chrome extension removes the endless feed and keeps the rest.

| Site | Hidden | Still works |
|---|---|---|
| LinkedIn | Home: the feed, puzzle games and "Add to your feed". My Network: the endless "Suggestions for you" | Messages, invitations, notifications, jobs, search, profiles, single posts, LinkedIn News |
| Instagram | The Reels tab in the menu. Home: everything after "You're all caught up", "Suggested for you" on the right, and stories you have already seen. Watching a reel: the arrows, and scrolling or keys to other reels | Posts from people you follow, new stories, messages, search, profiles, reels people send you |
| YouTube | Shorts in the left sidebar. Home: all videos, and the row of topics under the search bar. Watching a video: the suggestions on the right, and comments. Watching a Short: comments, the arrows, and scrolling, keys or autoscroll to other Shorts | Search, Subscriptions, channels, playlists, history, videos with their description, transcript and live chat, and single Shorts |
| Reddit (old layout) | Home, r/all and r/popular: all posts. Every page: the row of subreddits at the top. The link to r/all in the left panel | Subreddits, posts and comments, custom feeds, search, messages, notifications, the "my subreddits" menu |

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and choose the `extension` folder inside this project.
3. Reload any tabs of the sites above that are already open.

Chrome loads the extension from this folder. If you move or rename it, load it again; your settings start fresh.

## Use

Click the toolbar icon, or press **Option+Shift+P** (Alt+Shift+P on Windows and Linux). Each site has its own controls:

- The switch turns hiding on or off until you change it.
- **Swipe to show for 5 min** takes two swipes. Drag the round handle all the way to the right and let go. A one minute wait starts, and it keeps running if you close the popup. Then swipe again within 5 minutes, and everything shows for 5 minutes before it hides itself again. If you come back later than that, start over.

Changes apply to open tabs immediately.

## Good to know

- On LinkedIn, "Start a post" is part of the feed, so it is hidden too. Use a 5 minute pause to post.
- On Instagram, suggested posts mixed in above "You're all caught up" stay. If a pause ends while you are among suggested posts, the page goes back to the top.
- A LinkedIn notification that would lead to the feed opens the post itself.
- If a feed shows up while hiding is on, open the popup on that page. It tells you whether the tab needs a reload or the site changed its layout.
- To get something else hidden, on any site, scroll until it is showing, open the popup there, click **Copy page layout** and paste the result to your agent. It describes the page's structure and leaves out names, post text and personal links.
- It makes no network requests and collects nothing. Your settings stay in Chrome.

Working on the code? Start with [AGENTS.md](AGENTS.md).
