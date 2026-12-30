// Paste into the DevTools console on https://www.linkedin.com/feed/ (or run it with a browser tool)
// while the feed is VISIBLE. Returns the structure needed to repair the selectors. It reads no
// post text, names or links, so the output is safe to share. How to use it: docs/LINKEDIN_DOM.md.
(() => {
  const landmarks = new Set(['MAIN', 'SECTION', 'ASIDE', 'NAV']);
  const describe = (el) => {
    const attrs = ['data-testid', 'role', 'data-component-type'].filter((name) => el.hasAttribute(name));
    if (landmarks.has(el.tagName) && el.hasAttribute('aria-label')) attrs.push('aria-label');
    const scaffold = [...el.classList].filter((name) => name.startsWith('scaffold-')).map((name) => `.${name}`);
    // Long digit runs are post or member ids.
    const text = attrs.map((name) => `[${name}="${el.getAttribute(name).replace(/\d{4,}/g, '#')}"]`);
    return el.tagName.toLowerCase() + scaffold.join('') + text.join('');
  };
  const path = (el) => {
    const steps = [];
    for (let node = el; node && node !== document.body; node = node.parentElement) steps.unshift(describe(node));
    return steps.join(' > ');
  };
  const main = document.querySelector('main') ?? document.body;
  const selectors = [
    '[data-testid="mainFeed"]',
    'main section[aria-label="Primary content"] > [role="list"]',
    'main .scaffold-finite-scroll',
  ];
  return JSON.stringify({
    path: location.pathname,
    extensionState: document.documentElement.dataset.lns ?? 'not hiding',
    currentSelectorMatches: Object.fromEntries(selectors.map((s) => [s, document.querySelectorAll(s).length])),
    // The feed list is normally the element in <main> with the most children.
    likelyFeedLists: [...main.querySelectorAll('*')]
      .sort((a, b) => b.childElementCount - a.childElementCount)
      .slice(0, 5)
      .map((el) => ({ children: el.childElementCount, height: Math.round(el.getBoundingClientRect().height), path: path(el) })),
  }, null, 2);
})();
