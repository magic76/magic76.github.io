#!/usr/bin/env python3
"""Generate bounded, reviewable Koolo share images from a checked-in manifest."""
import argparse
import base64
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import sys
import urllib.request
from PIL import Image, ImageDraw, ImageOps

sys.path.insert(0, str(Path(__file__).resolve().parent))
from social_fonts import social_font, FONT_CJK

ROOT = Path(__file__).resolve().parents[1]
LOGO = 'web-spa/public/brand/koolo-wordmark-koo-v2.svg'
OUT = 'social/seo-generated'
CACHE = f'{OUT}/.cache.json'
SIZES = {'og': (1200, 630), 'discover': (1200, 675)}
MODEL = 'gemini-2.5-flash-image'


def validate_manifest(data):
    if not isinstance(data, dict) or data.get('version') != 1 or not isinstance(data.get('images'), list) or len(data['images']) > 100:
        raise ValueError('invalid manifest version or images')
    limits = data.get('gemini', {})
    maximum, budget, unit = (limits.get(k) for k in ('max_images', 'max_cost_usd', 'cost_per_image_usd'))
    if type(maximum) is not int or not 0 <= maximum <= 2 or type(budget) not in (int, float) or not 0 < budget <= .10 or type(unit) not in (int, float) or not .04 <= unit <= .10:
        raise ValueError('invalid Gemini limits')
    seen = set()
    for item in data['images']:
        if not isinstance(item, dict):
            raise ValueError('image must be an object')
        for key in ('theme', 'feature', 'locale', 'title'):
            if not isinstance(item.get(key), str) or not item[key].strip() or len(item[key]) > 120 or any(ord(c) < 32 for c in item[key]):
                raise ValueError('invalid image text')
        if not re.fullmatch(r'[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*', item['locale']):
            raise ValueError('invalid locale')
        if item.get('format') not in SIZES or item.get('background', 'solid') not in ('solid', 'gemini'):
            raise ValueError('invalid image format or background')
        palette = item.get('palette')
        if not isinstance(palette, dict) or any(not isinstance(palette.get(k), str) or not re.fullmatch(r'#[0-9a-fA-F]{6}', palette[k]) for k in ('background', 'accent')):
            raise ValueError('invalid palette')
        path = item.get('output')
        if not isinstance(path, str) or not re.fullmatch(r'social/seo-generated/[a-zA-Z0-9][a-zA-Z0-9_-]*\.jpg', path) or path in seen:
            raise ValueError('invalid or duplicate output')
        seen.add(path)
        character = item.get('character')
        if character is not None:
            if not isinstance(character, str) or not character.startswith('web-spa/public/') or '..' in PurePosixPath(character).parts or PurePosixPath(character).suffix.lower() not in ('.png', '.jpg', '.jpeg', '.webp'):
                raise ValueError('invalid character path')


def safe_path(root, path):
    root = Path(root).resolve()
    p = (root / path).resolve()
    if not p.is_relative_to(root):
        raise ValueError('path escapes repository')
    return p


