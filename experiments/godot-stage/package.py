import gzip, json, pathlib, re

out = pathlib.Path("output")
generated = (out / "index.html").read_text()
match = re.search(r"const GODOT_CONFIG = (\{.*?\});", generated, re.S)
if not match:
    raise RuntimeError("Missing GODOT_CONFIG in Godot Web export")
settings = match.group(1)

wasm_path = out / "index.wasm"
wasm_gz_bytes = gzip.compress(wasm_path.read_bytes(), compresslevel=9)
(out / "index.wasm.gz").write_bytes(wasm_gz_bytes)
wasm_path.unlink()

sizes = {
    ".js": len(gzip.compress((out / "index.js").read_bytes(), compresslevel=6)),
    ".wasm": len(wasm_gz_bytes),
    ".pck": len(gzip.compress((out / "index.pck").read_bytes(), compresslevel=6)),
}
shell = pathlib.Path("stage.html").read_text()
(out / "index.html").write_text(
    shell.replace("GODOT_SETTINGS", settings).replace("GZIP_BYTES", json.dumps(sizes))
)
