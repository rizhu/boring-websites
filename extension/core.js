// Shared by the content script, the popup and the unit tests. Loads before any sites/*.js file.
// A classic script (not a module) because manifest content scripts cannot be modules.
globalThis.BP = {
  // Each sites/*.js file adds itself. A web page loads only its own site; the popup loads all.
  sites: [],

  // Stored per site, under the site's id.
  DEFAULTS: { enabled: true, pausedUntil: 0 },

  isHiding({ enabled, pausedUntil }, now) {
    return enabled && now >= pausedUntil;
  },

  // The parts of a site to hide at a location. Accepts `location` or a URL.
  partsAt(site, location) {
    return site.parts.filter((part) => part.on(location));
  },
};
