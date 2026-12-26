#!/usr/bin/env python3
"""
Build a genuine alternating left-foot / right-foot 6-frame walk cycle
from the verified 3-frame half-cycle (Frames 1-3) of Koolo Duck's walk atlas.

Frames 1-3 (Half A): Far/Right boot steps forward, Near/Left boot pushes back.
Frames 4-6 (Half B): Near/Left boot steps forward (foreground depth, lower Y),
                     Far/Right boot pushes back (background depth, higher Y & subtle shade),
                     with clean raincoat-hem layering and opposite duck waddle sway.
"""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
DOCS_DUCK = ROOT / "docs/game-art/koolo-duck"
OUT_ASSETS = ROOT / "web-spa/public/demos/duck-poc/assets"
PROCESSED = DOCS_DUCK / "processed"
QA = DOCS_DUCK / "qa"

# Import helpers from duck-asset-pipeline.py
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
import importlib.util

spec = importlib.util.spec_from_file_location("pipeline", Path(__file__).resolve().parent / "duck-asset-pipeline.py")
pipeline = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pipeline)


def split_upper_and_boots(cell: Image.Image) -> tuple[Image.Image, Image.Image, Image.Image]:
    """
    Split a 320x320 walk frame into:
      - upper: head + hooded raincoat + yellow belly peek (above boot cuff)
      - left_boot: boot in the left half (x < 168)
      - right_boot: boot in the right half (x >= 168)
    Using the raincoat's lowest plum pixel per column so the coat hem stays 100% crisp!
    """
    w, h = cell.size
    px = cell.load()

    # Compute per-column coat hem bottom Y (stop at yellow thigh bottom / boot cuff top)
    hem_y = [246] * w
    for x in range(w):
        last_plum = -1
        for y in range(140, 266):
            r, g, b, a = px[x, y]
            if a > 120 and r > 95 and (r - g) > 20:
                last_plum = y
        if last_plum > 0:
            hem_y[x] = last_plum + 3  # include dark ink outline of hem

    # Smooth hem_y across columns
    smoothed = hem_y[:]
    for x in range(2, w - 2):
        smoothed[x] = sum(hem_y[x - 2 : x + 3]) // 5

    upper = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    left_boot = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    right_boot = Image.new("RGBA", (w, h), (0, 0, 0, 0))

    upx = upper.load()
    lpx = left_boot.load()
    rpx = right_boot.load()

    # Find horizontal gap between the two boots around x=135..195
    col_counts = []
    for x in range(135, 195):
        cnt = sum(1 for y in range(258, 308) if px[x, y][3] > 60)
        col_counts.append((cnt, x))
    split_x = min(col_counts)[1]

    for y in range(h):
        for x in range(w):
            p = px[x, y]
            if p[3] == 0:
                continue
            if y <= smoothed[x]:
                upx[x, y] = p
            # Include 10px overlap of yellow thigh in boot layers (strictly below y=236 so sleeves/hands are never captured!)
            if y >= max(236, smoothed[x] - 10):
                if x < split_x:
                    lpx[x, y] = p
                else:
                    rpx[x, y] = p

    return upper, left_boot, right_boot


def shade_rgba(img: Image.Image, brightness: float) -> Image.Image:
    rgb = ImageEnhance.Brightness(img.convert("RGB")).enhance(brightness)
    out = rgb.convert("RGBA")
    out.putalpha(img.getchannel("A"))
    return out


