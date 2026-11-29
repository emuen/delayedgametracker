#!/bin/sh
# Start (or restart) the lab: a throwaway copy of the current beta/ at /lab/ for wilder experiments.
# Overwrites lab/. Afterwards, lab work happens directly in lab/ (see the project guide).
set -e
cd "$(dirname "$0")/.."
. scripts/shared.sh
check_sub beta
rm -rf lab && mkdir -p lab
cp beta/*.js lab/
retitle beta/index.html lab/index.html 's#<title>BETA · \([^<]*\)</title>#<title>LAB · \1</title>#' "LAB · "
check_sub lab
echo "lab/ is now a copy of beta/"
