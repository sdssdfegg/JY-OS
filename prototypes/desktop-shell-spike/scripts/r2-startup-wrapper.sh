#!/bin/bash
# R2-04 wrapper: run 6 single-launch UI verifications (3 cold-process + 3 warm),
# each appends a timing record to evidence-r2/r2-04-timing-runs.jsonl.
cd "$(dirname "$0")/.."
NODE24="/d/源码开发/JY-OS/prototypes/.tools/node24/node-v24.22.3-win-x64/node.exe"
SHIM="/c/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims"
export PATH="$NODE24:$SHIM:$PATH"

# NOTE: each r2-ui-roundtrip.mjs starts its own Vite dev server on 5188;
# do not start a shared one here (port conflict).

run_one() {
  local tag="$1"
  taskkill //F //IM electron.exe //T >/dev/null 2>&1 || true
  pkill -f "vite.js" >/dev/null 2>&1 || true
  sleep 2
  # move .vite aside so Forge start doesn't hit sandbox delete-shim
  if [ -d .vite ]; then mv .vite ".vite-r2wrap-$(date +%s%N)" 2>/dev/null || true; fi
  R2_RUN_TAG="$tag" timeout 60 "$NODE24" scripts/r2-ui-roundtrip.mjs >/tmp/r2-run-$tag.log 2>&1 || true
  grep -E "T7_ui_ipc_roundtrip" /tmp/r2-run-$tag.log | tail -1
}

echo "=== cold-process group ==="
for i in 1 2 3; do run_one "cold-$i"; done
echo "=== warm group (immediate relaunch) ==="
for i in 1 2 3; do
  taskkill //F //IM electron.exe //T >/dev/null 2>&1 || true
  pkill -f "vite.js" >/dev/null 2>&1 || true
  sleep 1
  if [ -d .vite ]; then mv .vite ".vite-r2wrap-$(date +%s%N)" 2>/dev/null || true; fi
  R2_RUN_TAG="warm-$i" timeout 60 "$NODE24" scripts/r2-ui-roundtrip.mjs >/tmp/r2-run-warm-$i.log 2>&1 || true
  grep -E "T7_ui_ipc_roundtrip" /tmp/r2-run-warm-$i.log | tail -1
done

echo "=== timing dataset ==="
cat evidence-r2/r2-04-timing-runs.jsonl 2>/dev/null
