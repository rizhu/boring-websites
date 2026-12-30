// Shared by the browser tests: the real extension in real Chrome, with web pages replaced by
// test/fixtures at their real URLs. Each test file gets its own Chrome, so files run in parallel.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, waitFor } from './chrome.mjs';

const extensionPath = fileURLToPath(new URL('../extension', import.meta.url));

export const fixture = (name) => readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), 'utf8');

export async function startExtension() {
  const chrome = await launch(extensionPath);
  // popup.html opened as a tab: real popup code, plus access to chrome.storage.
  const popup = await chrome.open(`chrome-extension://${chrome.extensionId}/popup.html`);
  let opened = 0;

  return {
    popup,
    stop: () => chrome.close(),
    reset: () => popup.eval('chrome.storage.local.clear()'),
    store: (siteId, settings) => popup.eval(
      `chrome.storage.local.set(${JSON.stringify({ [siteId]: { enabled: true, pausedUntil: 0, ...settings } })})`,
    ),
    // Reloading also closes the shared popup tab, so do this last in a file.
    reloadExtension: () => chrome.send('Extensions.loadUnpacked', { path: extensionPath }),

    async open(url, html) {
      const tag = String(++opened);
      const page = await chrome.open(url, () => `${html}<meta name="fixture" content="${tag}">`);
      const served = await page.eval(`document.querySelector('meta[name=fixture]').content`);
      assert.equal(served, tag, 'page was served another test\'s fixture');
      return page;
    },

    // Opens the popup the way a toolbar click does, which is what grants activeTab.
    async clickToolbarIcon(page) {
      await chrome.send('Target.activateTarget', { targetId: page.targetId });
      // triggerAction wants the "tab" target that wraps the page, which getTargets omits by default.
      const url = await page.eval('location.href');
      const tabs = await chrome.send('Target.getTargets', { filter: [{ type: 'tab' }] });
      const tab = tabs.targetInfos.find((target) => target.url === url);
      await chrome.send('Extensions.triggerAction', { id: chrome.extensionId, targetId: tab.targetId });
      const target = await waitFor(async () => {
        const { targetInfos } = await chrome.send('Target.getTargets');
        return targetInfos.find((t) => t.url.endsWith('/popup.html') && t.targetId !== popup.targetId);
      }, 'the popup to open');
      const clicked = await chrome.attach(target.targetId);
      await waitFor(() => clicked.eval(`document.querySelector('.status')?.textContent`), 'the popup to render');
      return clicked;
    },
  };
}

export const visible = (page, selector) =>
  page.eval(`document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect().height > 0`);

export const becomes = (page, selector, state) =>
  waitFor(async () => (await visible(page, selector)) === (state === 'visible'), `${selector} to be ${state}`);

export async function finish(page) {
  assert.deepEqual(page.errors, []);
  await page.close();
}

export { waitFor };
