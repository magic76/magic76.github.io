# Mia casting study

Serve dist/ over HTTP. No production route, Live call, microphone access, telemetry or remote assets.
A and the backdrop are original pre-generated artwork. B uses two rendered poses. C uses a custom VRM 1.0 model and a Three.js scene, with pre-rendered fallback for unavailable WebGL or reduced motion. The facial controls are specific to Mia. General avatar interchange is untested.

Rebuild B from source/ with Blender 4.3.2 using `blender -b -t 3 -P mia.py -- 672`. This also exports two neutral GLBs. Convert b.png and b-smile.png to b-0.webp and b-1.webp with ImageMagick at quality 94.

For C in a scratch copy of source/ install three@0.160.0 and esbuild@0.25.0. Run `node model.mjs` and `npx esbuild src.js --bundle --format=esm --minify --outfile=actor.js`. Trim trailing whitespace in the generated shader strings. Copy mia.vrm and actor.js to dist/ together. Preserve LICENSE-three.txt.

Run `node check.mjs`. In a 390px viewport switch A/B/C, enable smile and zoom, then swipe back to A. Verify state persists. On desktop verify all three are visible. With WebGL disabled, C should show 靜態預覽 and both expressions should still work.

## Illustrated performance

Open mia/index.html from the served dist directory. The three English recordings are synthetic voice samples. No microphone, remote generation or live model is used. Painted eyelid and lip layers share the original portrait. Timings in dialogue.mjs are relative to each MP3. Verify both replies, pause/resume, replay, tap-to-smile and the reduced motion setting.
