#!/usr/bin/env bash
# Kopieert JSON-debugbestanden zonder titels, bronnen en documentinhoud; artifacts van een publieke repo zijn downloadbaar.
set -euo pipefail

source_dir=${1:?Usage: prepare-debug-artifact.sh <source-dir> <target-dir>}
target_dir=${2:?Usage: prepare-debug-artifact.sh <source-dir> <target-dir>}

mkdir -p "$target_dir"
shopt -s nullglob
for file in "$source_dir"/*.json; do
  target="$target_dir/$(basename "$file")"
  if ! jq 'walk(if type == "object" then del(.title, .author, .summary, .summary_bullets, .notes, .note, .note_content, .text, .content, .html_content, .full_content, .highlights, .url, .source_url, .image_url) else . end)' "$file" > "$target"; then
    rm -f "$target"
    echo "Overgeslagen (geen geldige JSON): $(basename "$file")" >&2
  fi
done
