#!/usr/bin/env python3
"""Generate homepage and feature-page WebP variants; never alter originals.

Run from the repository root: python3 scripts/generate-home-image-variants.py
Uses the same Pillow dependency as shorts-encode-webp.py.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
mode = parser.add_mutually_exclusive_group()
mode.add_argument("--shorts-only", action="store_true")
mode.add_argument("--features-only", action="store_true")
parser.add_argument("--shorts-dir", type=Path, default=ROOT / "features/teacher/shorts")
args = parser.parse_args()

def atomic_write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.is_file() and path.read_bytes() == data:
        return
    temp = path.with_name(path.name + ".tmp")
    try:
        temp.write_bytes(data)
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)

def resize(source, target, width, expected_size, reuse=False, *, additional_sizes=()):
    height = round(expected_size[1] * width / expected_size[0])
    if reuse and target.is_file():
        try:
            with Image.open(target) as image:
                image.load()
                if image.format == "WEBP" and image.size == (width, height):
                    return
        except (OSError, ValueError):
            pass
    from io import BytesIO
    with Image.open(source) as original:
        original.load()
        if original.format != "WEBP" or original.size not in (expected_size, *additional_sizes):
            raise ValueError(f"Unexpected original format/dimensions: {source}")
        image = ImageOps.exif_transpose(original)
        if image.size != original.size:
            raise ValueError(f"Unexpected original orientation: {source}")
        image = image.convert("RGB").resize((width, height), Image.Resampling.LANCZOS)
        data = BytesIO()
        image.save(data, "WEBP", quality=76, method=5)
    encoded = data.getvalue()
    with Image.open(BytesIO(encoded)) as check:
        check.load()
        if check.format != "WEBP" or check.size != (width, height):
            raise ValueError(f"Invalid generated WebP: {target}")
    if len(encoded) >= source.stat().st_size:
        raise ValueError(f"Thumbnail not smaller than original: {source}")
    atomic_write(target, encoded)

if args.features_only:
    for friend in ("zoe", "noah", "yuna"):
        original = ROOT / "assets/friends" / f"crew_friend_{friend}.webp"
        resize(original, original.with_name(original.stem + "-400.webp"), 400, (1024, 1024))
    print("Prepared 3 feature-page 400px friend variants.")
    raise SystemExit(0)

if not args.shorts_only:
    identity = json.loads((ROOT / "content/character-identities/manifest.json").read_text())
    friends = [entry["id"] for entry in identity["characters"] if entry["role"] == "friend"]
    if len(friends) != 16 or len(set(friends)) != 16 or any(not re.fullmatch(r"[a-z]+", friend) for friend in friends):
        raise ValueError("Unexpected canonical friend roster; review before generating")
    for friend in friends:
        original = ROOT / "assets/friends" / f"crew_friend_{friend}.webp"
        resize(original, original.with_name(original.stem + "-192.webp"), 192, (1024, 1024))
    print(f"Prepared {len(friends)} canonical 192px friend variants.")

# Only published, fingerprinted media is eligible. Full-size URLs and JSON feeds
# are unchanged, and future approved-but-unpublished photos remain private.
directory = args.shorts_dir.resolve()
thumbs = directory / "thumbnails"
hashes = []
for source in sorted((directory / "media").glob("*.webp")):
    if not re.fullmatch(r"[a-f0-9]{24}", source.stem):
        continue
    if hashlib.sha256(source.read_bytes()).hexdigest()[:24] != source.stem:
        raise ValueError(f"Published media digest mismatch: {source}")
    # Published media includes both canonical and earlier 3:4 WebP sizes.
    resize(source, thumbs / source.name, 320, (900, 1200), reuse=True,
           additional_sizes=((1086, 1448),))
    hashes.append(source.stem)
atomic_write(thumbs / "index.json", (json.dumps(hashes, separators=(",", ":")) + "\n").encode())
print(f"Prepared {len(hashes)} published 320px Shorts variants.")
