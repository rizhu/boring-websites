// Describes any page's structure so an agent can write or repair selectors without seeing it.
// The popup runs this in the current tab when the owner clicks "Copy page layout".
//
// The result is meant to be shared, so it must never contain text, names, links or ids of people
// and posts. Words from the page get through only if they are on the fixed lists below, or are
// element names that look hand-written. test/describe-page.test.mjs checks that.
globalThis.BP ??= {};
globalThis.BP.describePage = (site) => {
  // Interface texts worth locating, in lower case, digits as #, no final punctuation.
  const PHRASES = new Set([
    "you're all caught up", "you're caught up", "you've seen all new posts",
    "you've seen all new posts from the past # days", 'view older posts', 'older posts', 'end of feed',
    'suggested', 'suggested for you', 'suggested posts', 'suggested reels', 'suggestions for you',
    'recommended', 'recommended for you', 'because you follow', 'people you may know', 'who to follow',
    'add to your feed', 'you might like', 'you may like', 'more to explore', 'discover more', 'up next',
    'for you', 'following', 'follow', 'favorites', 'trending', 'popular', 'explore', 'discover',
    'start a post', 'reels', 'shorts', 'stories', 'live', 'news', 'games', 'home', 'search', 'messages', 'notifications',
    'sponsored', 'promoted', 'ad', 'see all', 'show all', 'show more', 'see more', 'load more',
  ]);
  // Address segments that name a section of a site. Anything else could name a person or a post.
  const SEGMENTS = new Set(`
    account accounts activity all bookmarks c channel chat comments communities create direct discover
    explore favorites feed feeds following followers for-you foryou friends games gaming groups grow
    history home hot i in inbox jobs latest library likes live lists marketplace messages messaging
    mynetwork new news notifications p people playlist popular post posts r reel reels results saved
    search settings shop shorts status stories subscriptions suggested tagged top trending update user
    video videos watch`.trim().split(/\s+/));
  const PICTURES = /illo-confirm-refresh|caught-up/; // artwork that marks the end of a feed
  const SAFE_LABEL = /^(primary content|main content|main feed|sidebar|aside)$/i;
  const LANDMARKS = new Set(['MAIN', 'SECTION', 'ASIDE', 'NAV']);
  const HAND_WRITTEN = /^[a-z_-]{1,60}$/i; // generated keys contain digits
  const VALUED = ['role', 'data-testid', 'data-component-type', 'data-sdui-screen', 'data-pagelet', 'data-visualcompletion', 'page-subtype'];

  const everything = [...document.body.querySelectorAll('*')];
  const links = everything.filter((el) => el.matches('a[href]') && el instanceof HTMLAnchorElement);
  const segments = ({ pathname }) => pathname.toLowerCase().split('/').filter(Boolean);

  // Some sites put user names into element names, as in "avatar-<user name>". Links reveal them.
  const personal = new Set([location, ...links].flatMap(segments)
    .filter((segment) => segment.length > 2 && !SEGMENTS.has(segment)));
  const isPersonal = (name) => {
    const words = name.toLowerCase().split(/([-_.:])/); // keeps the separators, so parts can be rejoined
    return words.some((_, start) => words.some((__, end) => end >= start && personal.has(words.slice(start, end + 1).join(''))));
  };

  const described = new Map();
  const describe = (el) => {
    if (!described.has(el)) described.set(el, describeOnce(el));
    return described.get(el);
  };
  function describeOnce(el) {
    const parts = [el.localName];
    if (HAND_WRITTEN.test(el.id) && !isPersonal(el.id)) parts.push(`#${el.id}`);
    // Hand-written class names usually contain a hyphen; build-time hashes do not.
    parts.push(...[...el.classList].filter((name) => /^[a-z]+([-_]+[a-z]+)+$/.test(name) && !isPersonal(name))
      .slice(0, 3).map((name) => `.${name}`));
    for (const name of el.getAttributeNames()) {
      const value = el.getAttribute(name);
      if (VALUED.includes(name)) {
        const safe = /^[\w.:-]{1,80}$/.test(value) && !isPersonal(value);
        parts.push(safe ? `[${name}="${value.replace(/\d{4,}/g, '#')}"]` : `[${name}]`);
      } else if (/^data-[a-z-]+$/.test(name) && !isPersonal(name.slice(5))) {
        parts.push(`[${name}]`); // the name only, because values can hold ids
      }
    }
    if (el.hasAttribute('componentkey')) {
      const key = el.getAttribute('componentkey');
      parts.push(HAND_WRITTEN.test(key) && !isPersonal(key) ? `[componentkey="${key}"]` : '[componentkey]');
    }
    if (LANDMARKS.has(el.tagName) && el.hasAttribute('aria-label')) {
      const label = el.getAttribute('aria-label');
      parts.push(SAFE_LABEL.test(label) ? `[aria-label="${label}"]` : '[aria-label]');
    }
    return parts.join('');
  }
  // Joins equal neighbours: "div ×3 > main".
  const joinRuns = (items, separator) => {
    const runs = [];
    for (const item of items) {
      if (runs.at(-1)?.item === item) runs.at(-1).count += 1;
      else runs.push({ item, count: 1 });
    }
    return runs.map(({ item, count }) => (count > 1 ? `${item} ×${count}` : item)).join(separator);
  };
  const path = (el) => {
    const steps = [];
    for (let node = el; node && node !== document.body; node = node.parentElement) steps.unshift(describe(node));
    return joinRuns(steps, ' > ');
  };
  const height = (el) => {
    let box = el;
    if (getComputedStyle(el).display === 'contents') { // has no box of its own
      box = document.createRange();
      box.selectNodeContents(el);
    }
    return Math.round(box.getBoundingClientRect().height);
  };

  // Some sites draw a state, such as Instagram's rings around stories. Copied first, because asking a
  // drawing for its pixels can break the page that owns it.
  const drawingColor = (drawing) => {
    const copy = new OffscreenCanvas(24, 24).getContext('2d');
    copy.imageSmoothingQuality = 'high';
    try {
      copy.drawImage(drawing, 0, 0, 24, 24);
      const { data } = copy.getImageData(0, 0, 24, 24);
      const drawn = Array.from({ length: 24 * 24 }, (_, i) => data.subarray(i * 4, i * 4 + 4)).filter(([, , , opacity]) => opacity >= 64);
      if (drawn.some(([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b) > 60)) return 'color';
      return drawn.length > 0 ? 'grey' : 'none';
    } catch {
      return 'unreadable'; // empty, or holds a picture from another site
    }
  };

  // Signs: known texts, links to known sections, end-of-feed artwork, loading indicators and states.
  const signs = new Map(); // element -> its own signs
  const signsWithin = new Map(); // element -> signs anywhere inside it
  const addSign = (el, sign) => {
    if (!signs.has(el)) signs.set(el, new Set());
    signs.get(el).add(sign);
    for (let node = el; node && node !== document.body; node = node.parentElement) {
      if (!signsWithin.has(node)) signsWithin.set(node, new Set());
      signsWithin.get(node).add(sign);
    }
  };
  const phrase = (text) => {
    if (!text || text.length > 80) return null;
    const plain = text.trim().toLowerCase().replace(/’/g, "'").replace(/\d+/g, '#').replace(/\s+/g, ' ').replace(/[.!…]+$/, '');
    return PHRASES.has(plain) ? `"${plain}"` : null;
  };
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const known = phrase(texts.currentNode.data);
    if (known) addSign(texts.currentNode.parentElement, known);
  }
  for (const el of everything) {
    for (const name of ['aria-label', 'alt', 'title']) {
      const known = phrase(el.getAttribute(name));
      if (known) addSign(el, `${name} ${known}`);
    }
    const [picture] = el.localName === 'img' ? el.src.match(PICTURES) ?? [] : [];
    if (picture) addSign(el, `picture ${picture}`);
    if (el.getAttribute('role') === 'progressbar') addSign(el, 'loading');
    const [, seen] = el.getAttribute('aria-label')?.match(/\b(not seen|unseen|seen)\W*$/i) ?? [];
    if (seen) addSign(el, `aria-label ends in "${seen.toLowerCase()}"`);
    if (el.localName === 'canvas' && el.width <= 400) addSign(el, `drawing ${drawingColor(el)}`);
  }
  for (const link of links) {
    if (link.host === location.host && segments(link).every((segment) => SEGMENTS.has(segment))) {
      addSign(link, `link ${link.pathname}`);
    }
  }

  // An element's children in order, so that "everything after X" can be turned into a selector.
  const inOrder = (el) => {
    const runs = [];
    for (const child of el.children) {
      const found = [...signsWithin.get(child) ?? []].slice(0, 8);
      const text = describe(child) + (found.length ? ` {${found.join(', ')}}` : '');
      if (runs.at(-1)?.text === text) {
        runs.at(-1).count += 1;
        runs.at(-1).height += height(child);
      } else runs.push({ text, count: 1, height: height(child) });
    }
    const lines = runs.map(({ text, count, height: total }) => `${text}${count > 1 ? ` ×${count}` : ''} ${total}px`);
    return lines.length > 30 ? [...lines.slice(0, 15), `(${lines.length - 30} more)`, ...lines.slice(-15)] : lines;
  };

  const scope = document.querySelector('main, [role="main"]') ?? document.body;
  const inScope = everything.filter((el) => scope.contains(el));
  const isItem = (el) => el.closest('article, li, [role="article"], [role="listitem"]');
  const isNamed = (el) => /#|\[(data-(?!visualcompletion)[a-z-]+=|componentkey=|aria-label=)/.test(describe(el));
  const uniqueBy = (key) => {
    const seen = new Set();
    return (item) => !seen.has(key(item)) && Boolean(seen.add(key(item)));
  };

  // Containers that hold signs, outermost first, without the insides of single posts.
  const holders = everything.filter((el) => signsWithin.has(el) && el.childElementCount > 1 && !isItem(el));

  return JSON.stringify({
    host: location.host,
    page: `/${segments(location).map((segment) => (SEGMENTS.has(segment) ? segment : '*')).join('/')}`,
    hiding: document.documentElement.dataset.boringWebsites ?? 'nothing',
    // How many elements each selector of this page's parts matches.
    parts: site && Object.fromEntries(globalThis.BP.partsAt(site, location).map(({ id, selectors }) =>
      [id, selectors.map((selector) => document.querySelectorAll(selector).length)])),
    // Where each sign is. Unlike the lists below, this covers the whole page, sidebars included.
    signs: [...signs].map(([el, own]) => `${path(el)} {${[...own].join(', ')}} ${height(el)}px`)
      .filter(uniqueBy((line) => line)).slice(0, 60),
    aroundSigns: holders.map((el) => ({ path: path(el), inOrder: inOrder(el) }))
      .filter(uniqueBy((entry) => JSON.stringify(entry))).slice(0, 30),
    // A feed usually has the most children. `after` lists what follows it at each level, because
    // the element that triggers loading may sit outside the list.
    likelyFeeds: inScope
      .filter((el) => el.childElementCount > 1 && !el.closest('svg') && height(el) > 0)
      .sort((a, b) => b.childElementCount - a.childElementCount)
      .slice(0, 200)
      .filter(uniqueBy(path)) // identical cards would otherwise crowd out other lists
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
          inOrder: inOrder(el),
          after,
        };
      }),
    // Everything with a name worth selecting on, outside single posts. The main area comes first.
    namedElements: [...inScope, ...everything.filter((el) => !scope.contains(el))]
      .filter((el) => isNamed(el) && !isItem(el) && !el.closest('svg'))
      .map((el) => `${path(el)} ${height(el)}px`)
      .filter(uniqueBy((line) => line)).slice(0, 80),
  }, null, 1);
};
