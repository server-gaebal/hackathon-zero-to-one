#!/bin/sh
set -eu
out=$(mktemp -d)
"${BLENDER:-blender}" -b --factory-startup --python-exit-code 1 -P scripts/village/atlas.py -- "$out" "$@"
for f in "$out"/*.png; do
  cwebp -quiet -q 91 "$f" -o "public/village/$(basename "$f" .png).webp"
done
echo "PNG originals in $out"
