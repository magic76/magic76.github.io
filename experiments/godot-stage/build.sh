#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p output
godot --headless --path project --import
godot --headless --path project --check-only --script AssetCache.gd
godot --headless --path project --check-only --script DuckRig.gd
godot --headless --path project --check-only --script CatRig.gd
godot --headless --path project --check-only --script StageController.gd
godot --headless --path project --script "$PWD/tests/stage_runtime.gd"
godot --headless --path project --export-release Web ../output/index.html
python3 package.py

if [ "${1:-}" = "--preview" ]; then
  dest=../../web-spa/godot-stage-preview
  rm -rf "$dest"
  mkdir -p "$dest"
  printf '*\n' > "$dest/.gitignore"
  cp output/index.* "$dest/"
  printf 'koolo-stage-v1' > "$dest/ready.txt"
fi
