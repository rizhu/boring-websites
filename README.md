# LinkedIn No Scroll

Hides the LinkedIn home feed. Messages, notifications, jobs, search and profiles work as usual.

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and choose the `extension` folder inside this project.
3. Reload any LinkedIn tabs that are already open.

Keep the project folder where it is, because Chrome loads the extension from there.

## Use

Click the toolbar icon, or press **Option+Shift+L** (Alt+Shift+L on Windows and Linux).

- **Hide LinkedIn feed** turns hiding on or off until you change it.
- **Show for 5 min / 15 min** shows the feed, then hides it again automatically.

Changes apply to open LinkedIn tabs immediately.

## Good to know

- "Start a post" is part of the feed, so it is hidden too. Use a 5 minute pause to post.
- Single posts still open. A notification that would lead to the feed opens the post itself.
- If the feed shows up while hiding is on, open the popup on that page. It tells you whether the tab needs a reload or LinkedIn changed its layout.
- It makes no network requests and collects nothing. Your settings stay in Chrome.

Working on the code? Start with [AGENTS.md](AGENTS.md).
