#!/bin/sh
# Start of a session: bring the beta's pending work back into the root working files (the reverse of beta.sh).
# Production stays as committed; nothing is committed here.
set -e
cd "$(dirname "$0")/.."
. scripts/shared.sh
check_sub beta
for f in beta/*.js; do from_sub "$f" "$(basename "$f")"; done
# A page file deleted on beta goes from the root files too.
for f in *.js; do [ -e "beta/$f" ] || { rm "$f"; echo "removed $f (not in beta/)"; }; done
retitle beta/index.html index.html 's#<title>BETA · \([^<]*\)</title>#<title>\1</title>#' ""
grep -q "<title>BETA" index.html && die "index.html: the BETA title was not removed"
check_root
echo "root working files now match beta/ (uncommitted)"
