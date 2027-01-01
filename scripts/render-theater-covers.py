#!/usr/bin/env python3
"""Capture canonical Godot rigs as 16:10 shelf posters, offline at authoring time.

Requirements: Node 22+, Python 3 with Pillow and Playwright; matching Godot web
preview bundle (index.html/js/pck/wasm.gz) from the checked-out stage release.
Run from repo root:
  python scripts/render-theater-covers.py --stage path/to/godot-stage-preview
Optional: --chromium /path/to/chromium, --only cafe-order
"""
import argparse
import base64
import functools
import io
import json
import re
import subprocess
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web-spa/public/images/theater-covers"
WIDTH, HEIGHT = 640, 400


def render(args, directives=None, output=OUT, crop=(112, 96, 528, 356), size=(480, 300)):
    if directives is None:
        directives = json.loads(subprocess.check_output(
            ["node", "scripts/theater-cover-directives.mjs"], cwd=ROOT))
    if args.only:
        directives = {slug: directives[slug] for slug in args.only}
    stage = args.stage.resolve()
    # Exported production stage uses a portrait canvas. Give the same native
    # renderer a landscape viewport for these editorial stills, not a CSS stretch.
    html = (stage / "index.html").read_text()
    html, count = re.subn(r"canvas.width = Math.round\(390 \* dpr\);\s*canvas.height = Math.round\(500 \* dpr\);",
                         f"canvas.width = {WIDTH}; canvas.height = {HEIGHT};", html)
    if count != 1:
        raise RuntimeError("Stage export canvas setup changed; update the cover renderer.")
    class Handler(SimpleHTTPRequestHandler):
        def translate_path(self, url):
            route = urlsplit(url).path
            if route.startswith("/stage/"):
                return str(stage / route.rsplit("/", 1)[-1])
            return super().translate_path(url)

        def do_GET(self):
            if urlsplit(self.path).path == "/stage/index.html":
                body = html.encode()
                self.send_response(200)
                self.send_header("Content-Type", "text/html")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            else:
                super().do_GET()

        def end_headers(self):
            self.send_header("Cross-Origin-Opener-Policy", "same-origin")
            self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
            self.send_header("Cross-Origin-Resource-Policy", "same-origin")
            super().end_headers()

        def log_message(self, *_):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(
            Handler, directory=str(ROOT / "web-spa/public"))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as playwright:
            opts = dict(headless=True, args=["--no-sandbox", "--enable-unsafe-swiftshader",
                        "--use-gl=angle", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
            if args.chromium:
                opts["executable_path"] = args.chromium
            browser = playwright.chromium.launch(**opts)
            page = browser.new_page(viewport={"width": WIDTH, "height": HEIGHT},
                                   reduced_motion="reduce")
            failures = []
            page.on("response", lambda r: failures.append(f"{r.status} {r.url}")
                    if r.status >= 400 else None)
            page.goto(f"http://127.0.0.1:{server.server_port}/stage/index.html?mode=theater")
            page.wait_for_function("typeof window.applyStageDirective === 'function'", timeout=30000)
            output.mkdir(parents=True, exist_ok=True)
            for slug, directive in directives.items():
                page.evaluate("(d) => window.applyStageDirective(JSON.stringify(d))", directive)
                page.wait_for_function("document.querySelector('#status').hidden", timeout=20000)
                # Await local texture requests (including decode and upload) and
                # validate stable pixels instead of grabbing an in-flight frame.
                page.wait_for_load_state("networkidle")
                page.wait_for_timeout(350)
                previous = None
                for _ in range(12):
                    snapshot = page.evaluate("window.kooloCaptureSnapshot()")
                    raw = base64.b64decode(snapshot.split(",", 1)[1])
                    if raw == previous:
                        break
                    previous = raw
                    page.wait_for_timeout(200)
                else:
                    raise RuntimeError(f"Stage did not settle for {slug}")
                if failures:
                    raise RuntimeError("Missing stage assets: " + "; ".join(failures))
                image = Image.open(io.BytesIO(raw)).convert("RGB")
                if image.size != (WIDTH, HEIGHT):
                    raise RuntimeError(f"Unexpected native resolution {image.size}")
                # Tighten composition without changing the rigs' proportions.
                # Keep the table prop and both faces; resize to a card-friendly
                # 480×300 for 2x density on the existing 212px maximum shelf card.
                image = image.crop(crop).resize(size, Image.Resampling.LANCZOS)
                destination = output / f"{slug}.webp"
                image.save(destination, format="WEBP", quality=80, method=6)
                print(f"{slug}: {destination.stat().st_size} bytes", flush=True)
            browser.close()
        server.shutdown()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage", type=Path, required=True)
    parser.add_argument("--chromium")
    parser.add_argument("--only", action="append")
    render(parser.parse_args())
