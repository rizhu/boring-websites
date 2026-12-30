const { DEFAULTS, isHiding, isHomeFeed } = globalThis.LNS;
const $ = (id) => document.getElementById(id);

async function render() {
  const settings = await chrome.storage.local.get(DEFAULTS);
  const hiding = isHiding(settings, Date.now());
  const paused = settings.enabled && !hiding;

  $('enabled').checked = settings.enabled;
  $('pause').hidden = !hiding;
  $('resume').hidden = !paused;
  if (paused) {
    const until = new Date(settings.pausedUntil).toLocaleTimeString([], { timeStyle: 'short' });
    $('status').textContent = `Feed is visible until ${until}.`;
  } else {
    $('status').textContent = hiding ? 'Feed is hidden.' : 'Feed is visible.';
  }
}

// Without this check, a LinkedIn redesign or a tab older than the extension fails silently.
async function checkCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url) return; // not a page activeTab lets us see
  const { origin, pathname } = new URL(tab.url);
  if (origin !== 'https://www.linkedin.com' || !isHomeFeed(pathname)) return;

  let warning = '';
  try {
    const { hiding, feedFound } = await chrome.tabs.sendMessage(tab.id, 'status');
    if (hiding && !feedFound) {
      warning = "Can't find the feed on this page. LinkedIn may have changed its layout; see docs/LINKEDIN_DOM.md.";
    }
  } catch {
    warning = 'Reload this LinkedIn tab to apply the extension.';
  }
  $('warning').textContent = warning;
  $('warning').hidden = !warning;
}

$('enabled').addEventListener('change', (event) => {
  chrome.storage.local.set({ enabled: event.target.checked, pausedUntil: 0 });
});
$('pause').addEventListener('click', (event) => {
  const { minutes } = event.target.dataset;
  if (minutes) chrome.storage.local.set({ pausedUntil: Date.now() + minutes * 60_000 });
});
$('resume').addEventListener('click', () => {
  chrome.storage.local.set({ pausedUntil: 0 });
});

chrome.storage.local.onChanged.addListener(render);
render();
checkCurrentTab();
