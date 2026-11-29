#!/bin/sh
# Copy the working-tree site into beta/ (served at /beta/). Shared files (scripts/shared.sh) are read from the live root.
set -e
cd "$(dirname "$0")/.."
. scripts/shared.sh
check_root
rm -rf beta && mkdir -p beta
for f in *.js; do to_sub "$f" "beta/$f"; done
retitle index.html beta/index.html 's#<title>\([^<]*\)</title>#<title>BETA · \1</title>#' "BETA · "
check_sub beta
echo "beta/ updated"