def compose_opposite_frame(
    upper: Image.Image,
    far_boot_src: Image.Image,
    near_boot_src: Image.Image,
    far_dx: int,
    far_dy: int,
    near_dx: int,
    near_dy: int,
    upper_dy: int,
    upper_tilt_deg: float,
    far_rot_deg: float = 0.0,
    near_rot_deg: float = 0.0,
) -> Image.Image:
    w, h = upper.size
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))

    # 1. Far/background boot (shaded slightly darker for clear 3/4 depth)
    far_b = shade_rgba(far_boot_src, 0.88)
    if far_rot_deg != 0.0:
        far_b = far_b.rotate(far_rot_deg, resample=Image.Resampling.BICUBIC, center=(w // 2, 278))
    canvas.alpha_composite(far_b, (far_dx, far_dy))

    # 2. Upper body (raincoat hem cleanly overlaps top of both boots)
    up = upper
    if upper_tilt_deg != 0.0:
        up = up.rotate(upper_tilt_deg, resample=Image.Resampling.BICUBIC, center=(160, 210))
    canvas.alpha_composite(up, (0, upper_dy))

    # 3. Near/foreground boot (drawn in front of far leg, tucked cleanly under hem)
    near_b = near_boot_src
    if near_rot_deg != 0.0:
        near_b = near_b.rotate(near_rot_deg, resample=Image.Resampling.BICUBIC, center=(w // 2, 278))
    # Composite near boot under hem by pasting boot then re-compositing coat hem overlap
    # Actually: compose boots FIRST (far then near), then upper body ON TOP so hem always overlaps ankles!
    canvas2 = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    canvas2.alpha_composite(far_b, (far_dx, far_dy))
    canvas2.alpha_composite(near_b, (near_dx, near_dy))
    canvas2.alpha_composite(up, (0, upper_dy))
    return canvas2


def build_forward_arm_upper(u3: Image.Image, swing_deg: float) -> Image.Image:
    """
    Create an opposite-arm-swing upper body from Frame 3 (where the far arm is already tucked back):
    1. Extract the near/left plum sleeve + yellow hand from u3 with a soft shoulder blend.
    2. Cleanly erase the old hanging hand/outer sleeve contour on the base torso so no ghost hand remains.
    3. Rotate the near sleeve + hand forward around the shoulder pivot (116, 158) across the raincoat!
    """
    w, h = u3.size
    base = u3.copy()
    bpx = base.load()

    # Build sleeve mask covering the near/left hanging sleeve & hand in u3
    # Shoulder at ~(116, 156), cuff/hand at x=[84..122], y=[208..236]
    sleeve = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    mask = Image.new("L", (w, h), 0)
    mdraw = ImageDraw.Draw(mask)
    # Polygon tightly enclosing the near sleeve + hand in u3
    mdraw.polygon(
        [(102, 150), (130, 154), (126, 212), (120, 236), (84, 236), (80, 206), (88, 168)],
        fill=255,
    )
    # Soften only the top shoulder seam for seamless coat transition
    mask = mask.filter(ImageFilter.GaussianBlur(radius=1.5))
    mpx = mask.load()
    spx = sleeve.load()

    for y in range(145, 240):
        for x in range(74, 136):
            r, g, b, a = bpx[x, y]
            ma = mpx[x, y]
            if a > 0 and ma > 0:
                # Preserve crisp outline on sleeve/hand, soft feather near shoulder top
                out_a = a if y > 164 else int(a * (ma / 255.0))
                spx[x, y] = (r, g, b, out_a)

    # Cleanly remove the old hanging sleeve protrusion & yellow hand on the left of base torso
    # Back silhouette of the raincoat (without protruding arm) curves smoothly from (94,152) to (90,236)
    for y in range(152, 244):
        t = max(0.0, min(1.0, (y - 152) / 84.0))
        x_back = int(round(95 - t * 5))
        for x in range(0, 128):
            r, g, b, a = bpx[x, y]
            if a == 0:
                continue
            if x < x_back:
                bpx[x, y] = (0, 0, 0, 0)
            elif x <= x_back + 1 and y >= 162 and y <= 235:
                # Crisp hand-drawn charcoal back outline of the coat
                bpx[x, y] = (52, 42, 38, 255)
            elif y >= 198 and y <= 240 and x <= 122:
                # Plum raincoat has B >= G - 5 (pink-purple); yellow hand has G >> B
                is_plum = r > 100 and b >= g - 6 and (r - g) >= 15
                if not is_plum:
                    sr, sg, sb, sa = bpx[min(w - 1, x + 36), min(h - 1, y - 22)]
                    if sa > 180 and sr > 100 and sb >= sg - 6 and (sr - sg) >= 15:
                        bpx[x, y] = (sr, sg, sb, 255)
                    else:
                        bpx[x, y] = (164, 92, 120, 255)

    # Rotate near sleeve forward (positive CCW in Pillow rotates bottom-hanging arm to the RIGHT / forward!)
    swung = sleeve.rotate(swing_deg, resample=Image.Resampling.BICUBIC, center=(114, 158))

    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.alpha_composite(base)
    out.alpha_composite(swung, (5 if swing_deg > 25 else 2, 0))
    return out


def main() -> int:
    # Always start from the original raw sheet so this script is 100% idempotent
    raw = Image.open(DOCS_DUCK / "raw/sheet_walk.png").convert("RGBA")
    key_color = pipeline.sample_border_key_color(raw)
    raw_cells = pipeline.split_grid(raw, cols=3, rows=2)
    cleaned = [
        pipeline.keep_largest_component(
            pipeline.remove_chroma_background(c, key_color=key_color, tolerance=92.0)
        )
        for c in raw_cells[:3]
    ]
    base_frames = pipeline.normalize_and_ground_frames(cleaned, cell_size=320)
    f1, f2, f3 = base_frames[0], base_frames[1], base_frames[2]

    u1, l1, r1 = split_upper_and_boots(f1)
    u2, l2, r2 = split_upper_and_boots(f2)
    u3, l3, r3 = split_upper_and_boots(f3)

    # Build opposite-arm-swing uppers for Half B (near arm swings FORWARD, far arm tucked BACK)
    u4 = build_forward_arm_upper(u3, swing_deg=42.0)
    u5 = build_forward_arm_upper(u3, swing_deg=22.0)
    u6 = u3

    # Half A (Frames 1-3): Far/Right boot forward + Far/Right arm forward, Near/Left arm back
    # Half B (Frames 4-6): Near/Left boot forward + Near/Left arm forward, Far/Right arm tucked back!
    f4 = compose_opposite_frame(
        upper=u4,
        far_boot_src=l1,       # background (far) boot pushing off behind
        near_boot_src=r1,      # foreground (near) boot stepping clearly forward
        far_dx=18,
        far_dy=-9,
        near_dx=-22,
        near_dy=-1,
        upper_dy=1,
        upper_tilt_deg=-2.4,
        far_rot_deg=-7.0,
        near_rot_deg=3.0,
    )

    f5 = compose_opposite_frame(
        upper=u5,
        far_boot_src=l2,       # background boot lifting off behind
        near_boot_src=r2,      # foreground boot planted flat taking weight
        far_dx=22,
        far_dy=-10,
        near_dx=-24,
        near_dy=-1,
        upper_dy=2,
        upper_tilt_deg=-1.6,
        far_rot_deg=-11.0,
        near_rot_deg=0.0,
    )

    f6 = compose_opposite_frame(
        upper=u6,
        far_boot_src=l3,       # background boot swinging forward under rear hem
        near_boot_src=r3,      # foreground boot planted in mid-pass
        far_dx=14,
        far_dy=-9,
        near_dx=-22,
        near_dy=-2,
        upper_dy=-1,
        upper_tilt_deg=-0.8,
    )

    all_frames = pipeline.normalize_and_ground_frames([f1, f2, f3, f4, f5, f6], cell_size=320)

    out_png = PROCESSED / "duck_walk_f6_320x320.png"
    out_webp = OUT_ASSETS / "duck_walk_f6_320x320.webp"
    meta = pipeline.pack_atlas(all_frames, out_png=out_png, out_webp=out_webp)
    pipeline.export_qa_artifacts(all_frames, action_name="walk", fps=9, qa_dir=QA)

    # Update manifest.json walk entry
    manifest_path = OUT_ASSETS / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["actions"]["walk"].update(meta)
    manifest["totalWebpBytes"] = sum(a["webpBytes"] for a in manifest["actions"].values())
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"[OK] Alternating 6-frame walk packed: {meta['webpBytes']/1024:.1f} KiB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
