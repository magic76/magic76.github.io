#!/usr/bin/env python3
"""
Process 2x2 Koolo watercolor prop sheet into transparent WebP props
plus front/back split layers for the open cardboard box (so Koolo Duck
can stand cleanly INSIDE the box with front flaps overlapping).
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import shutil
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
RAW_SRC = Path("/sdcard/Pictures/1798290952148.jpg")
RAW_DST = ROOT / "docs/game-art/koolo-duck/raw/sheet_props_2x2.png"
OUT_PROPS = ROOT / "web-spa/public/images/picture-english/duck-props"
QA_DIR = ROOT / "docs/game-art/koolo-duck/qa"

spec = importlib.util.spec_from_file_location("pipeline", Path(__file__).resolve().parent / "duck-asset-pipeline.py")
pipeline = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pipeline)


def save_webp(img: Image.Image, out_webp: Path, quality: int = 86) -> int:
    out_webp.parent.mkdir(parents=True, exist_ok=True)
    cwebp = shutil.which("cwebp")
    if cwebp:
        tmp_png = out_webp.with_suffix(".tmp.png")
        img.save(tmp_png, format="PNG")
        subprocess.run(
            [cwebp, "-quiet", "-q", str(quality), "-alpha_q", "95", "-m", "6", str(tmp_png), "-o", str(out_webp)],
            check=True,
        )
        tmp_png.unlink(missing_ok=True)
    else:
        img.save(out_webp, format="WEBP", quality=quality, method=6)
    return out_webp.stat().st_size


def fit_square(img: Image.Image, size: int, pad: int = 10) -> Image.Image:
    bb = pipeline.alpha_bbox(img)
    if bb is None:
        return Image.new("RGBA", (size, size), (0, 0, 0, 0))
    crop = img.crop(bb)
    cw, ch = crop.size
    avail = size - pad * 2
    scale = min(avail / cw, avail / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    # Anchor bottom-center so props sit cleanly on the desk/floor line
    canvas.alpha_composite(resized, ((size - nw) // 2, size - pad - nh))
    return canvas


def split_box_front_back(box_256: Image.Image) -> tuple[Image.Image, Image.Image]:
    """
    Split the 256x256 open cardboard box cleanly along its front V-shaped opening rim:
    - box_back: back flaps + dark inner back walls (drawn BEHIND duck)
    - box_front: front flaps + front outer walls (drawn IN FRONT OF duck when duck is IN box)
    """
    w, h = box_256.size
    px = box_256.load()
    back = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    front = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    bpx = back.load()
    fpx = front.load()

    # In the fitted 256x256 open box, the front V-rim runs from left corner (14, 108)
    # down to the front-center notch (128, 134), and up to right corner (242, 108).
    cx = w * 0.505
    for y in range(h):
        for x in range(w):
            p = px[x, y]
            if p[3] == 0:
                continue
            # Piecewise V-line separating inner back cavity from front flaps & front walls
            if x <= cx:
                t = max(0.0, min(1.0, (x - 18.0) / (cx - 18.0)))
                split_y = 98.0 + t * 36.0
            else:
                t = max(0.0, min(1.0, (x - cx) / (238.0 - cx)))
                split_y = 134.0 - t * 36.0

            if y < split_y:
                bpx[x, y] = p
            else:
                fpx[x, y] = p

    return back, front


def main() -> int:
    if RAW_SRC.exists():
        RAW_DST.parent.mkdir(parents=True, exist_ok=True)
        Image.open(RAW_SRC).save(RAW_DST, format="PNG")

    raw = Image.open(RAW_DST).convert("RGBA")
    key_color = pipeline.sample_border_key_color(raw)
    cells = pipeline.split_grid(raw, cols=2, rows=2, trim_margin=8)

    specs = [
        ("box", cells[0], 256),
        ("coffee", cells[1], 160),
        ("book", cells[2], 160),
        ("key", cells[3], 160),
    ]

    manifest: dict[str, dict] = {}
    fitted: dict[str, Image.Image] = {}
    total_bytes = 0

    for name, cell, sz in specs:
        matted = pipeline.remove_chroma_background(cell, key_color=key_color, tolerance=92.0)
        matted = pipeline.keep_largest_component(matted, min_ratio=0.01)
        sq = fit_square(matted, size=sz, pad=10)
        fitted[name] = sq
        out_path = OUT_PROPS / f"prop_{name}.webp"
        b = save_webp(sq, out_path)
        total_bytes += b
        manifest[name] = {
            "file": out_path.name,
            "size": sz,
            "bytes": b,
            "sha256": hashlib.sha256(out_path.read_bytes()).hexdigest(),
        }
        print(f"[OK] {name}: {sz}x{sz} webp={b/1024:.1f} KiB")

    # Split box into back & front layers for true "in the box" depth!
    box_back, box_front = split_box_front_back(fitted["box"])
    for layer_name, layer_img in [("box_back", box_back), ("box_front", box_front)]:
        out_path = OUT_PROPS / f"prop_{layer_name}.webp"
        b = save_webp(layer_img, out_path)
        total_bytes += b
        manifest[layer_name] = {
            "file": out_path.name,
            "size": 256,
            "bytes": b,
            "sha256": hashlib.sha256(out_path.read_bytes()).hexdigest(),
        }
        print(f"[OK] {layer_name}: 256x256 webp={b/1024:.1f} KiB")

    (OUT_PROPS / "manifest.json").write_text(
        json.dumps({"totalBytes": total_bytes, "props": manifest}, indent=2) + "\n",
        encoding="utf-8",
    )

    # Export QA contact sheet including a live "duck IN the box" composite test!
    QA_DIR.mkdir(parents=True, exist_ok=True)
    qa = Image.new("RGBA", (800, 320), (251, 246, 235, 255))
    draw = ImageDraw.Draw(qa)

    # Show 4 props on left
    qa.alpha_composite(fitted["box"].resize((150, 150), Image.Resampling.LANCZOS), (12, 16))
    qa.alpha_composite(fitted["coffee"].resize((120, 120), Image.Resampling.LANCZOS), (175, 34))
    qa.alpha_composite(fitted["book"].resize((120, 120), Image.Resampling.LANCZOS), (24, 175))
    qa.alpha_composite(fitted["key"].resize((120, 120), Image.Resampling.LANCZOS), (175, 175))
    draw.text((14, 4), "box / coffee / book / key", fill=(85, 65, 52, 255))

    # Show live "duck IN the box" & "duck ON the box" test on right
    duck_idle = Image.open(ROOT / "web-spa/public/images/picture-english/duck-sprites/duck_idle_f6_320x320.webp").convert("RGBA").crop((0, 0, 320, 320))
    duck_sm = duck_idle.resize((165, 165), Image.Resampling.LANCZOS)
    b_back = box_back.resize((190, 190), Image.Resampling.LANCZOS)
    b_front = box_front.resize((190, 190), Image.Resampling.LANCZOS)

    # IN THE BOX (box_back -> duck -> box_front)
    qa.alpha_composite(b_back, (345, 115))
    qa.alpha_composite(duck_sm, (358, 86))
    qa.alpha_composite(b_front, (345, 115))
    draw.text((385, 20), "TEST: in the box", fill=(85, 65, 52, 255))

    # ON THE BOX (box -> duck on top)
    qa.alpha_composite(fitted["box"].resize((180, 180), Image.Resampling.LANCZOS), (575, 130))
    qa.alpha_composite(duck_sm, (582, 24))
    draw.text((610, 8), "TEST: on the box", fill=(85, 65, 52, 255))

    qa.convert("RGB").save(QA_DIR / "props_qa_contact.png", optimize=True)
    print(f"[DONE] Props total: {total_bytes/1024:.1f} KiB, QA saved to props_qa_contact.png")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
