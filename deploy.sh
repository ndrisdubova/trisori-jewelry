#!/bin/sh
set -e

SITE="${1%/}"
case "$SITE" in
  https://*) ;;
  *)
    echo "Usage: ./deploy.sh https://yourdomain.com"
    exit 1
    ;;
esac

ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="$ROOT/deploy"
WEBSITE_ZIP="$OUT/WEBSITE - extract in public_html.zip"
BACKEND_ZIP="$OUT/BACKEND - extract in trisori-backend.zip"

rm -rf "$OUT"
mkdir -p "$OUT"

echo "1/2 Building the website for ${SITE}..."
cd "$ROOT/frontend"
VITE_API_URL="$SITE" npm run -s build -- --logLevel warn
cd dist
zip -qr "$WEBSITE_ZIP" . -x ".DS_Store" "*/.DS_Store"

echo "2/2 Packing the backend..."
cd "$ROOT/backend"
zip -qr "$BACKEND_ZIP" . -x "node_modules/*" "mail-previews/*" ".env" ".env.*" ".DS_Store" "*/.DS_Store" "stderr.log"

echo
echo "Ready in the deploy folder:"
echo "  WEBSITE - extract in public_html.zip       → cPanel File Manager, public_html"
echo "  BACKEND - extract in trisori-backend.zip   → cPanel File Manager, trisori-backend, then Restart the Node.js app"
open "$OUT" 2>/dev/null || true
