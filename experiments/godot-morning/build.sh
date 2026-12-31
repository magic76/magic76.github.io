#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p output project/duck
for action in blink surprised wave; do
  cp "../../web-spa/public/images/picture-english/duck-sprites/duck_${action}_f6_320x320.webp" "project/duck/$action.bin"
done
godot --headless --path project --import
godot --headless --path project --check-only --script Morning.gd
godot --headless --path project --export-release Web ../output/index.html
python3 package.py

if [ "${1:-}" = "--preview" ]; then
  dest=../../web-spa/godot-morning-preview
  mkdir -p "$dest"
  printf '*\n' > "$dest/.gitignore"
  cp output/index.* "$dest/"
  printf 'morning-v3' > "$dest/ready.txt"
fi
