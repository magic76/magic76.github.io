#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p output
godot --headless --path project --import
godot --headless --path project --check-only --script Morning.gd
godot --headless --path project --export-release Web ../output/index.html
python3 package.py
