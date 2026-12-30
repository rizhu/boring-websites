// Minimal Chrome DevTools Protocol client, so the tests need no npm install.
// Branded Chrome ignores --load-extension (since 137). Extensions.loadUnpacked replaces it, but
// only over --remote-debugging-pipe with --enable-unsafe-extension-debugging.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export async function waitFor(check, what, timeout = 5000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    last = await check();
    if (last) return last;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`Timed out waiting for ${what}`);
}

export async function launch(extensionPath) {
  const profile = mkdtempSync(join(tmpdir(), 'linkedin-no-scroll-'));
  const chrome = spawn(CHROME, [
    '--headless=new',
    '--remote-debugging-pipe',
    '--enable-unsafe-extension-debugging',
    '--use-mock-keychain',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1280,900',
    `--user-data-dir=${profile}`,
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

  const pending = new Map();
  const listeners = new Set();
  let nextId = 0;
  let buffer = '';

  chrome.stdio[4].setEncoding('utf8').on('data', (chunk) => {
    buffer += chunk;
    const messages = buffer.split('\0');
    buffer = messages.pop();
    for (const message of messages.map((text) => JSON.parse(text))) {
      if (!message.id) {
        for (const listener of listeners) listener(message);
        continue;
      }
      const { resolve, reject, method } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(`${method}: ${message.error.message}`));
      else resolve(message.result);
    }
  });
  chrome.on('exit', () => {
    for (const { reject, method } of pending.values()) reject(new Error(`${method}: Chrome exited`));
    pending.clear();
  });

  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    pending.set(++nextId, { resolve, reject, method });
    chrome.stdio[3].write(`${JSON.stringify({ id: nextId, method, params, sessionId })}\0`);
  });

  async function attach(targetId) {
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const errors = [];
    listeners.add((message) => {
      if (message.sessionId === sessionId && message.method === 'Runtime.exceptionThrown') {
        const { text, exception } = message.params.exceptionDetails;
        errors.push(exception?.description ?? text);
      }
    });
    await send('Runtime.enable', {}, sessionId);
    return {
      targetId,
      sessionId,
      errors,
      send: (method, params) => send(method, params, sessionId),
      async eval(expression) {
        const { result, exceptionDetails } = await send('Runtime.evaluate', {
          expression, awaitPromise: true, returnByValue: true, userGesture: true,
        }, sessionId);
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
      },
      close: () => send('Target.closeTarget', { targetId }),
    };
  }

  // respond(url) returns the HTML for every request, so no test ever reaches the network.
  async function open(url, respond) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const page = await attach(targetId);
    if (respond) {
      listeners.add(async ({ method, params, sessionId }) => {
        // Without the session check, an earlier page's handler answers for this one.
        if (method !== 'Fetch.requestPaused' || sessionId !== page.sessionId) return;
        const body = respond(new URL(params.request.url));
        if (body === undefined) return;
        await send('Fetch.fulfillRequest', {
          requestId: params.requestId,
          responseCode: 200,
          responseHeaders: [{ name: 'content-type', value: 'text/html; charset=utf-8' }],
          body: Buffer.from(body).toString('base64'),
        }, sessionId).catch(() => {}); // the page may have navigated away already
      });
      await page.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
    }
    await page.send('Page.enable');
    await page.send('Page.navigate', { url });
    await waitFor(
      () => page.eval(`location.href !== 'about:blank' && document.readyState === 'complete'`).catch(() => false),
      `${url} to load`,
    );
    return page;
  }

  async function close() {
    const exited = new Promise((resolve) => chrome.once('exit', resolve));
    chrome.kill();
    await exited;
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }

  try {
    const { id: extensionId } = await send('Extensions.loadUnpacked', { path: extensionPath });
    return { send, attach, open, close, extensionId };
  } catch (error) {
    await close();
    throw error;
  }
}
