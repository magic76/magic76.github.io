#!/usr/bin/env python3
"""
Koolo 2D Game Asset Pipeline
----------------------------
Reusable sprite sheet processor supporting:
  1. Video-to-Frames extraction (via ffmpeg when installed; Higgsfield Stage 4-5)
  2. AI Grid Sprite Sheet splitting (e.g., 3x2 / 4x2 Nano Banana / Gemini sheets)
  3. Flood-fill + HSV/RGB Chroma-Key background removal with green spill suppression
  4. Per-frame noise cleanup + Union Bounding Box + Bottom-Center Foot Grounding
  5. Near-square WebP/PNG Atlas packing (<= 4096px) + JSON metadata manifest
  6. Visual QA outputs: contact sheet on warm parchment + animated GIF / WebP preview

Zero paid dependencies: runs on Python 3 + Pillow (with optional ffmpeg / cwebp / img2webp).
"""

from __future__ import annotations

import argparse
import collections
import hashlib
import json
import math
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFilter


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def sample_border_key_color(img: Image.Image) -> tuple[int, int, int]:
    """Sample median RGB of the 4 corners and outer border to detect key background color."""
    rgb = img.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    samples: list[tuple[int, int, int]] = []
    step_x = max(1, w // 32)
    step_y = max(1, h // 32)
    for x in range(0, w, step_x):
        samples.append(px[x, 0])
        samples.append(px[x, h - 1])
    for y in range(0, h, step_y):
        samples.append(px[0, y])
        samples.append(px[w - 1, y])
    rs = sorted(c[0] for c in samples)
    gs = sorted(c[1] for c in samples)
    bs = sorted(c[2] for c in samples)
    mid = len(samples) // 2
    return (rs[mid], gs[mid], bs[mid])


def is_green_chroma(r: int, g: int, b: int, key: tuple[int, int, int], tol: float) -> bool:
    """Detect chroma-key green pixels robustly while protecting yellow/orange/plum/slate."""
    # Distance to sampled key color
    dr = r - key[0]
    dg = g - key[1]
    db = b - key[2]
    dist = math.sqrt(dr * dr + dg * dg + db * db)
    if dist < tol:
        return True
    # Also catch bright green-dominant pixels (g significantly higher than max(r, b))
    # Yellow duck has r ~ g and low b, so g - r is near 0 or negative for yellow!
    green_excess = g - max(r, b)
    if g > 110 and green_excess > 34 and (g - r) > 38:
        return True
    return False


def remove_chroma_background(
    img: Image.Image,
    key_color: tuple[int, int, int] | None = None,
    tolerance: float = 92.0,
) -> Image.Image:
    """
    Flood-fill chroma-key removal from image borders + soft edge feathering + green spill suppression.
    Protects interior character colors while producing clean anti-aliased alpha edges.
    """
    rgba = img.convert("RGBA")
    w, h = rgba.size
    if key_color is None:
        key_color = sample_border_key_color(rgba)

    px = rgba.load()
    visited = bytearray(w * h)
    bg_mask = bytearray(w * h)
    q: collections.deque[tuple[int, int]] = collections.deque()

    def seed(x: int, y: int) -> None:
        idx = y * w + x
        if visited[idx]:
            return
        r, g, b, a = px[x, y]
        if a == 0 or is_green_chroma(r, g, b, key_color, tolerance):
            visited[idx] = 1
            bg_mask[idx] = 1
            q.append((x, y))

    # Seed from all 4 edges
    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)

    # 4-connected BFS flood fill
    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, a = px[nx, ny]
                    if a == 0 or is_green_chroma(r, g, b, key_color, tolerance):
                        visited[idx] = 1
                        bg_mask[idx] = 1
                        q.append((nx, ny))

    # Also remove enclosed chroma-green holes (e.g., between legs or under arms)
    # where pixel is unmistakably neon green (strict threshold)
    for y in range(h):
        row_off = y * w
        for x in range(w):
            idx = row_off + x
            if bg_mask[idx]:
                continue
            r, g, b, a = px[x, y]
            if g > 140 and (g - max(r, b)) > 55 and (g - r) > 60:
                bg_mask[idx] = 1

    # Apply alpha + boundary green spill suppression
    for y in range(h):
        row_off = y * w
        for x in range(w):
            idx = row_off + x
            if bg_mask[idx]:
                px[x, y] = (0, 0, 0, 0)
                continue

            # Check if within 2px of background for soft edge + despill
            near_bg = False
            for dy in (-1, 0, 1):
                ny = y + dy
                if ny < 0 or ny >= h:
                    continue
                noff = ny * w
                for dx in (-1, 0, 1):
                    nx = x + dx
                    if 0 <= nx < w and bg_mask[noff + nx]:
                        near_bg = True
                        break
                if near_bg:
                    break

            r, g, b, a = px[x, y]
            green_excess = g - max(r, b)
            if near_bg:
                # Suppress green fringe on outline/edge pixels
                if green_excess > 12:
                    # Soft alpha ramp for blended green edge pixels
                    alpha_scale = max(0.0, min(1.0, 1.0 - (green_excess - 12) / 48.0))
                    new_a = int(round(a * alpha_scale))
                    # Despill green channel
                    new_g = min(g, int((r + b) * 0.52))
                    px[x, y] = (r, new_g, b, new_a)
                elif g > r and g > b:
                    new_g = min(g, max(r, b))
                    px[x, y] = (r, new_g, b, a)
            elif green_excess > 26 and (g - r) > 28:
                # Subtle interior spill clamp near outlines
                new_g = min(g, int(max(r, b) + 10))
                px[x, y] = (r, new_g, b, a)

    return rgba


def keep_largest_component(img: Image.Image, min_ratio: float = 0.015) -> Image.Image:
    """Remove stray floating speckle artifacts while preserving main character and close detached strokes."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    visited = bytearray(w * h)
    components: list[list[int]] = []

    for y in range(h):
        row_off = y * w
        for x in range(w):
            idx = row_off + x
            if visited[idx] or px[x, y][3] < 24:
                continue
            comp: list[int] = []
            q: collections.deque[tuple[int, int]] = collections.deque([(x, y)])
            visited[idx] = 1
            while q:
                cx, cy = q.popleft()
                comp.append(cy * w + cx)
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if not visited[nidx] and px[nx, ny][3] >= 24:
                            visited[nidx] = 1
                            q.append((nx, ny))
            components.append(comp)

    if not components:
        return rgba

    max_size = max(len(c) for c in components)
    threshold = max(32, int(max_size * min_ratio))
    for comp in components:
        if len(comp) < threshold:
            for idx in comp:
                px[idx % w, idx // w] = (0, 0, 0, 0)
    return rgba


def alpha_bbox(img: Image.Image, alpha_threshold: int = 24) -> tuple[int, int, int, int] | None:
    """Return tight (left, top, right, bottom) bounding box of pixels with alpha >= threshold."""
    alpha = img.getchannel("A")
    mask = alpha.point(lambda a: 255 if a >= alpha_threshold else 0)
    return mask.getbbox()


def foot_center_x(img: Image.Image, bbox: tuple[int, int, int, int]) -> float:
    """Compute horizontal center-of-mass of the bottom 25% of the character (boot contact zone)."""
    l, t, r, b = bbox
    foot_top = max(t, b - max(8, int((b - t) * 0.25)))
    alpha = img.getchannel("A")
    px = alpha.load()
    total_w = 0.0
    weighted_x = 0.0
    for y in range(foot_top, b):
        for x in range(l, r):
            a = px[x, y]
            if a >= 32:
                total_w += a
                weighted_x += x * a
    if total_w > 0:
        return weighted_x / total_w
    return (l + r) / 2.0


def split_grid(img: Image.Image, cols: int, rows: int, trim_margin: int = 4) -> list[Image.Image]:
    """Split a uniform cols x rows sprite sheet into individual cell images."""
    w, h = img.size
    cell_w = w / cols
    cell_h = h / rows
    frames: list[Image.Image] = []
    for row in range(rows):
        for col in range(cols):
            x0 = int(round(col * cell_w)) + trim_margin
            y0 = int(round(row * cell_h)) + trim_margin
            x1 = int(round((col + 1) * cell_w)) - trim_margin
            y1 = int(round((row + 1) * cell_h)) - trim_margin
            frames.append(img.crop((max(0, x0), max(0, y0), min(w, x1), min(h, y1))))
    return frames


def normalize_and_ground_frames(
    frames: list[Image.Image],
    cell_size: int = 320,
    bottom_pad: int = 12,
    top_pad: int = 12,
    side_pad: int = 16,
    scale_mode: str = "uniform_union",
    scale_factor: float = 1.0,
) -> list[Image.Image]:
    """
    Align all frames to a single union bounding box and consistent bottom-center ground line.
    Prevents jitter, size popping, or foot teleportation during animation playback.
    """
    cropped: list[tuple[Image.Image, tuple[int, int, int, int], float]] = []
    max_w = 1
    max_h = 1

    for f in frames:
        bb = alpha_bbox(f)
        if bb is None:
            continue
        l, t, r, b = bb
        fcx = foot_center_x(f, bb) - l
        crop = f.crop(bb)
        cw, ch = crop.size
        max_w = max(max_w, cw)
        max_h = max(max_h, ch)
        cropped.append((crop, (l, t, r, b), fcx))

    if not cropped:
        raise ValueError("No non-transparent character pixels found in frames.")

    # Compute uniform scale across the entire action so the duck never grows/shrinks arbitrarily
    avail_w = cell_size - side_pad * 2
    avail_h = cell_size - top_pad - bottom_pad
    uniform_scale = min(avail_w / max_w, avail_h / max_h) * scale_factor

    normalized: list[Image.Image] = []
    ground_y = cell_size - bottom_pad
    center_x = cell_size / 2.0

    for crop, _bb, fcx in cropped:
        cw, ch = crop.size
        scale = uniform_scale
        if scale_mode == "per_frame_height":
            scale = min(avail_w / cw, avail_h / ch)
        new_w = max(1, int(round(cw * scale)))
        new_h = max(1, int(round(ch * scale)))
        resized = crop.resize((new_w, new_h), Image.Resampling.LANCZOS)

        # Anchor bottom-center using foot center-of-mass (clamped so sprite stays inside cell)
        scaled_fcx = fcx * scale
        paste_x = int(round(center_x - scaled_fcx))
        paste_x = max(side_pad // 2, min(cell_size - new_w - side_pad // 2, paste_x))
        paste_y = ground_y - new_h

        canvas = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
        canvas.alpha_composite(resized, (paste_x, paste_y))
        normalized.append(canvas)

    return normalized


def pack_atlas(
    frames: list[Image.Image],
    out_png: Path,
    out_webp: Path,
    webp_quality: int = 86,
) -> dict[str, Any]:
    """Pack uniform frames into a near-square GPU-friendly spritesheet (<= 4096px)."""
    count = len(frames)
    if count == 0:
        raise ValueError("Cannot pack empty frame list.")
    cell_w, cell_h = frames[0].size
    cols = math.ceil(math.sqrt(count))
    rows = math.ceil(count / cols)

    sheet_w = cols * cell_w
    sheet_h = rows * cell_h
    if sheet_w > 4096 or sheet_h > 4096:
        raise ValueError(f"Spritesheet {sheet_w}x{sheet_h} exceeds 4096px GPU texture cap.")

    atlas = Image.new("RGBA", (sheet_w, sheet_h), (0, 0, 0, 0))
    for i, frame in enumerate(frames):
        col = i % cols
        row = i // cols
        atlas.alpha_composite(frame, (col * cell_w, row * cell_h))

    out_png.parent.mkdir(parents=True, exist_ok=True)
    out_webp.parent.mkdir(parents=True, exist_ok=True)

    atlas.save(out_png, format="PNG", optimize=True)

    # Prefer native cwebp if available for best size/alpha quality, fallback to Pillow WebP
    cwebp = shutil.which("cwebp")
    if cwebp:
        subprocess.run(
            [cwebp, "-quiet", "-q", str(webp_quality), "-alpha_q", "95", "-m", "6", str(out_png), "-o", str(out_webp)],
            check=True,
        )
    else:
        atlas.save(out_webp, format="WEBP", quality=webp_quality, method=6)

    return {
        "frames": count,
        "cols": cols,
        "rows": rows,
        "cellW": cell_w,
        "cellH": cell_h,
        "sheetW": sheet_w,
        "sheetH": sheet_h,
        "pngBytes": out_png.stat().st_size,
        "webpBytes": out_webp.stat().st_size,
        "webpSha256": sha256_file(out_webp),
    }


def export_qa_artifacts(
    frames: list[Image.Image],
    action_name: str,
    fps: int,
    qa_dir: Path,
) -> None:
    """Export warm-parchment contact sheet PNG and animated GIF + WebP preview for visual QA."""
    qa_dir.mkdir(parents=True, exist_ok=True)
    count = len(frames)
    cell_w, cell_h = frames[0].size
    cols = min(count, 3)
    rows = math.ceil(count / cols)

    # Contact sheet on Koolo parchment with ground baseline indicator
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (251, 246, 235, 255))
    draw = ImageDraw.Draw(sheet)
    for i, frame in enumerate(frames):
        c = i % cols
        r = i // cols
        x0 = c * cell_w
        y0 = r * cell_h
        # Subtle ground line at bottom_pad = 12
        gy = y0 + cell_h - 12
        draw.line([(x0 + 16, gy), (x0 + cell_w - 16, gy)], fill=(215, 200, 178, 255), width=2)
        draw.rectangle([x0, y0, x0 + cell_w - 1, y0 + cell_h - 1], outline=(232, 222, 205, 255), width=1)
        sheet.alpha_composite(frame, (x0, y0))
        draw.text((x0 + 8, y0 + 6), f"{action_name} #{i + 1}", fill=(95, 78, 66, 255))

    sheet.convert("RGB").save(qa_dir / f"{action_name}_qa_contact.png", optimize=True)

    # Animated GIF on warm parchment background (universally inspectable)
    gif_frames = []
    for frame in frames:
        bg = Image.new("RGBA", frame.size, (251, 246, 235, 255))
        bg.alpha_composite(frame)
        gif_frames.append(bg.convert("P", palette=Image.Palette.ADAPTIVE, colors=255))
    duration_ms = max(40, int(round(1000 / fps)))
    gif_frames[0].save(
        qa_dir / f"{action_name}_preview.gif",
        save_all=True,
        append_images=gif_frames[1:],
        duration=duration_ms,
        loop=0,
        optimize=True,
    )

    # Animated WebP via img2webp if installed
    img2webp = shutil.which("img2webp")
    if img2webp:
        tmp_dir = qa_dir / f"_tmp_{action_name}"
        tmp_dir.mkdir(exist_ok=True)
        cmd = [img2webp, "-loop", "0"]
        for i, frame in enumerate(frames):
            bg = Image.new("RGBA", frame.size, (251, 246, 235, 255))
            bg.alpha_composite(frame)
            fp = tmp_dir / f"f{i:02d}.png"
            bg.save(fp)
            cmd.extend(["-d", str(duration_ms), "-q", "85", str(fp)])
        cmd.extend(["-o", str(qa_dir / f"{action_name}_preview.webp")])
        subprocess.run(cmd, check=True)
        shutil.rmtree(tmp_dir, ignore_errors=True)


def extract_video_frames(video_path: Path, out_dir: Path, frame_count: int, loop: bool) -> list[Image.Image]:
    """Higgsfield Stage 4-5 compatible video frame extractor (requires ffmpeg)."""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError(
            "ffmpeg is not installed in this environment. Use process-grid mode for AI sprite sheets, "
            "or install ffmpeg to run extract-video mode."
        )
    out_dir.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [ffmpeg, "-y", "-i", str(video_path), "-vsync", "0", str(out_dir / "%04d.png")],
        check=True,
    )
    all_pngs = sorted(out_dir.glob("*.png"))
    total = len(all_pngs)
    if total == 0:
        raise RuntimeError("ffmpeg extracted 0 frames.")

    # Evenly spaced indices always including first and last
    if frame_count >= total:
        indices = list(range(total))
    else:
        indices = sorted({round(i * (total - 1) / (frame_count - 1)) for i in range(frame_count)})

    # Drop duplicate last frame for seamless loops (Higgsfield Stage 7)
    if loop and len(indices) > 2:
        indices = indices[:-1]

    return [Image.open(all_pngs[i]).convert("RGBA") for i in indices]


def process_action(
    input_path: Path,
    action_name: str,
    cols: int,
    rows: int,
    cell_size: int,
    fps: int,
    loop: bool,
    out_assets_dir: Path,
    archive_dir: Path,
    qa_dir: Path,
    tolerance: float,
    scale_factor: float = 1.0,
) -> dict[str, Any]:
    raw = Image.open(input_path).convert("RGBA")
    key_color = sample_border_key_color(raw)
    raw_cells = split_grid(raw, cols=cols, rows=rows)

    cleaned: list[Image.Image] = []
    for cell in raw_cells:
        matted = remove_chroma_background(cell, key_color=key_color, tolerance=tolerance)
        matted = keep_largest_component(matted)
        cleaned.append(matted)

    normalized = normalize_and_ground_frames(cleaned, cell_size=cell_size, scale_factor=scale_factor)

    atlas_name = f"duck_{action_name}_f{len(normalized)}_{cell_size}x{cell_size}"
    out_png = archive_dir / f"{atlas_name}.png"
    out_webp = out_assets_dir / f"{atlas_name}.webp"

    meta = pack_atlas(normalized, out_png=out_png, out_webp=out_webp)
    export_qa_artifacts(normalized, action_name=action_name, fps=fps, qa_dir=qa_dir)

    meta.update(
        {
            "action": action_name,
            "file": out_webp.name,
            "fps": fps,
            "loop": loop,
            "anchorX": 0.5,
            "anchorY": round((cell_size - 12) / cell_size, 4),
            "sourceFile": str(input_path.name),
            "detectedKeyRgb": list(key_color),
        }
    )
    return meta


def main() -> int:
    parser = argparse.ArgumentParser(description="Koolo 2D Game Asset Pipeline")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_batch = sub.add_parser("batch-config", help="Process all actions defined in a pipeline JSON config")
    p_batch.add_argument("--config", required=True, type=Path, help="Path to pipeline config JSON")

    p_grid = sub.add_parser("process-grid", help="Process a single AI sprite sheet grid")
    p_grid.add_argument("--input", required=True, type=Path)
    p_grid.add_argument("--action", required=True)
    p_grid.add_argument("--cols", type=int, default=3)
    p_grid.add_argument("--rows", type=int, default=2)
    p_grid.add_argument("--cell-size", type=int, default=320)
    p_grid.add_argument("--fps", type=int, default=7)
    p_grid.add_argument("--once", action="store_true")
    p_grid.add_argument("--tolerance", type=float, default=92.0)
    p_grid.add_argument("--scale-factor", type=float, default=1.0)
    p_grid.add_argument("--out-assets", required=True, type=Path)
    p_grid.add_argument("--archive-dir", required=True, type=Path)
    p_grid.add_argument("--qa-dir", required=True, type=Path)

    args = parser.parse_args()

    if args.cmd == "process-grid":
        meta = process_action(
            input_path=args.input,
            action_name=args.action,
            cols=args.cols,
            rows=args.rows,
            cell_size=args.cell_size,
            fps=args.fps,
            loop=not args.once,
            out_assets_dir=args.out_assets,
            archive_dir=args.archive_dir,
            qa_dir=args.qa_dir,
            tolerance=args.tolerance,
            scale_factor=args.scale_factor,
        )
        print(json.dumps(meta, indent=2))
        return 0

    if args.cmd == "batch-config":
        cfg_path: Path = args.config.resolve()
        cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
        base = cfg_path.parent
        out_assets = (base / cfg["outAssetsDir"]).resolve()
        archive_dir = (base / cfg["archiveDir"]).resolve()
        qa_dir = (base / cfg["qaDir"]).resolve()
        out_assets.mkdir(parents=True, exist_ok=True)

        actions_meta: dict[str, Any] = {}
        total_webp_bytes = 0
        for item in cfg["actions"]:
            in_path = (base / item["input"]).resolve()
            if not in_path.exists():
                print(f"[SKIP] Missing raw sheet: {in_path}", file=sys.stderr)
                continue
            meta = process_action(
                input_path=in_path,
                action_name=item["name"],
                cols=item.get("cols", 3),
                rows=item.get("rows", 2),
                cell_size=item.get("cellSize", cfg.get("defaultCellSize", 320)),
                fps=item.get("fps", 7),
                loop=item.get("loop", True),
                out_assets_dir=out_assets,
                archive_dir=archive_dir,
                qa_dir=qa_dir,
                tolerance=item.get("tolerance", cfg.get("defaultTolerance", 92.0)),
                scale_factor=item.get("scaleFactor", 1.0),
            )
            actions_meta[item["name"]] = meta
            total_webp_bytes += meta["webpBytes"]
            print(
                f"[OK] {item['name']}: {meta['frames']}f {meta['cellW']}x{meta['cellH']} "
                f"grid={meta['cols']}x{meta['rows']} webp={meta['webpBytes']/1024:.1f} KiB"
            )

        manifest = {
            "character": cfg["character"],
            "version": cfg.get("version", "1.0.0"),
            "initialActions": cfg.get("initialActions", ["idle", "blink"]),
            "totalWebpBytes": total_webp_bytes,
            "actions": actions_meta,
        }
        manifest_path = out_assets / "manifest.json"
        manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"[DONE] Manifest written to {manifest_path} (total WebP: {total_webp_bytes/1024:.1f} KiB)")
        return 0

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
