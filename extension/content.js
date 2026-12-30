// Decides whether this page's distracting part should be hidden and records the answer as
// <html data-be-productive="hide">. The site's CSS file does the hiding. Knows no site by name.
(() => {
  const { sites, DEFAULTS, isHiding } = globalThis.BP;
  const [site] = sites; // the manifest loads exactly one site file per page
  const root = document.documentElement;
  const RECHECK_MS = 60_000;

  let settings = null; // null until storage answers; content is hidden meanwhile so it never flashes
  let recheck;

  // Must stay idempotent: the observer below calls it for this function's own writes.
  function apply() {
    const now = Date.now();
    const hide = site.hidesOn(location) && (settings === null || isHiding(settings, now));

    if (hide && root.dataset.beProductive !== 'hide') root.dataset.beProductive = 'hide';
    if (!hide && 'beProductive' in root.dataset) delete root.dataset.beProductive;

    if (hide && settings !== null) {
      const target = site.redirect?.(location);
      if (target) location.replace(target);
    }

    // Hide again when a pause ends. Capped because timers stop while the computer sleeps.
    clearTimeout(recheck);
    if (settings?.enabled && settings.pausedUntil > now) {
      recheck = setTimeout(apply, Math.min(settings.pausedUntil - now, RECHECK_MS));
    }
  }

  apply();

  chrome.storage.local.get({ [site.id]: DEFAULTS }).then((stored) => {
    settings = stored[site.id];
    apply();
  });

  chrome.storage.local.onChanged.addListener((changes) => {
    if (!(site.id in changes)) return;
    settings = changes[site.id].newValue ?? DEFAULTS;
    apply();
  });

  // Covers pushState, replaceState and back/forward in single-page apps.
  navigation.addEventListener('currententrychange', apply);
  document.addEventListener('visibilitychange', apply);

  // React can strip unknown attributes from <html> when it re-renders the document.
  new MutationObserver(apply).observe(root, { attributeFilter: ['data-be-productive'] });

  // The popup asks this so it can warn when the site's markup no longer matches.
  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message !== 'status') return;
    reply({
      hiding: root.dataset.beProductive === 'hide',
      found: document.querySelector(site.selectors.join(',')) !== null,
    });
  });
})();
