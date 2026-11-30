#!/bin/sh
# Builds the whole site from the branches, for publishing (.github/workflows/pages.yml):
#   main -> the site root (production), beta -> /beta/, lab -> /lab/ (only if a lab branch exists).
# Shared files (scripts/shared.sh) come from main only; the beta and lab pages load them through
# rootUrl(), which adds "../" under /beta/ and /lab/. Tab titles get "BETA · " / "LAB · " here.
# Usage: scripts/build-site.sh OUT MAIN_DIR [BETA_DIR] [LAB_DIR]     (dirs = checkouts of each branch)
set -e
. "$(dirname "$0")/shared.sh"
out=$1 main=$2 beta=$3 lab=$4
[ -n "$out" ] && [ -f "$main/index.html" ] || die "usage: build-site.sh OUT MAIN_DIR [BETA_DIR] [LAB_DIR]"
rm -rf "$out" && mkdir -p "$out"
cp "$main"/*.js "$main"/index.html "$out"/
for n in $SHARED_FILES; do cp "$main/$n" "$out/"; done
check_dir "$out"
env_dir() {   # $1 source checkout, $2 folder name, $3 title prefix
  [ -n "$1" ] && [ -f "$1/index.html" ] || return 0
  mkdir -p "$out/$2"
  cp "$1"/*.js "$out/$2/"
  retitle "$1/index.html" "$out/$2/index.html" "s#<title>\([^<]*\)</title>#<title>$3 · \1</title>#" "$3 · "
  check_dir "$out/$2"
  echo "built /$2/ from $1"
}
env_dir "$beta" beta BETA
env_dir "$lab" lab LAB
echo "site built in $out: $(find "$out" -type f | wc -l) files"
