// What to hide on Instagram. Evidence and repair steps: docs/sites/instagram.md
// The braces keep these names out of the popup's global scope, where all site files meet.
{
  // All parts match only their own markup, so they can stay on everywhere. They must: opening a
  // post or story changes the address while Home stays underneath.
  const everywhere = () => true;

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
    ],

    // Instagram removes blocks that are far off screen. Someone deep in suggested posts when a pause
    // ends has no end-of-feed block left, so nothing would be hidden.
    startOver: ({ pathname }) => pathname === '/' && !document.querySelector('main img[src*="illo-confirm-refresh"]'),
  });
}
