"""Behavior and safety checks for the SEO image generator (no network required)."""
import copy
import importlib.util
import tempfile
import unittest
from unittest import mock
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MODULE = ROOT / 'scripts/seo-image-generator.py'
spec = importlib.util.spec_from_file_location('seo_image_generator', MODULE)
generator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(generator)


def manifest():
    return {
        'version': 1,
        'images': [{
            'theme': 'learning', 'character': None, 'feature': 'practice',
            'locale': 'zh-TW', 'palette': {'background': '#102040', 'accent': '#19aabb'},
            'title': '練習英文', 'output': 'social/seo-generated/test.jpg', 'format': 'og',
        }],
        'gemini': {'max_images': 1, 'max_cost_usd': 0.10, 'cost_per_image_usd': 0.04},
    }


class ManifestTests(unittest.TestCase):
    def test_accepts_valid_manifest(self):
        generator.validate_manifest(manifest())

    def test_rejects_traversal_and_paths_outside_output_directory(self):
        for output in ('social/seo-generated/../../outside.jpg', '/tmp/out.jpg',
                       'social/og/v2/old.jpg', 'social/seo-generated/test.png'):
            data = manifest()
            data['images'][0]['output'] = output
            with self.subTest(output=output), self.assertRaises(ValueError):
                generator.validate_manifest(data)

    def test_rejects_untrusted_character_paths(self):
        for character in ('../../etc/passwd', '/etc/passwd', 'social/old.jpg'):
            data = manifest()
            data['images'][0]['character'] = character
            with self.subTest(character=character), self.assertRaises(ValueError):
                generator.validate_manifest(data)

    def test_rejects_invalid_format_and_duplicate_output(self):
        data = manifest()
        data['images'][0]['format'] = 'square'
        with self.assertRaises(ValueError):
            generator.validate_manifest(data)
        data = manifest()
        data['images'].append(copy.deepcopy(data['images'][0]))
        with self.assertRaises(ValueError):
            generator.validate_manifest(data)

    def test_gemini_caps_cannot_be_disabled_or_exceeded(self):
        for setting, value in (('max_images', 3), ('max_images', -1),
                               ('max_cost_usd', 100), ('cost_per_image_usd', 0)):
            data = manifest()
            data['gemini'][setting] = value
            with self.subTest(setting=setting, value=value), self.assertRaises(ValueError):
                generator.validate_manifest(data)


class ImageTests(unittest.TestCase):
    def test_dimensions_and_jpeg_are_verified(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'image.jpg'
            Image.new('RGB', (1200, 630), '#112233').save(path, 'JPEG')
            generator.validate_image(path, 'og')
            with self.assertRaises(ValueError):
                generator.validate_image(path, 'discover')
            Image.new('RGB', (1200, 675), '#112233').save(path, 'PNG')
            with self.assertRaises(ValueError):
                generator.validate_image(path, 'discover')
            path.write_bytes(b'not a jpeg')
            with self.assertRaises(ValueError):
                generator.validate_image(path, 'og')

    def test_rejects_jpeg_exceeding_300_kib(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'large.jpg'
            Image.effect_noise((1200, 630), 100).convert('RGB').save(path, 'JPEG', quality=100)
            self.assertGreater(path.stat().st_size, 300 * 1024)
            with self.assertRaises(ValueError):
                generator.validate_image(path, 'og')

    def test_source_hash_changes_with_config_and_brand_assets(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            logo = root / 'web-spa/public/brand/koolo-wordmark-koo-v2.svg'
            logo.parent.mkdir(parents=True)
            logo.write_bytes(b'<svg>first</svg>')
            item = manifest()['images'][0]
            first = generator.source_hash(item, root)
            item['title'] = 'Another title'
            second = generator.source_hash(item, root)
            self.assertNotEqual(first, second)
            logo.write_bytes(b'<svg>second</svg>')
            self.assertNotEqual(second, generator.source_hash(item, root))


class GenerationTests(unittest.TestCase):
    def test_offline_generation_and_cache_reuse(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            logo = root / generator.LOGO
            logo.parent.mkdir(parents=True)
            logo.write_bytes((ROOT / generator.LOGO).read_bytes())
            config = root / 'manifest.json'
            config.write_text(json.dumps(manifest()), encoding='utf-8')
            output = root / 'social/seo-generated/test.jpg'
            with mock.patch.object(generator, 'ROOT', root), mock.patch.object(sys, 'argv', ['generator', '--manifest', str(config)]), mock.patch.object(generator.urllib.request, 'urlopen', side_effect=AssertionError('network forbidden')):
                generator.main()
                generator.validate_image(output, 'og')
                original = output.stat().st_mtime_ns
                generator.main()
                self.assertEqual(original, output.stat().st_mtime_ns)



if __name__ == '__main__':
    unittest.main()
