# Koolo Duck 2D Animation & AI Game Asset Pipeline — POC Report

- **Identifier**: `KOOLO_DUCK_ANIMATION_POC_20261226`
- **Branch**: `chatgpt/koolo-duck-animation-poc-20261226`
- **Extra Paid Budget Spent**: **NT$0**

---

## 1. Higgsfield Pipeline Research vs NT$0 Reality

Reviewed public technical docs:
- `github.com/higgsfield-ai/skills` (`README.md`)
- `github.com/higgsfield-ai/skills/blob/main/higgsfield-websites/references/game-2d-animation.md`
- `higgsfield.ai/guides/riptide`

### Key Takeaways Adopted into Koolo's Pipeline
1. **Temporal Coherence First**: Independent per-frame image prompts cause severe "boiling" (drifting proportions/buttons). Generating a motion sequence in one coherent pass (video or single-pass multi-frame sheet) preserves identity.
2. **Union Bounding Box + Bottom-Center Grounding**: Never center-crop each frame independently; compute the union bounding box and anchor boots to one consistent `groundY` baseline so the character never jitters or teleports.
3. **Key-Color Discipline**: Choose a flat chroma-key color completely absent from the character's palette (`#00FF00` for Koolo Duck's yellow/orange/plum/slate palette) and apply per-frame matting + spill suppression.
4. **GPU-Safe Grid Atlas**: Pack into near-square grids (`<= 4096 px`) rather than long strips, with metadata describing `cellW`, `cellH`, `cols`, `rows`, `fps`, `loop`, and `anchor`.
5. **Browser Prototype First**: Validate feel, silhouette, and interactions in a lightweight browser prototype before integrating into production pages.

### What Cannot Be Used Free (NT$0 Constraint)
- Higgsfield `autosprite`, `seedance1_5` / `seedance_2_5`, and `image_background_remover` require a paid Higgsfield subscription and credits (RIPTIDE consumed 5,955.67 Higgsfield credits + 16 GPUs).
- In this Termux/Android sandbox, `ffmpeg`, `rembg`, and headless `chromium`/`playwright` are not pre-installed.
- **Verified NT$0 Adaptation**: Used the authorized session's **Nano Banana (`image-generator`)** to generate single-pass **3×2 (6-frame) chroma-key sprite sheets** anchored directly to canonical repo illustrations (`web-spa/public/images/picture-english/duck/*.webp`), then processed them with a zero-dependency **Python 3 + Pillow + native `cwebp`/`img2webp`** pipeline (`scripts/game-art/duck-asset-pipeline.py`).

---

## 2. Delivered Artifacts

| Deliverable | Path |
|---|---|
| Interactive Standalone Web Demo | `web-spa/public/demos/duck-poc/index.html` + `duck-engine.js` |
| Character Style Guide | `docs/game-art/koolo-duck/CHARACTER_STYLE_GUIDE.md` |
| Canonical Turnaround Reference Sheet | `docs/game-art/koolo-duck/raw/koolo-duck-reference-sheet.png` |
| Raw AI Sprite Sheets (5 Phase-1 Actions) | `docs/game-art/koolo-duck/raw/sheet_{idle,blink,walk,celebrate,think}.png` |
| Reusable Asset Processing Pipeline | `scripts/game-art/duck-asset-pipeline.py` + `docs/game-art/koolo-duck/pipeline.config.json` |
| Packed WebP Atlases & Manifest | `web-spa/public/demos/duck-poc/assets/duck_*.webp` + `manifest.json` |
| Visual QA Contact Sheets & Animated Previews | `docs/game-art/koolo-duck/qa/*_qa_contact.png`, `*_preview.gif`, `*_preview.webp`, `demo_showcase_reel.gif` |
| Reusable Koolo Game Art Skill | `.agents/skills/koolo-game-art/SKILL.md` |

---

## 3. Measured Asset Sizes & Performance Budget

