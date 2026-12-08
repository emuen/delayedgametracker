# Shared files: the one list, and the helpers scripts/build-site.sh uses. Sourced, not run.
# These files live only in the site root. The page loads every one of them through rootUrl("name")
# (core.js), which adds "../" under /beta/ and /lab/, where the beta and lab branches are published.
# A new file the page loads from the root goes in SHARED_FILES, nowhere else, and is loaded with rootUrl.
SHARED_FILES="crews.json players.json ranks.json gdd.mp3 icecream.mp3"

Q="[\"'\`]"

die() { echo "ERROR: $*" >&2; exit 1; }
re() { printf '%s' "$1" | sed 's#\.#\\.#g'; }   # file name as a grep pattern

# Fails loudly unless, in the page files in folder $1, every shared file is loaded via rootUrl("name"),
# and no other quoted mention of it is left (which would load it from the copy's own folder: a 404 on
# beta and lab). players.js's cache keys (.match("players.json"), .put("players.json") are not loads.
check_dir() {
  for n in $SHARED_FILES; do r=$(re "$n")
    grep -Eq "rootUrl\($Q$r$Q\)" "$1"/*.js "$1"/index.html ||
      die "$1/: nothing loads $n through rootUrl(\"$n\"). Is it still used? (list: scripts/shared.sh)"
    bad=$(grep -En "$Q(\.\./)?$r" "$1"/*.js "$1"/index.html | grep -Ev "rootUrl\($Q$r$Q\)" | grep -Ev "\.(match|put)\($Q$r$Q" || true)
    [ -z "$bad" ] || die "$1/ names $n without rootUrl (a 404 on beta and lab). Load it with rootUrl(\"$n\"):
$bad"
  done
}
check_sub() { check_dir "$1"; }
check_root() { check_dir .; }

# Copies index.html with the tab title changed by sed expression $3; fails if the title wasn't found.
retitle() {
  sed -e "$3" "$1" > "$2"
  grep -q "<title>$4" "$2" || die "$2: tab title doesn't start with \"$4\" (title pattern not found in $1)"
}