def source_hash(spec, root):
    digest = hashlib.sha256(json.dumps(spec, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode())
    for path in [LOGO] + ([spec['character']] if spec.get('character') else []):
        digest.update(safe_path(root, path).read_bytes())
    # Hash rendering code, font and rasterizer versions so upgrades cannot reuse stale output.
    digest.update(Path(__file__).read_bytes())
    digest.update(Path(FONT_CJK).read_bytes())
    digest.update(Path(__file__).with_name('social_fonts.py').read_bytes())
    import PIL, cairosvg
    digest.update((PIL.__version__ + cairosvg.__version__).encode())
    return digest.hexdigest()


def validate_image(path, image_format):
    try:
        path = Path(path)
        if image_format not in SIZES or path.stat().st_size > 300 * 1024:
            raise ValueError('image exceeds limit or format is invalid')
        with Image.open(path) as im:
            if im.format != 'JPEG' or im.size != SIZES[image_format]:
                raise ValueError('wrong image format or dimensions')
            im.load()
    except (OSError, KeyError) as exc:
        raise ValueError('invalid image') from exc


def gemini_background(item):
    key = os.environ.get('GEMINI_API_KEY')
    if not key:
        raise ValueError('GEMINI_API_KEY is required for Gemini images')
    # Never put a secret in a URL or log and do not retry a paid request.
    prompt = 'Create a soft abstract background illustration with no text, logos or letters, for a language-learning card. Theme: ' + item['theme'][:120]
    body = json.dumps({'contents': [{'parts': [{'text': prompt}]}], 'generationConfig': {'responseModalities': ['IMAGE']}}).encode()
    request = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent', data=body, headers={'x-goog-api-key': key, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(request, timeout=90) as response:
            payload = response.read(12 * 1024 * 1024 + 1)
        if len(payload) > 12 * 1024 * 1024:
            raise ValueError('Gemini response too large')
        for candidate in json.loads(payload).get('candidates', []):
            for part in candidate.get('content', {}).get('parts', []):
                data = part.get('inlineData', {})
                if data.get('mimeType', '').startswith('image/'):
                    image = Image.open(io.BytesIO(base64.b64decode(data['data'], validate=True)))
                    image.load()
                    return image.convert('RGB')
    except Exception:
        raise ValueError('Gemini request or image decoding failed; no retry attempted') from None
    raise ValueError('Gemini returned no image; no retry attempted')


def render(item, root, background=None):
    import cairosvg
    w, h = SIZES[item['format']]
    image = Image.new('RGB', (w, h), item['palette']['background'])
    if background is not None:
        background = ImageOps.fit(background, (w, h))
        image = Image.blend(image, background, .35)
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((60, 50, 320, 135), radius=20, fill='white')
    logo = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=safe_path(root, LOGO).read_bytes(), output_width=220, output_height=66))).convert('RGBA')
    image.paste(logo, (80, 59), logo)
    draw = ImageDraw.Draw(image)
    # Deterministic wrap and fit, preserving title as program-rendered text.
    title = item['title']
    for size in range(65, 24, -2):
        font = social_font(size)
        lines, line = [], ''
        for char in title:
            if draw.textlength(line + char, font=font) > 620 and line:
                lines.append(line); line = ''
            line += char
        lines.append(line)
        if len(lines) <= 3:
            break
    if len(lines) > 3:
        raise ValueError('title does not fit')
    for index, line in enumerate(lines):
        draw.text((66, 190 + index * (size + 14)), line, font=font, fill='white', stroke_width=1, stroke_fill='#142d29')
    draw.rounded_rectangle((67, h-130, 600, h-65), radius=20, fill=item['palette']['accent'])
    feature_font = social_font(24)
    if draw.textlength(item['feature'], font=feature_font) > 490:
        raise ValueError('feature does not fit')
    draw.text((90, h-117), item['feature'], font=feature_font, fill='#102923')
    # A local character asset, if supplied, is placed without generating its likeness.
    if item.get('character'):
        character_path = safe_path(root, item['character'])
        if not character_path.is_relative_to((Path(root) / 'web-spa/public').resolve()):
            raise ValueError('character escapes public directory')
        with Image.open(character_path) as source:
            sprite = source.convert('RGBA')
            sprite.thumbnail((390, h-150), Image.Resampling.LANCZOS)
        image.paste(sprite, (w-420+(390-sprite.width)//2, h-60-sprite.height), sprite)
    else:
        draw.rounded_rectangle((790, 180, 1110, h-120), radius=35, outline=item['palette']['accent'], width=5)
        draw.rounded_rectangle((825, 230, 1040, 285), radius=20, fill=item['palette']['accent'])
        draw.rounded_rectangle((875, 320, 1075, 375), radius=20, fill='white')
    return image


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--manifest', default='config/seo-images.json')
    parser.add_argument('--gemini', action='store_true')
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--validate-only', action='store_true')
    args = parser.parse_args()
    data = json.loads(Path(args.manifest).read_text(encoding='utf-8'))
    validate_manifest(data)
    if args.validate_only:
        print('Manifest validated')
        return
    cache_path = safe_path(ROOT, CACHE)
    cache = json.loads(cache_path.read_text()) if cache_path.exists() else {}
    pending = []
    for item in data['images']:
        path = safe_path(ROOT, item['output'])
        if not path.is_relative_to((ROOT / OUT).resolve()):
            raise ValueError('output escapes generated directory')
        source = source_hash(item, ROOT)
        current = cache.get(item['output'], {})
        valid = False
        if path.exists():
            try:
                validate_image(path, item['format'])
                valid = current.get('source') == source and current.get('image') == hashlib.sha256(path.read_bytes()).hexdigest()
            except ValueError:
                pass
        if not valid:
            pending.append((item, path, source))
    if args.check:
        if pending:
            raise ValueError('generated images are missing or stale')
        print('Manifest and generated images validated')
        return
    paid = sum(item.get('background') == 'gemini' for item, _, _ in pending)
    limits = data['gemini']
    if paid and (not args.gemini or paid > limits['max_images'] or paid * limits['cost_per_image_usd'] > limits['max_cost_usd'] + 1e-9):
        raise ValueError('Gemini is not enabled or requested images exceed limits')
    for item, path, source in pending:
        bg = gemini_background(item) if item.get('background') == 'gemini' else None
        image = render(item, ROOT, bg)
        path.parent.mkdir(parents=True, exist_ok=True)
        for quality in range(90, 24, -5):
            buf = io.BytesIO()
            image.save(buf, 'JPEG', quality=quality, optimize=True, progressive=True)
            if buf.tell() <= 300 * 1024:
                break
        else:
            raise ValueError('cannot meet image size limit')
        path.write_bytes(buf.getvalue())
        validate_image(path, item['format'])
        cache[item['output']] = {'source': source, 'image': hashlib.sha256(path.read_bytes()).hexdigest()}
        cache_path.write_text(json.dumps(cache, indent=2, sort_keys=True) + '\n')
        print('Generated', item['output'])
    print('Generated', len(pending), 'images; cached', len(data['images']) - len(pending))


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, json.JSONDecodeError) as exc:
        print('SEO image generation failed:', exc, file=sys.stderr)
        sys.exit(1)
