// What to hide on LinkedIn. Evidence and repair steps: docs/sites/linkedin.md
// The braces keep these names out of the popup's global scope, where all site files meet.
{
  // Only the home feed. /feed/update/<urn>/ is a single post, which stays readable.
  const home = ({ pathname }) => /^\/feed\/?$/.test(pathname);
  const network = ({ pathname }) => /^\/mynetwork\/(grow\/?)?$/.test(pathname);

  globalThis.BP.sites.push({
    id: 'linkedin',
    label: 'LinkedIn distractions',
    hosts: ['www.linkedin.com'],

    // Keep each part's selectors identical to its rule in linkedin.css.
    parts: [
      {
        id: 'feed',
        name: 'home feed',
        on: home,
        selectors: [
          '[data-testid="mainFeed"]',
          'main section[aria-label="Primary content"] > [role="list"]',
          'main .scaffold-finite-scroll',
        ],
      },
      {
        id: 'games',
        name: 'puzzle games',
        on: home,
        optional: true, // LinkedIn does not always show it, so its absence proves nothing
        selectors: [
          'aside > div > div > div:has(#feedRightNavGamesComponentRef)',
          'section ~ aside div:has(> div > div > a[href*="/games/"])',
          '#games-entrypoints-module',
        ],
      },
      {
        id: 'follow',
        name: '"Add to your feed" box',
        on: home,
        optional: true,
        selectors: [
          'section ~ aside > div > div > div:has(a[href*="/mynetwork/discover-hub"])',
          'section ~ aside div:has(> div > a[href*="/mynetwork/discover-hub"])',
          '.feed-follows-module',
        ],
      },
      {
        id: 'suggestions',
        name: 'endless suggestions',
        on: network,
        // The last block of the column that also holds the invitations. The :not() keeps those
        // safe if they are ever last: losing an invitation is worse than seeing suggestions.
        selectors: [
          '[data-sdui-screen$="mynetwork.Grow"] [data-testid="lazy-column"] > :last-child > section:has(> div > [role="list"]):not([componentkey="pending-invitations-preview"], :has(a[href*="/invitation-manager"]))',
        ],
      },
    ],

    // Notifications link to the home feed with the relevant post pinned on top. With the feed
    // hidden that would be a dead end, so open the post's own page instead.
    redirect(location) {
      if (!home(location)) return null;
      const urn = new URLSearchParams(location.search).get('highlightedUpdateUrn');
      return /^urn:li:(activity|share|ugcPost):\d+$/.test(urn ?? '') ? `/feed/update/${urn}/` : null;
    },
  });
}
