#!/usr/bin/env python3
"""Offline Godot reading illustrations from the existing production stage.
Only scenes with faithful existing props are authored here. No generation API.
  python scripts/render-reading-covers.py --stage path/to/godot-stage-preview --chromium /path/to/chromium
"""
import argparse
import importlib.util
import json
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web-spa/public/images/picture-english/godot-covers"
spec = importlib.util.spec_from_file_location("theater_covers", ROOT / "scripts/render-theater-covers.py")
renderer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(renderer)

def render(args):
    scenes = json.loads(subprocess.check_output(["node", "scripts/theater-cover-directives.mjs"], cwd=ROOT))
    # Birthday gift: open box from current daily set, surprised duck and curious cat.
    light = scenes["parcel-delivery"]
    surprised = scenes["lost-suitcase"]
    light.update({key: surprised[key] for key in ("duckPose", "duckSheet")})
    light["cueSheets"].update(surprised["cueSheets"])
    # Café payment: same cup, café, and bill from the theater's actual props.
    pay = scenes["cafe-order"]
    pay["props"]["billOnTable"] = True
    pay["propUrls"]["bill"] = "/images/duck-theater-v2/prop_bill.webp"
    directives = {"light": light, "pay-for": pay}
    for slug, directive in directives.items():
        directive["episodeId"] = directive["beatId"] = f"reading-{slug}"
    renderer.render(args, directives=directives, output=OUT, crop=(89, 96, 551, 356), size=(640, 360))
    # The existing star texture makes the gift's star projector explicit.
    # Composite the texture at native scale, with a soft lighting layer, not an AI image edit.
    path = OUT / "light.webp"
    base = Image.open(path).convert("RGBA")
    glow = Image.new("RGBA", base.size)
    draw = ImageDraw.Draw(glow)
    draw.ellipse((258, 126, 382, 324), fill=(255, 218, 105, 70))
    base = Image.alpha_composite(base, glow.filter(ImageFilter.GaussianBlur(28)))
    star = Image.open(ROOT / "web-spa/public/images/picture-english/duck-props/prop_star.webp").convert("RGBA")
    for x, y, size in [(306, 220, 15), (337, 196, 22), (278, 173, 17), (345, 145, 17), (305, 115, 25), (384, 102, 13)]:
        asset = star.copy()
        asset.thumbnail((size, size), Image.Resampling.LANCZOS)
        base.alpha_composite(asset, (x, y))
    base.convert("RGB").save(path, format="WEBP", quality=82, method=6)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage", type=Path, required=True)
    parser.add_argument("--chromium")
    parser.set_defaults(only=None)
    render(parser.parse_args())
