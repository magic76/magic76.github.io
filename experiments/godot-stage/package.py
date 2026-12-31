import gzip, json, pathlib, re

out = pathlib.Path("output")
generated = (out / "index.html").read_text()
match = re.search(r"const GODOT_CONFIG = (\{.*?\});", generated, re.S)
if not match:
    raise RuntimeError("Missing GODOT_CONFIG in Godot Web export")
settings = match.group(1)
sizes = {
    ext: len(gzip.compress((out / f"index{ext}").read_bytes(), compresslevel=6))
    for ext in (".js", ".wasm", ".pck")
}
shell = pathlib.Path("stage.html").read_text()
(out / "index.html").write_text(
    shell.replace("GODOT_SETTINGS", settings).replace("GZIP_BYTES", json.dumps(sizes))
)
