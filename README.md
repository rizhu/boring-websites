# Be Productive

Some sites are useful and also eat your day. This Chrome extension removes the endless feed and keeps the rest.

| Site | Hidden | Still works |
|---|---|---|
| LinkedIn | Home: the feed, puzzle games and "Add to your feed" | Messages, invitations, notifications, jobs, search, profiles, single posts, LinkedIn News |

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and choose the `extension` folder inside this project.
3. Reload any tabs of the sites above that are already open.

Chrome loads the extension from this folder. If you move or rename it, load it again; your settings start fresh.

## Use

Click the toolbar icon, or press **Option+Shift+P** (Alt+Shift+P on Windows and Linux). Each site has its own controls:

- The switch turns hiding on or off until you change it.
- **Show for 5 min / 15 min** shows everything, then hides it again automatically.

Changes apply to open tabs immediately.

## Good to know

- On LinkedIn, "Start a post" is part of the feed, so it is hidden too. Use a 5 minute pause to post.
- A LinkedIn notification that would lead to the feed opens the post itself.
- If a feed shows up while hiding is on, open the popup on that page. It tells you whether the tab needs a reload or the site changed its layout.
- If something is still showing, open the popup on that page, click **Copy page layout** and paste the result to your agent. It describes the page's structure without names or post text.
- LinkedIn's "Suggestions for you" list is not hidden yet; the current rule does not match the live page.
- It makes no network requests and collects nothing. Your settings stay in Chrome.

Working on the code? Start with [AGENTS.md](AGENTS.md).