| Action | Frames | Cell Size | Grid (Sheet px) | Lossless PNG | Runtime WebP | Load Stage |
|---|---:|---|---|---:|---:|---|
| `idle` | 6 | 320×320 | 3×2 (960×640) | ~560 KiB | **93.2 KiB** | Initial boot |
| `blink` | 6 | 320×320 | 3×2 (960×640) | ~585 KiB | **101.5 KiB** | Initial boot |
| `walk` | 6 | 320×320 | 3×2 (960×640) | ~570 KiB | **97.6 KiB** | On-demand lazy |
| `celebrate` | 6 | 320×320 | 3×2 (960×640) | 598.1 KiB | **102.4 KiB** | On-demand lazy |
| `think` | 6 | 320×320 | 3×2 (960×640) | ~555 KiB | **92.6 KiB** | On-demand lazy |
| **Initial Boot Total** (`idle` + `blink`) | 12 | — | — | — | **194.7 KiB (0.19 MB)** | Target ≤ 5 MB ✅ |
| **All 5 Actions Total** | 30 | — | — | — | **487.2 KiB (0.48 MB)** | **>10× under 5 MB** ✅ |

- **Production SPA bundle impact**: **0 bytes** (isolated under `web-spa/public/demos/duck-poc/`, zero edits to `web-spa/src/teacher/` or official English Tips pages).
- **Runtime AI API cost**: **NT$0** (100% local JavaScript Finite State Machine).
- **FPS target (60 FPS)**: Engine uses lightweight Canvas 2D with `devicePixelRatio` capped at `2` and live FPS HUD (`#hudFps`). **Note**: Live mobile/desktop browser FPS measurement and browser screen recording are pending on a device with Chromium/Playwright or manual phone browser preview, because headless Chromium is not installed in this Termux sandbox.

---

## 4. Tools, Quota & Cost Audit

- **Image Generation**: Built-in `image-generator` (Nano Banana) using existing session quota (**NT$0** extra cost). Generated 1 turnaround reference sheet + 5 complete 3×2 sprite sheets (`idle`, `blink`, `walk`, `celebrate`, `think`) before reaching free quota limit (`HTTP 429 RESOURCE_EXHAUSTED`, resets in ~5 hours).
- **Image Processing & Compression**: Local Python 3.14.6 + Pillow 12.3.0 + Termux native `cwebp` / `img2webp` (**NT$0**, offline, reproducible).

---

## 5. Uncompleted Items & Technical Limitations (Transparent Disclosure)

1. **Phase 2 Actions (#6–#12) Not Yet Generated**:
   - Dedicated `sleep` sheet (`sheet_sleep.png`) hit Nano Banana quota exhaustion (`HTTP 429`). In the Demo, the autonomous `sleep` state currently holds `blink` frame #3 (eyes peacefully closed) with gentle breathing spring physics and floating `"z"` motes; once quota resets, dropping `sheet_sleep.png` into `raw/` and re-running `batch-config` upgrades it with zero code changes.
   - Phase 2 actions (#6 surprised, #7 smug jump, #9 pick up flashcard, #10 point at textbook, #11 tap reaction, #12 talking lip-sync) are intentionally deferred until Phase 1 art acceptance passes.
2. **Walk Cycle Row-2 Gait**: In `sheet_walk.png`, frames 4–6 closely echo frames 1–3's forward-leg orientation rather than fully alternating foreground/background legs; it reads as a cute waddle in motion, and can be rerolled later if stricter two-foot alternation is desired.
3. **Browser Live Capture**: This Termux environment lacks `chromium`/`playwright`/`ffmpeg`, so visual verification was performed via high-res QA contact sheets (`*_qa_contact.png`), animated GIF/WebP loops (`*_preview.gif`, `demo_showcase_reel.gif`), and local HTTP 200 smoke testing. Final 60 FPS live check on Android Chrome + Desktop Chrome should be run during art acceptance.
