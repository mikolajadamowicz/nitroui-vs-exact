#!/bin/bash
# prepare.sh: the heavy-list data, generated once by Exact's own generator and copied into each app.
#   data/messages.json, data/images/*.jpg   vendor/exact/bench/heavy-list/gen.py's output, checked against its data.sha256
#   <app>/... copies                         bun tools/sync-fixtures.ts (nitroui/src, exact/, expo/assets)
# All of it is git-ignored. gen.py writes next to itself, so it runs from a temporary copy and vendor/exact stays
# untouched. It needs Pillow; 11.3.0 reproduces data.sha256 (PYTHON=<interpreter> picks one that has it).
# FORCE=1 regenerates data/ even when it is already there.
set -euo pipefail
H=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$H/../.." && pwd)
SRC=$ROOT/vendor/exact/bench/heavy-list
PY=${PYTHON:-python3}

if [ -n "${FORCE:-}" ] || [ ! -s "$H/data/messages.json" ] || [ "$(ls "$H/data/images" 2>/dev/null | wc -l | tr -d ' ')" != 104 ]; then
  [ -f "$SRC/gen.py" ] || { echo "no $SRC/gen.py (run: git submodule update --init vendor/exact)" >&2; exit 1; }
  "$PY" -c 'import PIL' 2>/dev/null || { echo "gen.py needs Pillow: $PY -m pip install Pillow==11.3.0 (or set PYTHON=)" >&2; exit 1; }
  T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
  cp "$SRC/gen.py" "$T/gen.py"
  echo "generating data/ (about half a minute)"
  "$PY" "$T/gen.py"
  rm -rf "$H/data"; mv "$T/data" "$H/data"
fi
# The JPEG bytes depend on Pillow's encoder (11.3.0 reproduces the checksums); messages.json does not.
(cd "$H/data" && shasum -a 256 -c --quiet "$SRC/data.sha256") \
  || echo "warning: data/ differs from vendor/exact/bench/heavy-list/data.sha256; results are not comparable with Exact's published runs" >&2
cd "$ROOT" && bun tools/sync-fixtures.ts | tail -1
echo "prepared apps/heavy-list: data/, nitroui/, exact/, expo/"
