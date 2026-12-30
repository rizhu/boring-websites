// Paste into the DevTools console (or run it with a browser tool) on the page whose feed should be
// hidden, while the feed is VISIBLE. Returns the structure needed to write or repair a site's
// selectors. It reads no text, names or links, so the output is safe to share.
(() => {
  const landmarks = new Set(['MAIN', 'SECTION', 'ASIDE', 'NAV']);
  const describe = (el) => {
    const attrs = ['data-testid', 'role', 'data-component-type', 'data-sdui-screen'].filter((name) => el.hasAttribute(name));
    // LinkedIn's component keys are useful when hand-written; the rest are random ids.
    if (/^[a-z_-]{1,60}$/i.test(el.getAttribute('componentkey') ?? '')) attrs.push('componentkey');
    if (landmarks.has(el.tagName) && el.hasAttribute('aria-label')) attrs.push('aria-label');
    // Long digit runs are post or member ids.
    const attrText = attrs.map((name) => `[${name}="${el.getAttribute(name).replace(/\d{4,}/g, '#')}"]`);
    const id = el.id && !/\d/.test(el.id) ? `#${el.id}` : '';
    // Hand-written class names usually contain a hyphen; build-time hashes do not.
    const classes = [...el.classList].filter((name) => /^[a-z]+(-+[a-z]+)+$/.test(name)).slice(0, 3);
    return el.tagName.toLowerCase() + id + classes.map((name) => `.${name}`).join('') + attrText.join('');
  };
  const path = (el) => {
    const steps = [];
    for (let node = el; node && node !== document.body; node = node.parentElement) steps.unshift(describe(node));
    return steps.join(' > ');
  };
  const scope = document.querySelector('main, [role="main"]') ?? document.body;
  const named = '[data-testid], [data-sdui-screen], [componentkey], [id], aside, section';
  const isNamed = (el) => /[#[]/.test(describe(el).replace('[role=', ''));
  return JSON.stringify({
    host: location.host,
    route: location.pathname.replace(/\d{4,}/g, '#'),
    extensionState: document.documentElement.dataset.beProductive ?? 'not hiding',
    // A feed is normally the element with the most children, and by far the tallest.
    likelyFeeds: [...scope.querySelectorAll('*')]
      .sort((a, b) => b.childElementCount - a.childElementCount)
      .slice(0, 5)
      .map((el) => ({ children: el.childElementCount, height: Math.round(el.getBoundingClientRect().height), path: path(el) })),
    // Everything with a name worth selecting on, outside the feed's own items.
    namedElements: [...new Set([...scope.querySelectorAll(named)]
      .filter((el) => isNamed(el) && !el.closest('[role="listitem"]'))
      .map(path))].slice(0, 60),
  }, null, 2);
})();
