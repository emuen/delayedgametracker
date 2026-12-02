#!/bin/sh
# Rebuilds vendor-sentry.js: Sentry's browser code as one small self-hosted file (no CDN, no build step for
# the page). Only the few calls monitor.js uses. Run in a session when Sentry needs updating:
#   scripts/sentry-bundle.sh [version]     (default: the version in the file header)
set -e
cd "$(dirname "$0")/.."
v=${1:-$(sed -n "s#.*@sentry/browser \([0-9.]*\).*#\1#p" vendor-sentry.js | head -n 1)}
t=$(mktemp -d)
( cd "$t" && npm init -y >/dev/null && npm i -s "@sentry/browser@$v" esbuild >/dev/null &&
  echo "export { init, captureException, captureMessage, withScope } from '@sentry/browser';" > entry.js &&
  npx esbuild entry.js --bundle --minify --format=iife --global-name=Sentry --target=es2018 --legal-comments=none --outfile=out.js --log-level=warning )
{ echo "/* Vendored: @sentry/browser $v (MIT licence), built by scripts/sentry-bundle.sh for monitor.js. Generated: don't edit or review. */"; cat "$t/out.js"; } > vendor-sentry.js
rm -rf "$t"
echo "vendor-sentry.js: @sentry/browser $v, $(wc -c < vendor-sentry.js) bytes"
