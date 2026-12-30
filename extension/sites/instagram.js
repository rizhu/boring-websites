// What to hide on Instagram. Evidence and repair steps: docs/sites/instagram.md
// The braces keep these names out of the popup's global scope, where all site files meet.
{
  // All parts match only their own markup, so they can stay on everywhere. They must: opening a
  // post or story changes the address while Home stays underneath.
  const everywhere = () => true;
  const watchingReel = ({ pathname }) => /^\/reels\/[^/]+\/?$/.test(pathname);

  // Nothing in the page says which reel is the current one, so mark the one in view for the CSS.
  function keepReelInView() {
    const list = document.querySelector('main > div');
    if (!list || list.querySelector(':scope > [data-be-productive-keep]')) return;
    // Other pages have a "main > div" too, but only the list of reels snaps.
    if (!getComputedStyle(list).scrollSnapType.startsWith('y')) return;
    const box = list.getBoundingClientRect();
    const middle = box.top + box.height / 2;
    const reel = [...list.children].find((el) => el.getBoundingClientRect().bottom > middle);
    if (reel) reel.dataset.beProductiveKeep = '';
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
          'main > div:has(> [data-be-productive-keep])',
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
