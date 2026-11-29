#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIST_DIR="$PROJECT_DIR/dist"
PORT="${PORT:-3000}"
DEPLOYMENT_METADATA="/home/runner/work/_temp/omgithub-web/deployment-output.json"

/usr/bin/time -p test -f "$PROJECT_DIR/index.html"
/usr/bin/time -p test -d "$PROJECT_DIR/src"
/usr/bin/time -p test -f "$PROJECT_DIR/vendor/three.module.js"

# Install dependencies only for package-based versions of this project. The current
# app is dependency-free at runtime and vendors Three.js locally.
if [[ -f "$PROJECT_DIR/package.json" ]]; then
  time -p cd "$PROJECT_DIR"
  if [[ -f package-lock.json ]]; then
    /usr/bin/time -p npm ci
  else
    /usr/bin/time -p npm install
  fi
  if /usr/bin/time -p node -e "const p=require('./package.json'); process.exit(p.scripts?.build ? 0 : 1)"; then
    /usr/bin/time -p npm run build
  fi
fi

/usr/bin/time -p rm -rf "$DIST_DIR"
/usr/bin/time -p mkdir -p "$DIST_DIR"
/usr/bin/time -p cp -a "$PROJECT_DIR/index.html" "$PROJECT_DIR/src" "$PROJECT_DIR/vendor" "$DIST_DIR/"
/usr/bin/time -p mkdir -p "$(dirname "$DEPLOYMENT_METADATA")"
PROJECT_DIR="$PROJECT_DIR" DIST_DIR="$DIST_DIR" /usr/bin/time -p node -e 'const fs=require("node:fs"); fs.writeFileSync("/home/runner/work/_temp/omgithub-web/deployment-output.json", JSON.stringify({project:process.env.PROJECT_DIR,directory:process.env.DIST_DIR})+"\n")'

time -p cd "$DIST_DIR"
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$DIST_DIR"
