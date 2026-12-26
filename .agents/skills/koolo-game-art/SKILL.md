---
name: koolo-game-art
description: Reusable 2D character animation and AI game asset production pipeline for Koolo brand characters (Koolo Duck, Crew Friends, textbook NPCs, and Tide scenes) in magic76/magic76.github.io. Covers identity locking, sprite-sheet generation, Image-to-Video-to-Sprite workflows, chroma/matte processing, atlas packing, JS state machines, mobile performance budgets, and visual QA.
---

# Koolo Game Art — 2D Animation & Asset Pipeline Skill

## 1. Existing Character Identity & Consistency Control

Never redesign an established Koolo character from scratch. Before generating any animated frame:

1. **Locate canonical sources in the repo**:
   - Koolo Duck: `web-spa/public/images/picture-english/duck/*.webp` (102 canonical 1280×720 anchor illustrations) and `docs/game-art/koolo-duck/CHARACTER_STYLE_GUIDE.md`.
   - Crew Friends: `assets/friends/crew_friend_<id>.webp` + `content/character-identities/v2/friends/<id>.json`.
2. **Build a locked Character Style Guide & Reference Sheet** before animating:
   - Include Front, 3/4, and Side full-body turnaround on a single ground line plus 2 facial expression close-ups.
   - Lock exact proportions, outfit details (e.g., Koolo Duck's dusty plum hooded raincoat with drawstrings and 3 buttons, slate rain boots, butter-yellow feathers, golden-orange bill, deadpan half-lidded eyes), ink line weight, and watercolor/paper palette.
3. **Pass canonical reference bytes on every generation call**:
   - Always anchor prompts to at least 2 verified repo images (or 1 repo image + the approved turnaround sheet).
   - Keep **one action per sheet/video** and **one facing direction** (mirror horizontally in Canvas/WebGL for left/right movement).

---

## 2. Art Asset Generation (Verified NT$0 Workflow vs Paid Video Route)

### Route A — Verified NT$0 Multi-Frame Grid Sheet (Nano Banana / Gemini Image)
**Status**: **Verified & Production-Ready in this repo** (used for Koolo Duck POC).

- Generate a single **3×2 (6-frame)** or **4×2 (8-frame)** sprite sheet in ONE model pass so proportions, buttons, line weight, and colors stay coherent across frames (eliminating per-image "boiling").
- **Mandatory chroma-key rule**: Request a solid flat `#00FF00` bright chroma-key green background ONLY when the character palette contains zero pure green (e.g., Koolo Duck is yellow/orange/plum/slate). For green characters, switch the key color to pure magenta `#FF00FF`.
- **Mandatory negative constraints**:
  - `NO grid lines, NO borders, NO text, NO numbers, NO ground shadows, NO floor lines, NO props.`
  - `Full body with generous empty margin around all 4 sides, never cropped, never overlapping neighbors, aligned in a clean even 3x2 grid.`
- **Concurrency note**: Issue image generation calls **1–2 at a time** to avoid transient HTTP 503 capacity spikes.

### Route B — Image-to-Video-to-Sprite Pipeline (Higgsfield / Seedance / Veo)
**Status**: **Experimental** (architecture researched from `higgsfield-ai/skills` `game-2d-animation.md` and `higgsfield.ai/guides/riptide`; not executed in NT$0 sandbox due to paid subscription/credit requirement and absent `ffmpeg` binary).

When an authorized video generation quota + `ffmpeg` are available:
1. **Stage 1 (Source)**: Uncropped full-body canonical character on flat key color.
2. **Stage 2 (Key Pose)**: Generate mid/peak phase of the action (e.g., mid-stride for `walk`, anticipation crouch for `jump`).
3. **Stage 3 (Video)**: Animate 4 s at 720p with explicit `aspect_ratio` matching the key pose.
   - **Looping actions**: pass the **same key-pose image** as both `--start-image` and `--end-image`.
   - **One-shot actions**: pass `--start-image` only (otherwise the action rubber-bands).
   - **Mandatory negative block**: Camera locked (no pan/zoom), prop inertia (held items do not fire/swing), facing lock (character never turns around mid-video).
4. **Stage 4–5 (Extract & Sample)**: `ffmpeg -i anim.mp4 -vsync 0 raw/%04d.png` → evenly sample `frame_count` (8–16 for idle/walk, 10–20 for reactions), always keeping first + last, then drop the duplicate last frame for loops.
5. **Stage 6–7 (Per-Frame Matte & Atlas)**: Remove background per frame (never on raw video, which creates flickering halos) → union bounding box → bottom-center foot anchor → near-square grid ≤ 4096 px.

---

## 3. Asset Processing & Compression Pipeline

Use the reusable Python pipeline at `scripts/game-art/duck-asset-pipeline.py` (Python 3 + Pillow, zero paid dependencies; optional `cwebp` / `img2webp` / `ffmpeg` acceleration):

```bash
# Batch-process all actions from a character config JSON
python3 scripts/game-art/duck-asset-pipeline.py batch-config \
  --config docs/game-art/koolo-duck/pipeline.config.json

# Or process a single 3x2 sheet
python3 scripts/game-art/duck-asset-pipeline.py process-grid \
  --input docs/game-art/koolo-duck/raw/sheet_idle.png \
  --action idle --cols 3 --rows 2 --cell-size 320 --fps 6 \
  --out-assets web-spa/public/demos/duck-poc/assets \
  --archive-dir docs/game-art/koolo-duck/processed \
  --qa-dir docs/game-art/koolo-duck/qa
```

What the pipeline guarantees:
1. **Border-sampled flood-fill chroma key** + enclosed-hole keying (between legs/arms) while protecting yellow/orange/plum/slate pixels.
2. **Boundary green spill suppression** (`G` clamped toward `(R+B)/2` on semi-transparent outline pixels) — eliminates neon-green halos.
3. **Connected-component speckle cleanup** — removes stray 1–2 px dots.
4. **Union bounding box + bottom-center foot center-of-mass alignment** — locks boots to a single `groundY` baseline across all frames so characters never jitter or teleport.
5. **Near-square GPU-safe atlas packing** (≤ 4096 px) exported as lossless PNG archive + optimized WebP runtime sheet (`-q 86 -alpha_q 95`) + `manifest.json` (with `cellW`, `cellH`, `cols`, `rows`, `frames`, `fps`, `loop`, `anchorX`, `anchorY`, `webpBytes`, `webpSha256`).
6. **Automatic QA artifacts**: warm-parchment contact sheet (`*_qa_contact.png`) with ground baseline rule + animated GIF (`*_preview.gif`) and animated WebP (`*_preview.webp`).

---

## 4. Skeletal & Mesh Deformation Alternatives (`Experimental`)

When video or multi-frame sprite generation is unavailable or quota-limited:
- **2.5D Layered Cutout / Skeletal Rigging** (`Experimental` — Spine / DragonBones / PixiJS Mesh): Split character into `head+hood`, `beak`, `eyelids`, `torso_coat`, `left_wing`, `right_wing`, `left_boot`, `right_boot` with pivot points. Best for dialogue lip-sync and continuous head-tracking, but requires clean hand-painted occluded joints to avoid mechanical paper-doll seams.
- **Hybrid Approach (Verified in POC)**: Use genuine multi-frame AI sprite sheets for primary anatomy/pose changes, enhanced by subtle **spring-damped Canvas 2D secondary motion** (tap squash-and-stretch, grounded shadow scaling, hop arc damping) during state transitions. Never pretend a single static PNG rotating/scaling is full animation.

---

## 5. Animation Finite State Machine (FSM)

Daily character animation must be driven by a **local JavaScript FSM** — **zero LLM API calls** for idle, blink, walk, poke, quiz feedback, or sleep:
- States: `idle`, `blink`, `walk`, `celebrate`, `think`, `sleep`.
- Autonomous behavior timer: random blink/glance every 3–7 s, occasional gentle desk stroll, automatic transition to `sleep` after 18 s of user inactivity.
- Reactive triggers: tap character → spring impulse + short reaction; tap flashcard → walk/glance toward card; correct answer → `celebrate` + particles; wrong answer → `think` + encouraging hint.
- Reference implementation: `web-spa/public/demos/duck-poc/duck-engine.js`.

---

## 6. Mobile Performance Budgets

- **Target frame rate**: 60 FPS on mobile and desktop Canvas 2D (`devicePixelRatio` capped at `2` to avoid 3× GPU fill-rate waste on phones).
- **Initial asset budget**: **≤ 5 MB** total; **target ≤ 250 KiB** for initial boot (`idle` + `blink` only).
- **On-demand lazy loading**: Load `walk`, `celebrate`, `think`, `sleep` only when triggered or after first paint; keep graceful fallback to loaded `idle`/`blink` during network fetch.
- **Texture cap**: Every sprite sheet strictly **≤ 4096×4096 px** (recommended 960×640 px for 3×2 @ 320 px cells, ~90–110 KiB WebP each).
- **Zero runtime AI cost**: NT$0 per user session for all character animation.

---

## 7. Visual Quality Acceptance Gate

Before promoting any new animated character or action from POC to production:
1. Inspect `*_qa_contact.png` at high resolution: verify **zero chroma halo**, **zero cropped limbs**, **consistent ground baseline**, and **exact brand identity**.
2. Inspect `*_preview.gif` / `*_preview.webp` in motion: check for boiling, sudden scale popping, or seam jumps on loop wrap.
3. Verify live Demo in mobile (390×844) and desktop viewports: confirm 60 FPS, crisp ink outlines, smooth state transitions, and zero layout overlap.
4. Keep new character POCs isolated under `web-spa/public/demos/` and `docs/game-art/` until human art acceptance passes.

---

## 8. Asset Provenance & Licensing

Always record in the character folder (`docs/game-art/<character>/`):
- Canonical repo source image paths and commit SHA.
- Raw uncropped generated sheets (`raw/`), exact prompt & generation tool/model used, and cost/quota note.
- Processing parameters (`pipeline.config.json`) and SHA-256 of packed WebP atlases (`manifest.json`).
- Never use third-party copyrighted sprites or unverified web scrapes.

---

## 9. Common Failure Modes & Fixes

| Symptom | Root Cause | Verified Fix |
|---|---|---|
| Green halo around ink outlines | Simple RGB distance cut without spill suppression | Use flood-fill chroma key + edge `G = min(G, (R+B)/2)` despill in `duck-asset-pipeline.py` |
| Yellow feathers eaten by green key | Key threshold checked `G` brightness without checking `G - R` | Require `G - R > 38` so butter-yellow (`R ≈ G`) is never keyed |
| Character jitters left/right or bounces vertically | Per-frame tight crop centered naively | Use **union bounding box** across all frames + **bottom 25% foot center-of-mass** ground anchor |
| Walk cycle repeats same leg in row 2 | Grid model mirrors row 1 stride in row 2 | Acceptable for subtle 3-frame waddle or reroll with explicit "left boot forward / right boot forward" contrast; verify in GIF preview |
| HTTP 503 during batch generation | Too many parallel image-gen calls | Generate sprite sheets **1 at a time** sequentially |
| Spritesheet exceeds mobile GPU limit | Horizontal strip of many large frames | Pack into near-square grid (`cols = ceil(sqrt(N))`) capped at ≤ 4096 px |

---

## 10. Reuse for Future Koolo Characters & Tide Scenes

To onboard a new character (e.g., a Crew Friend chibi companion or Tide NPC):
1. Copy `docs/game-art/koolo-duck/pipeline.config.json` → `docs/game-art/<character>/pipeline.config.json`.
2. Write `CHARACTER_STYLE_GUIDE.md` anchored to canonical repo artwork.
3. Choose a chroma-key color absent from the character's palette (`#00FF00` or `#FF00FF`).
4. Generate 3×2 sheets (`idle`, `blink`, `walk`, plus role-specific reactions) and run `duck-asset-pipeline.py batch-config`.
5. Plug the generated `manifest.json` directly into the `duck-engine.js` FSM pattern.
