// What to hide on LinkedIn. Evidence and repair steps: docs/sites/linkedin.md
globalThis.BP.sites.push({
  id: 'linkedin',
  label: 'LinkedIn feed',
  hosts: ['www.linkedin.com'],

  // Every element that directly wraps the feed's posts. Keep identical to linkedin.css.
  selectors: [
    '[data-testid="mainFeed"]',
    'main section[aria-label="Primary content"] > [role="list"]',
    'main .scaffold-finite-scroll',
  ],

  // Only the home feed. /feed/update/<urn>/ is a single post, which stays readable.
  hidesOn({ pathname }) {
    return /^\/feed\/?$/.test(pathname);
  },

  // Notifications link to the home feed with the relevant post pinned on top. With the feed
  // hidden that would be a dead end, so open the post's own page instead.
  redirect({ search }) {
    const urn = new URLSearchParams(search).get('highlightedUpdateUrn');
    return /^urn:li:(activity|share|ugcPost):\d+$/.test(urn ?? '') ? `/feed/update/${urn}/` : null;
  },
});
