const { sites, DEFAULTS, isHiding, partsAt } = globalThis.BP;

function addSection(site) {
  const template = document.getElementById('site');
  const section = template.content.firstElementChild.cloneNode(true);
  const find = (selector) => section.querySelector(selector);
  const save = (settings) => chrome.storage.local.set({ [site.id]: { ...DEFAULTS, ...settings } });

  section.id = site.id;
  find('.name').textContent = `Hide ${site.label}`;
  find('input').addEventListener('change', (event) => save({ enabled: event.target.checked }));
  find('.pause').addEventListener('click', (event) => {
    const { minutes } = event.target.dataset;
    if (minutes) save({ pausedUntil: Date.now() + minutes * 60_000 });
  });
  find('.resume').addEventListener('click', () => save({}));
  document.getElementById('report').before(section);
}

async function render() {
  const stored = await chrome.storage.local.get(Object.fromEntries(sites.map(({ id }) => [id, DEFAULTS])));
  for (const { id } of sites) {
    const find = (selector) => document.querySelector(`#${id} ${selector}`);
    const { enabled, pausedUntil } = stored[id];
    const hiding = isHiding(stored[id], Date.now());
    const paused = enabled && !hiding;

    find('input').checked = enabled;
    find('.pause').hidden = !hiding;
    find('.resume').hidden = !paused;
    if (paused) {
      const until = new Date(pausedUntil).toLocaleTimeString([], { timeStyle: 'short' });
      find('.status').textContent = `Visible until ${until}.`;
    } else {
      find('.status').textContent = hiding ? 'Hidden.' : 'Visible.';
    }
  }
}

// Without this check, a site redesign or a tab older than the extension fails silently.
async function checkCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url) return; // not a page activeTab lets us see
  const url = new URL(tab.url);
  const site = sites.find(({ hosts }) => hosts.includes(url.host));
  if (!site) return;
  document.querySelector(`#${site.id} input`).focus();

  let text = '';
  try {
    const { hiding, missing } = await chrome.tabs.sendMessage(tab.id, 'status');
    offerLayout(tab.id);
    if (hiding && missing.length > 0) {
      text = `Can't find the ${missing.join(' or ')} on this page. The site may have changed its layout; see docs/sites/${site.id}.md.`;
    }
  } catch {
    if (partsAt(site, url).length > 0) text = 'Reload this tab to apply the extension.';
  }
  const warning = document.querySelector(`#${site.id} .warning`);
  warning.textContent = text;
  warning.hidden = !text;
}

// Lets the owner report a leftover without opening DevTools. See describe-page.js for what it copies.
function offerLayout(tabId) {
  const report = document.getElementById('report');
  report.hidden = false;
  report.querySelector('button').addEventListener('click', async () => {
    await navigator.clipboard.writeText(await chrome.tabs.sendMessage(tabId, 'layout'));
    report.querySelector('span').textContent = 'Copied. Paste it to your agent. It has no names or post text.';
  });
}

sites.forEach(addSection);
document.querySelector('input').focus();
chrome.storage.local.onChanged.addListener(render);
render();
checkCurrentTab();
