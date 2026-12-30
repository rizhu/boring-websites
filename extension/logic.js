// Pure rules shared by the content script, the popup and the unit tests.
// A classic script (not a module) because manifest content scripts cannot be modules.
globalThis.LNS = {
  DEFAULTS: { enabled: true, pausedUntil: 0 },

  // Every element that directly wraps the feed's posts. feed.css repeats this list;
  // test/unit.test.mjs fails if the two drift. Evidence for each: docs/LINKEDIN_DOM.md.
  FEED_SELECTORS: [
    '[data-testid="mainFeed"]',
    'main section[aria-label="Primary content"] > [role="list"]',
    'main .scaffold-finite-scroll',
  ],

  // Only the home feed. /feed/update/<urn>/ is a single post, which stays readable.
  isHomeFeed(pathname) {
    return /^\/feed\/?$/.test(pathname);
  },

  isHiding({ enabled, pausedUntil }, now) {
    return enabled && now >= pausedUntil;
  },

  // Notifications link to the home feed with the relevant post pinned on top. With the feed
  // hidden that would be a dead end, so return the post's own page instead.
  pinnedPostPath(search) {
    const urn = new URLSearchParams(search).get('highlightedUpdateUrn');
    return /^urn:li:(activity|share|ugcPost):\d+$/.test(urn ?? '') ? `/feed/update/${urn}/` : null;
  },
};
