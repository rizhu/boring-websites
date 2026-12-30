// Describes a page's structure so an agent can write or repair selectors without seeing the page.
// The owner gets it from the popup ("Copy page layout"). On a site the extension does not support
// yet, paste this file into the DevTools console and run copy(BP.describePage()).
//
// The result is meant to be shared, so it must never contain text, names, links or ids of people
// and posts. test/core.test.mjs checks that.
globalThis.BP ??= {};
globalThis.BP.describePage = (site) => {
  const LANDMARKS = new Set(['MAIN', 'SECTION', 'ASIDE', 'NAV']);
  // Other labels can hold names, such as "Conversation with ...".
  const SAFE_LABEL = /^(primary content|main content|main feed|sidebar|aside)$/i;
  const HAND_WRITTEN = /^[a-z_-]{1,60}$/i; // generated keys contain digits

  const describe = (el) => {
    const parts = [el.tagName.toLowerCase()];
    if (HAND_WRITTEN.test(el.id)) parts.push(`#${el.id}`);
    // Hand-written class names usually contain a hyphen; build-time hashes do not.
    parts.push(...[...el.classList].filter((name) => /^[a-z]+([-_]+[a-z]+)+$/.test(name)).slice(0, 3).map((name) => `.${name}`));
    for (const name of ['role', 'data-testid', 'data-component-type', 'data-sdui-screen']) {
      if (el.hasAttribute(name)) parts.push(`[${name}="${el.getAttribute(name).replace(/\d{4,}/g, '#')}"]`);
    }
    // Other data attributes: the name only, because values can hold ids.
    for (const name of el.getAttributeNames()) {
      if (/^data-(?!testid$|component-type$|sdui-screen$)[a-z-]+$/.test(name)) parts.push(`[${name}]`);
    }
    if (el.hasAttribute('componentkey')) {
      const key = el.getAttribute('componentkey');
      parts.push(HAND_WRITTEN.test(key) ? `[componentkey="${key}"]` : '[componentkey]');
    }
    if (LANDMARKS.has(el.tagName) && el.hasAttribute('aria-label')) {
      const label = el.getAttribute('aria-label');
      parts.push(SAFE_LABEL.test(label) ? `[aria-label="${label}"]` : '[aria-label]');
    }
    return parts.join('');
  };
  const path = (el) => {
    const steps = [];
    for (let node = el; node && node !== document.body; node = node.parentElement) steps.unshift(describe(node));
    return steps.join(' > ');
  };
  const height = (el) => Math.round(el.getBoundingClientRect().height);
  const seen = new Set();
  const isNewPath = (el) => !seen.has(path(el)) && seen.add(path(el));

  const scope = document.querySelector('main, [role="main"]') ?? document.body;
  const all = [...scope.querySelectorAll('*')];
  const isNamed = (el) => /#|\[(data-[a-z-]+=|componentkey=|aria-label=)/.test(describe(el));

  return JSON.stringify({
    host: location.host,
    section: `/${location.pathname.split('/')[1]}`, // the rest of the path can name a person
    hiding: document.documentElement.dataset.beProductive ?? 'nothing',
    // How many elements each selector of this page's parts matches.
    parts: site && Object.fromEntries(globalThis.BP.partsAt(site, location).map(({ id, selectors }) =>
      [id, selectors.map((selector) => document.querySelectorAll(selector).length)])),
    // A feed usually has the most children. `after` lists what follows it at each level, because
    // the element that triggers loading may sit outside the list.
    likelyFeeds: all
      .filter((el) => height(el) > 0)
      .sort((a, b) => b.childElementCount - a.childElementCount)
      .slice(0, 200)
      .filter(isNewPath) // identical cards would otherwise crowd out other lists
      .slice(0, 6)
      .map((el) => {
        const after = [];
        for (let node = el; node !== scope && node.parentElement && after.length < 8; node = node.parentElement) {
          for (let next = node.nextElementSibling; next && after.length < 8; next = next.nextElementSibling) {
            after.push(`${describe(next)} ${height(next)}px`);
          }
        }
        const child = el.firstElementChild;
        return {
          path: path(el),
          children: el.childElementCount,
          height: height(el),
          firstChild: [child, child?.firstElementChild].filter(Boolean).map(describe).join(' > '),
          after,
        };
      }),
    // Everything with a name worth selecting on, outside the feed's own items.
    namedElements: [...new Set(all
      .filter((el) => isNamed(el) && !el.closest('[role="listitem"]'))
      .map((el) => `${path(el)} ${height(el)}px`))].slice(0, 60),
  }, null, 1);
};
