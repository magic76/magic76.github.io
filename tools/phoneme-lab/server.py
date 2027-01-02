"""Loopback only. The browser shares one short PCM buffer with B on explicit request."""
import json
import os
import shutil
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from prepare import CACHE, MODELS, SAMPLES

HERE = Path(__file__).resolve().parent
ORT = HERE.parents[1] / 'node_modules' / 'onnxruntime-web' / 'dist'
HOST = '127.0.0.1:8765'
os.environ.update(OPENPRONOUNCE_PHONEME_MODEL=str(CACHE), HF_HUB_OFFLINE='1', OMP_NUM_THREADS='2')
lock = threading.Lock()


def analyse(data, word=None):
    import numpy as np
    import openpronounce as op
    x = np.frombuffer(data, '<i2').astype('f') / 32768
    result = op.recognize_phones(x, normalize=False)
    out = dict(phones=result.phones, confidence=result.confidences)
    if word:
        report = op.compare_phones(result, word)
        out.update(flagged=bool(report['errors']), reliable=report['alignment']['reliable'])
    return out


files = {'/': HERE / 'index.html', '/vocab.json': CACHE / 'vocab.json'}
for name in ['app.mjs', 'phones.mjs', 'worker.mjs']:
    files['/' + name] = HERE / name
for name in ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']:
    files['/' + name] = ORT / name
for name in MODELS:
    files[f'/{name}.onnx'] = CACHE / f'{name}.onnx'
for word in SAMPLES:
    files[f'/{word}.ogg'] = CACHE / f'{word}.ogg'
if (CACHE / 'cases.json').exists():
    files['/cases.json'] = CACHE / 'cases.json'
    for row in json.loads(files['/cases.json'].read_text()):
        idx = int(row['index'])
        files[f'/{idx}.pcm'] = CACHE / f'{idx}.pcm'


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        path = files.get(self.path)
        if self.headers.get('Host') != HOST or not path or not path.is_file():
            return self.send_error(404)
        mime = {'.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript',
                '.wasm': 'application/wasm', '.json': 'application/json', '.ogg': 'audio/ogg'}
        self.send_response(200)
        self.send_header('Content-Type', mime.get(path.suffix, 'application/octet-stream'))
        self.send_header('Content-Length', str(path.stat().st_size))
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        self.send_header('Content-Security-Policy', "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; "
                         "style-src 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'")
        self.end_headers()
        with path.open('rb') as src:
            shutil.copyfileobj(src, self.wfile)

    def do_POST(self):
        if self.headers.get('Host') != HOST or self.headers.get('Origin') != 'http://' + HOST:
            return self.send_error(403)
        word = self.path.removeprefix('/analyse/')
        if not self.path.startswith('/analyse/') or word not in (*SAMPLES, 'blind'):
            return self.send_error(404)
        length = self.headers.get('Content-Length', '')
        if (self.headers.get('Content-Type') != 'application/octet-stream' or not length.isdigit()
                or not 6400 <= int(length) <= 128000 or int(length) % 2):
            return self.send_error(400)
        self.connection.settimeout(10)
        data = self.rfile.read(int(length))
        if len(data) != int(length):
            return self.send_error(400)
        if not lock.acquire(blocking=False):
            return self.send_error(429)
        try:
            body = json.dumps(analyse(data, None if word == 'blind' else word), allow_nan=False).encode()
        except Exception as error:
            print(type(error).__name__, flush=True)
            return self.send_error(503)
        finally:
            lock.release()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)


if __name__ == '__main__':
    print(f'http://{HOST}', flush=True)
    ThreadingHTTPServer(('127.0.0.1', 8765), Handler).serve_forever()
