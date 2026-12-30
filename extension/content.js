// Decides which distracting parts of this page to hide and lists their ids in
// <html data-boring-websites="...">. The site's CSS file does the hiding. Knows no site by name.
(() => {
  const { sites, DEFAULTS, isHiding, partsAt } = globalThis.BP;
  const [site] = sites; // the manifest loads exactly one site file per page
  const root = document.documentElement;
  const RECHECK_MS = 60_000;
  const CHECK_MS = 250;

  let settings = null; // null until storage answers; content is hidden meanwhile so it never flashes
  let recheck;
  let shown = false; // true while the owner has hiding switched off or paused

  // Must stay idempotent: the observer below calls it for this function's own writes.
  function apply() {
    const now = Date.now();
    const hiding = settings === null || isHiding(settings, now);
    const parts = hiding ? partsAt(site, location).map(({ id }) => id).join(' ') : '';

    if (parts && root.dataset.boringWebsites !== parts) root.dataset.boringWebsites = parts;
    if (!parts && 'boringWebsites' in root.dataset) delete root.dataset.boringWebsites;

    // Parts can mark the one item of a list that stays. By the time hiding resumes, the owner may
    // have moved on, and an old mark would pull them back.
    if (!hiding) document.querySelectorAll('[data-boring-websites-keep]').forEach((el) => delete el.dataset.boringWebsitesKeep);

    if (hiding && settings !== null) {
      const target = site.redirect?.(location);
      if (target) location.replace(target);
      if (shown && site.startOver?.(location)) scrollTo(0, 0);
    }
    shown = !hiding;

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

  // Lets a hidden part handle events before the page sees them, for what CSS cannot stop.
  const isHidden = (id) => root.dataset.boringWebsites?.split(' ').includes(id);
  for (const { id, intercept = {} } of site.parts) {
    for (const [type, handle] of Object.entries(intercept)) {
      addEventListener(type, (event) => {
        if (isHidden(id)) handle(event);
      }, true);
    }
  }

  // Lets a hidden part look again at what changes without any event, such as a drawing.
  const checked = site.parts.filter(({ check }) => check);
  if (checked.length > 0) {
    setInterval(() => {
      if (!document.hidden) checked.filter(({ id }) => isHidden(id)).forEach(({ check }) => check());
    }, CHECK_MS);
  }

  // React can strip unknown attributes from <html> when it re-renders the document.
  new MutationObserver(apply).observe(root, { attributeFilter: ['data-boring-websites'] });

  // The popup asks for "status" so it can warn when the site's markup no longer matches.
  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message !== 'status') return;
    const missing = partsAt(site, location)
      .filter(({ optional, expectedOn }) => !optional && (expectedOn?.(location) ?? true))
      .filter(({ selectors }) => !document.querySelector(selectors.join(',')))
      .map(({ name }) => name);
    reply({ hiding: 'boringWebsites' in root.dataset, missing });
  });
})();
