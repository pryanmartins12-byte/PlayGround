#!/usr/bin/env bash
# Build the static game into PROJECT_DIR/dist and serve it in the foreground.
set -euo pipefail

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

PORT="${PORT:-3000}"
DIST="$PROJECT_DIR/dist"
META_DIR="${OPENCODE_WEB_DIR:-}"

run() {
  local label="$1"
  shift
  printf '\n[start] %s\n' "$label"
  /usr/bin/time -p "$@"
}

# 1. Worker metadata: tell the controller which static directory to publish.
#    The output is always inside PROJECT_DIR; worker metadata stays in OPENCODE_WEB_DIR.
if [[ -n "$META_DIR" ]]; then
  run "write deployment-output.json" python3 -c '
import json, os, sys
project, directory, path = sys.argv[1:4]
os.makedirs(os.path.dirname(path), exist_ok=True)
with open(path, "w", encoding="utf-8") as handle:
    json.dump({"project": project, "directory": directory}, handle)
    handle.write("\n")
print(path)
' "$PROJECT_DIR" "$DIST" "$META_DIR/deployment-output.json"
else
  printf '\n[start] OPENCODE_WEB_DIR is unset; skipping deployment-output.json\n'
fi

# 2. Dependencies. The game is a static site with vendored Three.js, so there is
#    normally nothing to install. Keep the package hook for future builds.
if [[ -f package.json ]]; then
  if [[ -f package-lock.json ]]; then
    run "install dependencies (npm ci)" npm ci --no-audit --no-fund
  else
    run "install dependencies (npm install)" npm install --no-audit --no-fund
  fi
else
  printf '\n[start] no package.json; using vendored static assets\n'
fi

# 3. Build a clean, self-contained static output inside PROJECT_DIR.
run "clean dist" rm -rf "$DIST"
run "create dist" mkdir -p "$DIST"
run "copy index.html" cp "$PROJECT_DIR/index.html" "$DIST/index.html"
for asset in css js vendor assets; do
  if [[ ! -e "$PROJECT_DIR/$asset" ]]; then
    printf '[start] missing required asset: %s\n' "$asset" >&2
    exit 1
  fi
  run "copy $asset/" cp -R "$PROJECT_DIR/$asset" "$DIST/$asset"
done
if [[ ! -f "$DIST/index.html" ]]; then
  printf '[start] build failed: %s/index.html is missing\n' "$DIST" >&2
  exit 1
fi
printf '\n[start] built %s (%s)\n' "$DIST" "$(du -sh "$DIST" | cut -f1)"

# 4. Serve the built output in the foreground on PORT (default 3000).
printf '\n[start] serving %s on http://0.0.0.0:%s\n' "$DIST" "$PORT"
run "serve static site" python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$DIST"
