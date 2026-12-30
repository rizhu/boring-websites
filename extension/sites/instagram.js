// What to hide on Instagram. Evidence and repair steps: docs/sites/instagram.md
// The braces keep these names out of the popup's global scope, where all site files meet.
{
  // Most parts match only their own markup, so they can stay on everywhere. They must: opening a
  // post or story changes the address while Home stays underneath.
  const everywhere = () => true;
  // Search results, hashtags and places live below this address, and must stay.
  const exploring = ({ pathname }) => /^\/explore\/?$/.test(pathname);
  const watchingReel = ({ pathname }) => /^\/reels\/[^/]+\/?$/.test(pathname);

  // Hidden posts must not play. The CSS already makes Instagram see them as hidden; this is for any
  // player that does not look, and for one that was playing when hiding came back on.
  const silence = (posts) => ({ target }) => {
    if (target.closest(posts)) target.pause();
  };
  const silenceSuggested = silence('main div:has(img[src*="illo-confirm-refresh"]) ~ article');
  const silenceExplore = silence('main > div > div:not(:has(input))');

  // Nothing in the page says which reel is the current one, so mark the one in view for the CSS.
  function keepReelInView() {
    const list = document.querySelector('main > div');
    if (!list || list.querySelector(':scope > [data-boring-websites-keep]')) return;
    // Other pages have a "main > div" too, but only the list of reels snaps.
    if (!getComputedStyle(list).scrollSnapType.startsWith('y')) return;
    const box = list.getBoundingClientRect();
    const middle = box.top + box.height / 2;
    const reel = [...list.children].find((el) => el.getBoundingClientRect().bottom > middle);
    if (reel) reel.dataset.boringWebsitesKeep = '';
  }

  // Whoever has a new story gets a colored ring: pink, or green for close friends. Once seen, it is
  // grey. The ring is a drawing, which CSS cannot read. Copied first, to leave the page's own alone.
  function ringColor(drawing) {
    const SIZE = 24;
    const copy = new OffscreenCanvas(SIZE, SIZE).getContext('2d', { willReadFrequently: true });
    copy.imageSmoothingQuality = 'high';
    let pixels;
    try {
      copy.drawImage(drawing, 0, 0, SIZE, SIZE);
      pixels = copy.getImageData(0, 0, SIZE, SIZE).data;
    } catch {
      return 'none'; // empty, or holds a picture from another site
    }
    let color = 'none';
    for (let i = 0; i < pixels.length; i += 4) {
      const [red, green, blue, opacity] = pixels.subarray(i, i + 4);
      if (opacity < 64) continue;
      if (Math.max(red, green, blue) - Math.min(red, green, blue) > 60) return 'color';
      color = 'grey';
    }
    return color;
  }

  // Every story has a fixed place in the row, so hiding some leaves holes. Remembers where the hidden
  // ones are, because Instagram removes stories that are scrolled far away.
  const hiddenPlaces = new Set();
  function markStories() {
    const stories = [...document.querySelectorAll('[data-pagelet="story_tray"] li')].flatMap((el) => {
      const drawing = el.querySelector('canvas');
      return drawing ? [{ el, color: ringColor(drawing), place: parseFloat(el.style.transform.split('translateX(')[1]) }] : [];
    });
    for (const { el, color, place } of stories) {
      if (el.dataset.boringWebsitesRing !== color) el.dataset.boringWebsitesRing = color;
      if (color === 'grey') hiddenPlaces.add(place);
      else hiddenPlaces.delete(place);
    }
    const places = stories.map(({ place }) => place).sort((a, b) => a - b);
    const width = Math.min(...places.slice(1).map((place, i) => place - places[i]));
    for (const { el, place } of stories) {
      const before = [...hiddenPlaces].filter((hidden) => hidden < place).length;
      el.style.setProperty('--boring-websites-shift', before > 0 ? `${-before * width}px` : '0px');
    }
  }

  globalThis.BP.sites.push({
    id: 'instagram',
    label: 'Instagram distractions',
    hosts: ['www.instagram.com'],

    // Keep each part's selectors identical to its rule in instagram.css.
    parts: [
      {
        id: 'reels-tab',
        name: 'Reels tab',
        on: everywhere,
        optional: true, // full-screen pages have no menu
        selectors: [
          'div[data-visualcompletion="ignore-dynamic"] > div:has(> span > div > a[href="/reels/"])',
          'a[href="/reels/"]',
        ],
      },
      {
        id: 'suggested-posts',
        name: 'suggested posts',
        on: everywhere,
        optional: true, // appears only once the owner has scrolled to the end of the feed
        // The picture in the "You're all caught up" block marks the end. In order: the posts after
        // it, the "Suggested Posts" heading, and the loader, which would otherwise keep loading.
        selectors: [
          'main div:has(img[src*="illo-confirm-refresh"]) ~ article',
          'main div:has(> article) > div > div > div:has(img[src*="illo-confirm-refresh"]) + div',
          'main div:has(img[src*="illo-confirm-refresh"]) + div:has(> [role="progressbar"])',
        ],
        intercept: { play: silenceSuggested, timeupdate: silenceSuggested },
      },
      {
        id: 'explore',
        name: 'posts on Explore',
        on: exploring,
        // The block with the posts, found by the loader after them or by the posts' own nesting.
        // The :not() keeps the search bar safe, whose results open inside its own block.
        selectors: [
          'main > div > div:has(> div + div > [role="progressbar"]):not(:has(input))',
          'main > div > div:has(> div > div > div > div > [data-interactable]):not(:has(input))',
        ],
        intercept: { play: silenceExplore, timeupdate: silenceExplore },
      },
      {
        id: 'suggested-accounts',
        name: '"Suggested for you" box',
        on: everywhere,
        optional: true, // narrow windows and other pages have no right column
        // "div + div" is the column beside the feed. The box is found by its "See all" link, so the
        // owner's account above it and the site links below it stay.
        selectors: [
          'main > div > div + div > div > div:has(> div > div > div > a[href^="/explore/people/"])',
        ],
      },
      {
        id: 'seen-stories',
        name: 'stories already seen',
        on: everywhere,
        optional: true, // only Home has stories
        selectors: ['[data-pagelet="story_tray"]'],
        check: markStories,
      },
      {
        id: 'reels-arrows',
        name: 'arrows beside a reel',
        on: everywhere,
        optional: true, // narrow windows have none
        selectors: ['main > [role="toolbar"]'],
      },
      {
        // Keeps the reel that was opened on screen, whatever tries to move to another one.
        id: 'reels-queue',
        name: 'queue of other reels',
        on: everywhere,
        expectedOn: watchingReel,
        // The list, found by the arrows after it, or in a narrow window by the reel marked below.
        selectors: [
          'main > div:has(+ [role="toolbar"])',
          'main > div:has(> [data-boring-websites-keep])',
        ],
        intercept: {
          // Not before a reel plays: Instagram may still be scrolling to the one that was opened.
          timeupdate({ target }) {
            if (target.closest('main > div > div')) keepReelInView();
          },
          // Arrow keys scroll the list even with overflow hidden, and may come before it plays.
          keydown: keepReelInView,
        },
      },
    ],

    // Instagram removes blocks that are far off screen. Someone deep in suggested posts when a pause
    // ends has no end-of-feed block left, so nothing would be hidden.
    startOver: ({ pathname }) => pathname === '/' && !document.querySelector('main img[src*="illo-confirm-refresh"]'),
  });
}
