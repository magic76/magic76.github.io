# Retired 3D experiments and lightweight place names

- Town and Magic routes are retained only as redirects to Explore; the hidden 3D source, artwork, WebGL dependencies and feature-only tests are removed. Historical usage event definitions and records are kept.
- The existing place search uses Open-Meteo geocoding; no new service or network request is introduced. The only conversion data are OpenCC STCharacters and Taiwan variants (plus variant phrases) and a small list of ambiguous geographic spellings. This is intentionally not a general-purpose traditional Chinese prose converter: some uncommon or ambiguous geographic names may differ from a full phrase dictionary. Coordinates, country code and timezone do not depend on text conversion.
- Pinyin assistance remains unchanged.
- The generated SPA is refreshed by the normal build/deploy pipeline. Historical documentation is kept for reference, not an indication that the features are still live.

Verify: npm ci, npm run check:web, npm run build:web, npm run check:bundle, npm run check:i18n, and the full existing regression suite. Compare total JS bytes and gzip with the previous build; not a claim that lazy-module removal accelerates the cold homepage.
