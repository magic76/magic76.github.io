"""Wrap Godot's stock export and compute reproducible gzip sizes, in bytes."""
from pathlib import Path
import gzip
import json
import re

web = Path('output')
index = web / 'index.html'
config = re.search(r'const GODOT_CONFIG = (.*);', index.read_text())[1]
sizes = {p.suffix: len(gzip.compress(p.read_bytes(), 6, mtime=0))
         for p in (web / ('index.' + ext) for ext in ('js', 'pck', 'wasm'))}
page = Path('lesson.html').read_text()
index.write_text(page.replace('GODOT_SETTINGS', config).replace('GZIP_BYTES', json.dumps(sizes)))
print(sizes)
