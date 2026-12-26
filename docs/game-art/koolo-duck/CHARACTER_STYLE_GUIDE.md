# Koolo Duck — Character Style Guide & Source Inventory

- **Task ID**: `KOOLO_DUCK_ANIMATION_POC_20261226`
- **Repository**: `magic76/magic76.github.io`
- **Canonical Source Series**: Koolo「英文小技巧」（Picture English / 圖解英文 / 片語動詞 / 原來如此），102 課錨點插圖

---

## 1. Existing Asset Audit (Canonical Sources)

All 102 existing canonical Koolo Duck anchor illustrations live in:
- `web-spa/public/images/picture-english/duck/*.webp` (1280×720, WebP, ~40–145 KiB each)
- Introduced and standardized in PR #2180 (`cc1d1e33b`), PR #2181 (`157e31107`), and PR #2192 (`606efc317`).
- Official internal descriptor from PR #2180: **「粉紫雨衣死魚眼鴨」** (Dusty plum/mauve raincoat, deadpan half-lidded duck).

### Selected Gold-Standard Reference Frames Used for This POC
| Reference Image | Role in Style Guide | Key Visual Evidence |
|---|---|---|
| `web-spa/public/images/picture-english/duck/cheer-up.webp` | Primary full-body standing reference | Exact 2-head-tall proportions, hood drape, 3 buttons, drawstrings, raised yellow wing-hands, chunky slate boots |
| `web-spa/public/images/picture-english/duck/go.webp` | Primary walking / 3/4 side gait reference | Stride angle, raincoat hem sway, rain boot sole & heel weight |
| `web-spa/public/images/picture-english/duck/calm-down.webp` | Primary seated / resting reference | Cozy sitting silhouette, boots tucked forward, relaxed shoulders |
| `web-spa/public/images/picture-english/duck/find-out.webp` | Curious / investigative posture | Leaning forward, narrowed deadpan focus |
| `web-spa/public/images/picture-english/duck/get.webp` | Signature dry-humor expression reference | Half-lidded eyelids, subtle under-eye shadow, flat downturned-neutral bill |
| `web-spa/public/images/picture-english/duck/ask.webp` | Open-arm gesture reference | Loose sleeve folds and stubby 4-nub yellow wing-hands |

---

## 2. Character Identity & Proportions (Non-Negotiable)

Do **not** redesign the duck into a generic glossy 3D mascot, flat vector icon, or hyper-energetic anime duck. Every animated frame must be immediately recognizable as the Koolo English Tips duck.

| Attribute | Specification |
|---|---|
| **Overall Silhouette** | Compact, chubby 2-head-tall chibi proportions: head + hood ≈ 42–45% of total height, A-line hooded raincoat ≈ 38–40%, chunky rain boots ≈ 16–20%. |
| **Head & Feathers** | Soft butter-yellow (`#F5DF89` highlight, `#E4C562` midtone, `#C9A447` warm shadow). Plump cheeks, no hair tufts outside the hood. |
| **Beak (Bill)** | Warm golden-orange-amber (`#F29F2E` top, `#DC7F1C` underside), wide rounded duck bill with two tiny nostril marks and a subtle relaxed/deadpan mouth curve. |
| **Eyes & Personality** | **Signature deadpan half-lidded eyes**: heavy flat horizontal upper eyelids, dark charcoal pupils, gentle under-eye shading. Even when celebrating or thinking, retain dry, relatable, unhurried charm rather than exaggerated cartoon hysteria. |
| **Hooded Raincoat** | Dusty plum / muted berry-mauve (`#A85B79` midtone, `#C07A96` highlight, `#7D3D56` fold shadow). Hood worn up framing the face, two thin drawstring cords at the collar, 3 dark round buttons down the center placket, loose slightly flared sleeves and hem. |
| **Hands / Wings** | Short, plump butter-yellow feathered hands/wings emerging from the raincoat sleeves (soft rounded mitten/3–4 nub silhouette). |
| **Rain Boots (Galoshes)** | Chunky matte slate-blue-grey rubber boots (`#5E6D7A` body, `#7D8E9C` soft highlight, `#3D4954` sole/shadow) with thick rounded toes and rolled cuff rims. Short butter-yellow legs peek between coat hem and boot cuff. |

---

## 3. Art Style & Rendering Formula

- **Linework**: Warm dark charcoal/sepia ink (`#2B2320` – `#3B312B`), hand-drawn organic line weight (slightly thicker on outer silhouette, lighter on interior coat folds and feather creases). No sterile uniform digital vector strokes.
- **Color & Texture**: Soft muted watercolor and colored-pencil wash shading with gentle paper grain. Desaturated cozy editorial palette — never neon or plastic-glossy.
- **Lighting**: Soft, diffused warm daylight from top-left; gentle ambient occlusion inside the hood rim and beneath the raincoat hem.
- **World / Paper Tone**: Warm cream parchment (`#FBF6EB` / `#F5ECDB`) for scenes and UI cards; `#00FF00` pure chroma-key green reserved **exclusively** for intermediate sprite sheet generation backgrounds (absent from the character's entire palette).

---

## 4. Animation Principles for Koolo Duck

1. **Weight & Softness**: The duck is chubby and wears rubber boots + a heavy raincoat. Movements should have subtle squash-and-stretch in the torso/hood, soft anticipation before hops, and firm foot contact on the ground line.
2. **Dry-Humor Timing**: Slow blinks, deliberate head tilts, unhurried waddling, and a charmingly understated celebratory flap feel far more authentic to Koolo than frantic bouncing.
3. **Ground Anchoring**: Every standing/walking sprite sheet aligns the bottom of the slate rain boots to a single consistent `groundY` baseline so there is zero vertical jitter or teleporting between states.
4. **Canonical Reference Sheet**: Generated and stored at `docs/game-art/koolo-duck/raw/koolo-duck-reference-sheet.png`.
