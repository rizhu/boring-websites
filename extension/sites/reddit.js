// What to hide on Reddit's old layout. Evidence and repair steps: docs/sites/reddit.md
// The braces keep these names out of the popup's global scope, where all site files meet.
{
  // Every page of the old layout is a full page load and lists its posts in the same element, so
  // the address decides. Pages that are not listings, such as /r/all/search, stay.
  const SORT = '(/(best|hot|new|rising|randomrising|top|controversial|gilded|comments))?/?$';
  const home = new RegExp(`^${SORT}`, 'i');
  // Reddit also reads /r/all-pics and /r/pics+all as r/all.
  const allOrPopular = new RegExp(`^/r/([^/]*\\+)?(all|popular)([+-][^/]*)?${SORT}`, 'i');

  globalThis.BP.sites.push({
    id: 'reddit',
    label: 'Reddit distractions',
    hosts: ['www.reddit.com', 'old.reddit.com'], // an account can have the old layout on www too

    // Keep each part's selectors identical to its rule in reddit.css.
    parts: [
      {
        id: 'feed',
        name: 'feed',
        on: ({ pathname }) => home.test(pathname) || allOrPopular.test(pathname),
        selectors: ['#siteTable'],
      },
      {
        // The strip's "my subreddits" menu stays: it is the way to the owner's own subreddits.
        id: 'top-bar',
        name: 'row of subreddits at the top',
        on: () => true,
        optional: true, // login pages and the new layout do not have it
        selectors: ['#sr-header-area .sr-list', '#sr-more-link'],
      },
      {
        id: 'all-link',
        name: 'link to r/all',
        on: () => true,
        optional: true, // the panel on the left is only on Home, r/all and custom feeds
        selectors: ['.listing-chooser li:has(> a[href$="/r/all/"])'],
      },
    ],
  });
}
