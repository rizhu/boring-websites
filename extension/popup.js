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

// Works on any page, so the owner can report a leftover or ask for a new site without DevTools.
// See describe-page.js for what it copies.
async function copyLayout() {
  const status = document.querySelector('#report span');
  try {
    const [{ id: tabId }] = await chrome.tabs.query({ active: true, currentWindow: true });
    await chrome.scripting.executeScript({ target: { tabId }, files: ['describe-page.js'] });
    // On a supported site this shares the content script's world, where BP.sites holds that site.
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => globalThis.BP.describePage(globalThis.BP.sites?.[0]),
    });
    await navigator.clipboard.writeText(result);
    status.textContent = 'Copied. Paste it to your agent. Names, post text and personal links are left out.';
  } catch (error) {
    status.textContent = `Could not copy this page: ${error.message}`; // such as chrome:// pages
  }
}

sites.forEach(addSection);
document.querySelector('input').focus();
document.querySelector('#report button').addEventListener('click', copyLayout);
chrome.storage.local.onChanged.addListener(render);
render();
checkCurrentTab();
