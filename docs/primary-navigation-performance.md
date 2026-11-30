# Primary tab navigation performance (P0)

Scope: home, chat, learn, explore, me. No new runtime dependency, no change to deep links or AI sessions.

- Homepage commits first. After window load, an idle callback (or 1.5s fallback) warms the **single** shared tab lazy import and its existing lesson namespace. No preloading on hidden pages, save-data, 2G or TV compatibility mode. Failed warming is optional.
- Main tabs have no entry/card fade; detailed feature pages keep their motion.
- Both nav bars record local User Timing measures; no telemetry or storage. The helper is imported only by the lazy home and section pages, not the initial static bundle. A document click listener is installed once after the first primary page mounts; a destination page effect records commit.

## Reproducible baseline / comparison

Use the same Android device, network, browser, locale and account for each build. In DevTools record Performance from a clean reload, first click and repeated home → learn → chat → explore → me → home. Run at least 10 rounds, compare median and p95, and note loader appearances and network waterfall. Repeat cold (clear site data for a separate test account or fresh profile) and warm; test PWA separately. Preserve the old trace before deploying the change if available.

For the new build, after each click run:

```js
performance.getEntriesByType("measure")
  .filter(entry => entry.name.startsWith("koolo:primary:"))
  .map(({name,duration}) => ({name,ms:Math.round(duration)}))
```

Commit is click to the destination effect (not all content/images ready); paint-estimate is two animation frames after the destination effect, not a guaranteed paint metric. Latest sample per route/phase, so collect every round. Back/forward, links outside global nav, and a first tab click from a direct feature deep link before any primary page has mounted are not instrumented in P0. Use the browser trace to verify actual paint and long tasks. Goal: warm main-tab switch around 100ms, no unnecessary loader; do not enforce brittle timing on shared CI runners. Run `npm run check:web`, `npm run build:web`, `npm run check:bundle`, and `node --test tests/primary-navigation-p0.test.mjs`. The historical browser baseline is not yet measured.
