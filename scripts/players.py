#!/usr/bin/env python3
"""Fetch this season's NFL rosters from the open nflverse dataset and write players.json,
which the tracker page reads for headshots, jersey numbers and positions.

Runs in GitHub Actions. Standard library only. Set ROSTER_CSV=path to parse a saved
file instead of fetching (for testing). Images are not downloaded: the page shows
the NFL's own headshot URL directly.

Safety: the new roster only replaces players.json if it looks complete (all 32 teams, at least
MIN_PLAYERS players and MIN_PER_TEAM per team, and for the same season no sharp drop from the file it
replaces). Otherwise the old file is kept and the run fails, so the problem shows up in GitHub."""
import csv, datetime, io, json, os, sys, urllib.request
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "players.json")   # the repo's file, wherever this runs from
MIN_PLAYERS = 1700        # a full league has about 2,500-3,100 (53-man rosters, practice squads, reserves)
MIN_PER_TEAM = 45
MAX_DROP = 0.15           # same season: refuse if more than 15% of the players disappear at once

_today = datetime.date.today()
SEASON = int(os.environ.get("SEASON") or (_today.year if _today.month >= 3 else _today.year - 1))   # Jan-Feb belong to last season
URL = "https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_%d.csv" % SEASON
IMG = "https://static.www.nfl.com/image/"          # common prefix, stripped to keep the file small
TEAM = {"LA": "LAR", "WAS": "WSH"}                 # nflverse code -> ESPN code (the rest match)
SKIP = {"RET"}                                     # retired players never show up in a game

def load():
    path = os.environ.get("ROSTER_CSV")
    if path:
        return open(path, encoding="utf-8").read()
    with urllib.request.urlopen(urllib.request.Request(URL, headers={"User-Agent": "delayedgametracker"}), timeout=60) as r:
        return r.read().decode("utf-8")

def problems(out, old):
    """Reasons not to replace players.json with this roster (empty list = fine)."""
    teams = {}
    for p in out.values():
        teams[p["team"]] = teams.get(p["team"], 0) + 1
    bad = []
    if len(out) < MIN_PLAYERS:
        bad.append("only %d players (expected at least %d)" % (len(out), MIN_PLAYERS))
    nfl = [t for t in teams if t and t not in ("FA", "")]
    if len(nfl) < 32:
        bad.append("only %d teams" % len(nfl))
    thin = sorted(t for t in nfl if teams[t] < MIN_PER_TEAM)
    if thin:
        bad.append("too few players for " + ", ".join("%s (%d)" % (t, teams[t]) for t in thin))
    if old and old.get("season") == SEASON:
        n0 = len(old.get("players") or {})
        if n0 and len(out) < n0 * (1 - MAX_DROP):
            bad.append("%d players, down from %d in the current file" % (len(out), n0))
    return bad

def main():
    rows = list(csv.DictReader(io.StringIO(load())))
    need = {"gsis_id", "team", "last_name", "status"}
    if not rows or not need <= set(rows[0].keys()):
        sys.exit("players.py: the roster file is malformed (columns: %s); keeping the old players.json" % ", ".join(sorted(rows[0].keys())[:12]) if rows else "players.py: the roster file is empty; keeping the old players.json")
    out = {}
    for x in rows:
        if x.get("status") in SKIP or not x.get("gsis_id"):
            continue
        first = (x.get("football_name") or x.get("first_name") or "").strip()
        last = (x.get("last_name") or "").strip()
        img = (x.get("headshot_url") or "").strip()
        p = {
            "gsis": x["gsis_id"],
            "name": x.get("full_name") or (first + " " + last).strip(),
            "short": (first[:1] + "." + last) if first and last else "",   # "D.Achane", as in ESPN play text
            "team": TEAM.get(x.get("team"), x.get("team") or ""),
            "pos": x.get("position") or "",
            "num": x.get("jersey_number") or "",
            "st": x.get("status") or "",                                   # ACT = on the active roster
        }
        if img:
            p["img"] = img[len(IMG):] if img.startswith(IMG) else img
        key = x.get("espn_id") or ("g" + x["gsis_id"])   # ESPN id when known (what the feed uses), else gsis
        out[key] = p
    # One player per line, so a daily change shows up as a small, readable diff.
    try:
        old = json.load(open(OUT, encoding="utf-8"))
    except Exception:
        old = None
    bad = problems(out, old)
    if bad:
        sys.exit("players.py: roster for %d looks incomplete (%s); keeping the old players.json" % (SEASON, "; ".join(bad)))
    lines = ",\n".join(json.dumps(k) + ":" + json.dumps(out[k], separators=(",", ":"), ensure_ascii=False, sort_keys=True) for k in sorted(out))
    text = '{"source":"nflverse","season":%d,"players":{\n%s\n}}\n' % (SEASON, lines)
    json.loads(text)   # never write a file the page can't read
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, OUT)
    print("players.json: %d players, %d teams, season %d" % (len(out), len({p["team"] for p in out.values()}), SEASON))

if __name__ == "__main__":
    main()
