// Decides whether the feed should be hidden and records it as <html data-lns="hide">.
// feed.css does the actual hiding. Nothing else in LinkedIn's DOM is touched.
(() => {
  const { DEFAULTS, FEED_SELECTORS, isHomeFeed, isHiding, pinnedPostPath } = globalThis.LNS;
  const root = document.documentElement;
  const RECHECK_MS = 60_000;

  let settings = null; // null until storage answers; the feed is hidden meanwhile so it never flashes
  let recheck;

  // Must stay idempotent: the observer below calls it for this function's own writes.
  function apply() {
    const now = Date.now();
    const hide = isHomeFeed(location.pathname) && (settings === null || isHiding(settings, now));

    if (hide && root.dataset.lns !== 'hide') root.dataset.lns = 'hide';
    if (!hide && 'lns' in root.dataset) delete root.dataset.lns;

    if (hide && settings !== null) {
      const post = pinnedPostPath(location.search);
      if (post) location.replace(post);
    }

    // Re-hide when a pause ends. Capped because timers stop while the computer sleeps.
    clearTimeout(recheck);
    if (settings?.enabled && settings.pausedUntil > now) {
      recheck = setTimeout(apply, Math.min(settings.pausedUntil - now, RECHECK_MS));
    }
  }

  apply();

  chrome.storage.local.get(DEFAULTS).then((stored) => {
    settings = stored;
    apply();
  });

  chrome.storage.local.onChanged.addListener((changes) => {
    settings = { ...DEFAULTS, ...settings };
    for (const key of Object.keys(DEFAULTS)) {
      if (key in changes) settings[key] = changes[key].newValue ?? DEFAULTS[key];
    }
    apply();
  });

  // LinkedIn is a single-page app. This event covers pushState, replaceState and back/forward.
  navigation.addEventListener('currententrychange', apply);
  document.addEventListener('visibilitychange', apply);

  // React can strip unknown attributes from <html> when it re-renders the document.
  new MutationObserver(apply).observe(root, { attributeFilter: ['data-lns'] });

  // The popup asks this so it can warn when LinkedIn's markup no longer matches.
  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message !== 'status') return;
    reply({
      hiding: root.dataset.lns === 'hide',
      feedFound: document.querySelector(FEED_SELECTORS.join(',')) !== null,
    });
  });
})();
