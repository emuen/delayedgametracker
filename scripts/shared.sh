# Shared files: the one list, and the helpers beta.sh, from-beta.sh and lab.sh use. Sourced, not run.
# These files live only in the site root; the beta/ and lab/ copies load them from "../".
# A new file the page loads from the root goes in SHARED_FILES, nowhere else.
SHARED_FILES="crews.json players.json gdd.mp3 icecream.mp3"

# How the page loads them: fetch("name…"), with any quote, followed by a quote, ? or #.
# players.json is the exception: players.js picks "../players.json" itself from the address.
Q="[\"'\`]"
END="[\"'\`?#]"

die() { echo "ERROR: $*" >&2; exit 1; }
re() { printf '%s' "$1" | sed 's#\.#\\.#g'; }   # file name as a sed/grep pattern

# root file -> copy: fetch("crews.json → fetch("../crews.json
to_sub() {
  e=""; for n in $SHARED_FILES; do r=$(re "$n"); e="$e s|fetch(\\($Q\\)$r\\($END\\)|fetch(\\1../$r\\2|g;"; done
  sed -e "$e" "$1" > "$2"
}
# copy -> root file: the reverse
from_sub() {
  e=""; for n in $SHARED_FILES; do r=$(re "$n"); e="$e s|fetch(\\($Q\\)\\.\\./$r\\($END\\)|fetch(\\1$r\\2|g;"; done
  sed -e "$e" "$1" > "$2"
}

# Fails loudly unless every shared file is loaded from "../" in the copy in folder $1, and none from the copy's own folder.
check_sub() {
  for n in $SHARED_FILES; do r=$(re "$n")
    grep -Eq "fetch\($Q\.\./$r$END|\"\.\./$r\"" "$1"/*.js "$1"/index.html ||
      die "$1/: nothing loads ../$n. Is it still used? Was its fetch written differently? (list: scripts/shared.sh)"
    bad=$(grep -En "$Q$r$END" "$1"/*.js "$1"/index.html | grep -v "\.\./$r" | grep -Ev "\.(match|put)\($Q$r" || true)
    [ -z "$bad" ] || die "$1/ would load $n from its own folder (404). Load it with fetch(\"$n…\") so the scripts can rewrite it:
$bad"
  done
}
# Fails loudly unless the root files load every shared file from the root.
check_root() {
  for n in $SHARED_FILES; do r=$(re "$n")
    grep -Eq "fetch\($Q$r$END|\"$r\"" ./*.js index.html || die "root files: nothing loads $n (list: scripts/shared.sh)"
    bad=$(grep -En "fetch\($Q\.\./$r" ./*.js index.html || true)
    [ -z "$bad" ] || die "root files would load $n from outside the site:
$bad"
  done
}

# Copies index.html with the tab title changed by sed expression $3; fails if the title wasn't found.
retitle() {
  sed -e "$3" "$1" > "$2"
  grep -q "<title>$4" "$2" || die "$2: tab title doesn't start with \"$4\" (title pattern not found in $1)"
}
