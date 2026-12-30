// Shared by the content script, the popup and the unit tests. Loads before any sites/*.js file.
// A classic script (not a module) because manifest content scripts cannot be modules.
globalThis.BP = {
  // Each sites/*.js file adds itself. A web page loads only its own site; the popup loads all.
  sites: [],

  // Stored per site, under the site's id.
  DEFAULTS: { enabled: true, pausedUntil: 0, waitUntil: 0 },

  // Showing a site takes a swipe in the popup and a wait. For READY_MS after that, a second swipe
  // starts a pause and the switch can turn hiding off. Without that limit, one early swipe would
  // skip the wait for good.
  WAIT_MS: 60_000,
  READY_MS: 5 * 60_000,
  PAUSE_MS: 5 * 60_000,

  // What the next swipe is for: 'first' or 'second', or 'wait' while none is accepted.
  swipeAt({ waitUntil = 0 }, now) { // settings saved before 1.13.0 have no waitUntil
    if (now < waitUntil) return 'wait';
    return now < waitUntil + globalThis.BP.READY_MS ? 'second' : 'first';
  },

  isHiding({ enabled, pausedUntil }, now) {
    return enabled && now >= pausedUntil;
  },

  // The parts of a site to hide at a location. Accepts `location` or a URL.
  partsAt(site, location) {
    return site.parts.filter((part) => part.on(location));
  },
};
