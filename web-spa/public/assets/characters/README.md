# Call portrait assets

Zoe and Emma animated call portraits. Runtime URLs are
`/assets/characters/<id>/manifest.json` and
`/assets/characters/<id>/layers/<file>`, loaded only when the user taps
the call-page portrait to expand it.

Each layer is a transparent, full-canvas 1024 × 1024 WebP registered to
the same neutral pose (live2d-forge decomposition, composited from the
approved stage layers; Emma is the v4 mouth-smooth, no-lower-lip-shadow
set, Zoe is the v9 mouth set). Manifest layers carry draw order and
purpose (`hair-back`, `body`, `face`, `eyes`, `brow`, `nose`,
`mouth-upper`, `mouth-lower`, `smile-line`, `hair-front`, `other`) plus
optional opacity. Mouth geometry (`pivot`, `cx`, `cornerY`, `cornerX`,
`top`, `height`, `maxOpen`) and head calibration (`cx`, `eyeY`,
`maxRotation`, `maxTranslation`) are canvas pixels/degrees; the renderer
hard-clamps them. Per-character total stays well under the 1.5 MB budget
(Emma ≈300 KB, Zoe ≈263 KB including fallback).

Mouth movement is amplitude-driven from the existing Live playback
envelope (read-only `onOutputLevel`); no microphone data, no phoneme
lip sync. Missing or invalid layers keep the static profile photo and
never affect the call. Adding a teacher = new asset directory plus one
manifest; no code change.

Asset WebPs are served with `Cache-Control: public, max-age=14400` under
fixed file names. Whenever any layer/patch/erase file changes, bump
`assetVersion` in every character manifest (both `web-spa/public` and
`crew-app/assets` copies); the renderer appends `?v=<assetVersion>` to
asset URLs and the manifest itself revalidates, so clients pick up the
new files immediately instead of showing the stale copy for up to 4 hours.

Mesh mouths (2026-12-17, non-whitelist 9: james/victor/leo de-bearded,
oliver beard retained, alex/ruby/kai/ethan/chloe): `mouth.mesh` in the
manifest — `mesh-base.webp` is the closed-mouth lower-face patch
(feathered, silhouette-clipped, drawn over the layered portrait at the
mouth-upper slot; old mouth/smile layers are suppressed), and
`mesh-upper/cavity/lower.webp` are warped by a 12×6 triangle mesh
driven by the smoothed audio envelope. Unified parameters: `corners`
(bell-pinned mouth corners), `closedY`, `cavityPoly`, `disp`
(cavityUp/lowerUpTop/lowerUpBottom/upperDownClosed/upperUpOpen), and
`clip` (`bottom` = points below `thresholdY` collapse toward
`closedBottomY`, optional `fadeA`; `both` = whole polygon collapses
toward `closedY` by a^0.8 with fadeA; `half` = bottom half collapses
toward `closedY`). `vRange` (kai/ethan/chloe) means v runs lip-edge to
lip-edge, not over the layer box. Mesh assets live in both
`web-spa/public` and `crew-app/assets` copies; whitelist characters
have no `mouth.mesh` and keep the gen-patch path.
