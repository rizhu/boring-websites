// What to hide on YouTube. Evidence and repair steps: docs/sites/youtube.md
// The braces keep these names out of the popup's global scope, where all site files meet.
{
  // YouTube changes the address first and swaps pages up to half a second later. Hiding by address
  // would flash the feed on the way out, so both parts stay on and match only their own elements.
  const everywhere = () => true;

  globalThis.BP.sites.push({
    id: 'youtube',
    label: 'YouTube distractions',
    hosts: ['www.youtube.com'],

    // Keep each part's selectors identical to its rule in youtube.css.
    parts: [
      {
        id: 'shorts-tab',
        name: 'Shorts tab',
        on: everywhere,
        optional: true, // the sidebar is built late, and not at all on some pages
        // In order: the wide sidebar by position, in any language; the same by title; the narrow one.
        selectors: [
          'ytd-guide-entry-renderer:has(> a[href="/"]) + ytd-guide-entry-renderer:has(> a:not([href]))',
          'ytd-guide-section-renderer > #items > ytd-guide-entry-renderer:has(> a[title="Shorts"])',
          'ytd-mini-guide-entry-renderer:has(> a[href^="/shorts"])',
        ],
      },
      {
        id: 'feed',
        name: 'home feed',
        on: everywhere,
        expectedOn: ({ pathname }) => pathname === '/',
        // Subscriptions, channels and others use the same grid, so page-subtype must stay.
        // The grid also holds the row of topics (All, Music, ...) above the videos.
        selectors: ['ytd-browse[page-subtype="home"] ytd-rich-grid-renderer'],
      },
    ],
  });
}
