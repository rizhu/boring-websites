const { sites, DEFAULTS, WAIT_MS, PAUSE_MS, isHiding, swipeAt, partsAt } = globalThis.BP;

// How far the mouse has to move for the handle to move by 1. Slow on purpose.
const DRAG_RATIO = 3;

// Calls `done` once the handle was dragged from the right end to the left and let go there. To the
// left, because the popup opens at the right of the screen, where a slow drag to the right would
// run out of room. Not a range input: a click or a single key would take that to the end.
function onSwipe(track, done) {
  const handle = track.querySelector('.handle');
  let startX = 0;
  let ratio = DRAG_RATIO;
  const room = () => 2 * handle.offsetLeft + handle.offsetWidth - track.clientWidth; // same gap at both ends
  const dragged = ({ clientX }) => Math.min(Math.max((startX - clientX) / ratio, 0), room());

  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    startX = event.clientX;
    // One sweep must be enough wherever the popup is. At 1 the track itself is all the room it takes.
    const reach = 0.9 * (event.screenX - screen.availLeft);
    ratio = Math.max(Math.min(DRAG_RATIO, reach / room()), 1);
    handle.setPointerCapture(event.pointerId); // keeps the drag alive outside the handle and popup
  });
  handle.addEventListener('pointermove', (event) => {
    if (handle.hasPointerCapture(event.pointerId)) handle.style.translate = `${-dragged(event)}px`;
  });
  handle.addEventListener('pointerup', (event) => {
    if (handle.hasPointerCapture(event.pointerId) && dragged(event) === room()) done();
  });
  handle.addEventListener('lostpointercapture', () => { handle.style.translate = ''; });
}

function addSection(site) {
  const template = document.getElementById('site');
  const section = template.content.firstElementChild.cloneNode(true);
  const find = (selector) => section.querySelector(selector);
  const save = (settings) => chrome.storage.local.set({ [site.id]: { ...DEFAULTS, ...settings } });

  section.id = site.id;
  find('.name').textContent = `Hide ${site.label}`;
  find('input').addEventListener('change', (event) => save({ enabled: event.target.checked }));
  onSwipe(find('.swipe'), async () => {
    const { [site.id]: settings } = await chrome.storage.local.get({ [site.id]: DEFAULTS });
    const now = Date.now();
    const swipe = swipeAt(settings, now);
    if (swipe === 'first') save({ waitUntil: now + WAIT_MS });
    if (swipe === 'second') save({ pausedUntil: now + PAUSE_MS });
  });
  find('.resume').addEventListener('click', () => save({}));
  document.getElementById('report').before(section);
}

async function render() {
  const stored = await chrome.storage.local.get(Object.fromEntries(sites.map(({ id }) => [id, DEFAULTS])));
  const now = Date.now();
  for (const { id } of sites) {
    const find = (selector) => document.querySelector(`#${id} ${selector}`);
    const { enabled, pausedUntil } = stored[id];
    const hiding = isHiding(stored[id], now);
    const paused = enabled && !hiding;

    const swipe = swipeAt(stored[id], now);
    const locked = enabled && swipe !== 'second'; // turning hiding on is always possible
    find('input').checked = enabled;
    find('input').hidden = locked;
    find('input').disabled = locked; // a click on the label reaches even a hidden switch
    find('.swipe').hidden = !hiding;
    find('.handle').hidden = swipe === 'wait';
    find('.hint').textContent = {
      first: 'Swipe to configure',
      wait: `Wait ${Math.ceil((stored[id].waitUntil - now) / 1000)} s to configure`,
      second: 'Swipe to show for 5 min',
    }[swipe];
    find('.resume').hidden = !paused;
    let status = hiding ? 'Hidden.' : 'Visible.';
    if (paused) status = `Visible until ${new Date(pausedUntil).toLocaleTimeString([], { timeStyle: 'short' })}.`;
    // Screen readers may read this out on every write, and render runs every second.
    if (find('.status').textContent !== status) find('.status').textContent = status;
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
document.querySelector('#report button').addEventListener('click', copyLayout);
chrome.storage.local.onChanged.addListener(render);
setInterval(render, 1000); // counts the wait down, and notices when a wait or a pause ends
render().then(checkCurrentTab); // in this order, because a locked switch cannot take the focus
