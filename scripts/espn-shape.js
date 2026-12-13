/* ESPN format check: does ESPN's feed still have the fields the page reads? (spec: environments-and-release)
   The page depends on ESPN's unofficial feed; if ESPN renames or drops a field, the checks (which use saved
   data) stay green while the page breaks. The game-day watcher (.github/workflows/watch.yml) runs this
   against the live feed; tests/unit.js runs it against the saved fixtures, which must always pass.
   node scripts/espn-shape.js                 checks this week's scoreboard and one game (live if any)
   node scripts/espn-shape.js --game <id>     checks that game's summary
   Prints each check and, for the watcher, "live=<event id>" (or "live=") on its last line.
   Exits with code 1 if a field the page needs is missing. Needs Node 18+ (fetch). */
"use strict";
const API = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';
const SHAPE_MIN_SAMPLE = 20;   /* below this many items, shares (90% of plays ...) aren't judged */

/* A field "is there" when present in at least `min` of the items (some plays, like timeouts and the end
   of a quarter, legitimately leave some out). Paths are dot-separated; [] goes into every list item. */
const BOARD = [
  ['events[].id', 1], ['events[].date', 1], ['events[].status.type.state', 1],
  ['events[].competitions[].competitors[].homeAway', 1], ['events[].competitions[].competitors[].team.abbreviation', 1],
  ['events[].competitions[].competitors[].team.color', 0.9], ['events[].competitions[].competitors[].score', 0.9],
];
const SUMMARY = [
  ['header.id', 1], ['header.competitions[].status.type.state', 1], ['header.competitions[].status.type.name', 1],
  ['header.competitions[].competitors[].homeAway', 1], ['header.competitions[].competitors[].team.abbreviation', 1],
  ['drives.previous[].id', 1], ['drives.previous[].team.abbreviation', 1], ['drives.previous[].plays', 1],
  ['drives.previous[].plays[].id', 1], ['drives.previous[].plays[].text', 0.98], ['drives.previous[].plays[].sequenceNumber', 0.98],
  ['drives.previous[].plays[].type.text', 0.98], ['drives.previous[].plays[].period.number', 0.98],
  ['drives.previous[].plays[].wallclock', 0.9], ['drives.previous[].plays[].scoringPlay', 0.9],
  ['drives.previous[].plays[].statYardage', 0.8], ['drives.previous[].plays[].start.yardsToEndzone', 0.8],
  ['drives.previous[].plays[].end.yardsToEndzone', 0.8], ['drives.previous[].plays[].start.downDistanceText', 0.5],
];
/* Before kickoff (the pregame view, pregame.js): season leaders and division standings in the summary,
   and ESPN's FPI chances (projections values: 0 wins, 4 win division %, 5 make playoffs %). */
const PREGAME = [
  ['leaders[].team.id', 1], ['leaders[].leaders[].name', 1], ['leaders[].leaders[].leaders[].athlete.id', 0.9],
  ['leaders[].leaders[].leaders[].mainStat.value', 0.9], ['standings.groups[].standings.entries[].id', 1],
  ['standings.groups[].standings.entries[].stats[].name', 1],
  ['leaders[].leaders[].leaders[].value', 0.9],
  ['injuries[].team.id', 1], ['injuries[].injuries[].status', 0.9], ['injuries[].injuries[].date', 0.9],
  ['injuries[].injuries[].athlete.id', 0.9], ['injuries[].injuries[].athlete.displayName', 0.9],
];
const FPI_URL = 'https://site.web.api.espn.com/apis/fitt/v3/sports/football/nfl/powerindex?region=us&lang=en';
function checkFpi(f) {
  const res = check(f, [['teams[].team.id', 1], ['teams[].categories[].name', 1]]);
  const vals = (f.teams || []).map(t => ((t.categories || []).find(c => c.name === 'projections') || {}).values).filter(Boolean);
  const pct = x => typeof x === 'number' && x >= 0 && x <= 100;
  const good = vals.filter(v => pct(v[5]) && pct(v[4]) && v[4] <= v[5] + 0.5 && typeof v[0] === 'number' && v[0] >= 0 && v[0] <= 17.5).length;
  res.push(['teams[].categories[projections] chances in place', vals.length >= 30 && good / vals.length >= 0.9, good + '/' + vals.length]);
  return res;
}
/* ESPN's league team stats table (pregame league ranks, pregame.js): all teams, own and opponent sides,
   and the columns the pregame per-game stats are ranked by. */
/* ESPN's standings (pregame chances: 100% / 0% only with a "clincher" mark, pregame.js clinchOf). The mark itself
   only appears once a team clinches or is out, so only the rows and their ids are required. */
const STAND_URL = 'https://site.api.espn.com/apis/v2/sports/football/nfl/standings';
function checkStand(d) {
  const ent = []; (function walk(o) { if (!o || typeof o !== 'object') return; ent.push(...(((o.standings || {}).entries) || [])); (o.children || []).forEach(walk); })(d);
  const ids = ent.filter(e => e && e.team && e.team.id && Array.isArray(e.stats)).length;
  return [['team rows with id and stats', ent.length >= 32 && ids === ent.length, ids + ' of ' + ent.length]];
}
const RANKS_URL = 'https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/statistics/byteam?region=us&lang=en&contentorigin=espn&limit=40';
function checkRanks(d) {
  const res = check(d, [['teams[].team.id', 1], ['teams[].categories[].values', 1], ['categories[].names', 1]]);
  const n = (d.teams || []).length;
  res.push(['teams: (nearly) all 32', n >= 30, String(n)]);
  const names = Object.fromEntries((d.categories || []).map(c => [c.name, c.names || []]));
  [['passing', 'totalPointsPerGame'], ['passing', 'yardsPerGame'], ['passing', 'netPassingYardsPerGame'], ['rushing', 'rushingYardsPerGame']]
    .forEach(([c, nm]) => res.push(['categories ' + c + '.' + nm, (names[c] || []).includes(nm), '']));
  const opp = (d.teams || []).filter(t => (t.categories || []).some(c => String(c.splitId) === '900' || /^opponent/i.test(c.displayName || ''))).length;
  res.push(['teams[].categories opponent side', n > 0 && opp / n >= 0.9, opp + '/' + n]);
  return res;
}
/* Values at a path; a list in the middle of a path ([]) contributes one value per item. */
function valuesAt(obj, path) {
  let cur = [obj];
  for (const part of path.split('.')) {
    const many = part.endsWith('[]'), key = many ? part.slice(0, -2) : part, next = [];
    cur.forEach(o => {
      const v = o == null ? undefined : o[key];
      if (many) { if (Array.isArray(v)) v.forEach(x => next.push(x)); else next.push(undefined); } else next.push(v);
    });
    cur = next;
  }
  return cur;
}
/* [path, ok, detail] for each field; a list with no items at all (no games, no drives yet) is not checked. */
function check(obj, rules) {
  return rules.map(([path, min]) => {
    const vals = valuesAt(obj, path);
    if (!vals.length) return [path, true, 'no items'];
    const have = vals.filter(v => v !== undefined && v !== null && v !== '').length, share = have / vals.length;
    /* Early in a game there are only a few plays: a field that may be left out is then only required somewhere. */
    const ok = vals.length < SHAPE_MIN_SAMPLE && min < 1 ? have > 0 : share >= min;
    return [path, ok, have + '/' + vals.length];
  });
}
const checkBoard = b => check(b, BOARD);
const checkSummary = s => check(s, SUMMARY);
/* ESPN's league leaders (pregame key players' rank, pregame.js leaderCols): the five stats, athlete links, numbers. */
const LEADERS_URL = y => 'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/' + y.year + '/types/' + y.type + '/leaders?limit=100';
function checkLeaders(d) {
  const res = check(d, [['categories[].name', 1], ['categories[].leaders[].value', 0.95], ['categories[].leaders[].athlete.$ref', 0.95]]);
  ['passingYards', 'rushingYards', 'receivingYards', 'sacks', 'totalTackles'].forEach(nm => {
    const c = (d.categories || []).find(x => x.name === nm), n = ((c && c.leaders) || []).length;
    res.push(['categories ' + nm, n >= 20, String(n)]);
  });
  const refs = (d.categories || []).flatMap(c => (c.leaders || []).map(l => String(((l.athlete || {}).$ref) || '')));
  res.push(['athlete links carry the id', refs.length > 0 && refs.filter(r => /athletes\/\d+/.test(r)).length / refs.length >= 0.95, refs.length + ' links']);
  return res;
}

async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return r.json(); }
async function main() {
  const a = process.argv.slice(2), gi = a.indexOf('--game');
  const res = []; let live = '';
  let gameId = gi >= 0 ? a[gi + 1] : null;
  if (!gameId) {
    const board = await get(API + '/scoreboard');
    checkBoard(board).forEach(r => res.push(['scoreboard ' + r[0], r[1], r[2]]));
    const ev = board.events || [], st = e => ((e.status || {}).type || {}).state;
    const pick = ev.find(e => st(e) === 'in') || ev.filter(e => st(e) === 'post').pop();
    live = (ev.find(e => st(e) === 'in') || {}).id || '';
    gameId = pick && pick.id;
    const pre = ev.find(e => st(e) === 'pre');
    if (pre) check(await get(API + '/summary?event=' + pre.id), PREGAME).forEach(r => res.push(['pregame ' + pre.id + ' ' + r[0], r[1], r[2]]));
    try { checkFpi(await get(FPI_URL)).forEach(r => res.push(['fpi ' + r[0], r[1], r[2]])); }
    catch (e) { res.push(['fpi could be read', false, e.message]); }
    /* Same rule as pregame.js leadersType: regular season from week 2, the final regular-season list in the
       playoffs, nothing in the preseason, week 1 or the off-season (ESPN's list is legitimately short then). */
    const lt = !board.season ? 0 : board.season.type === 3 ? 2 : board.season.type === 2 && ((board.week || {}).number || 0) >= 2 ? 2 : 0;
    if (board.season && board.season.year && lt) {
      try { checkLeaders(await get(LEADERS_URL({ year: board.season.year, type: lt }))).forEach(r => res.push(['league leaders ' + r[0], r[1], r[2]])); }
      catch (e) { res.push(['league leaders could be read', false, e.message]); }
    }
    try { checkStand(await get(STAND_URL)).forEach(r => res.push(['standings ' + r[0], r[1], r[2]])); }
    catch (e) { res.push(['standings could be read', false, e.message]); }
    try { checkRanks(await get(RANKS_URL)).forEach(r => res.push(['league ranks ' + r[0], r[1], r[2]])); }
    catch (e) { res.push(['league ranks could be read', false, e.message]); }
  }
  if (gameId) checkSummary(await get(API + '/summary?event=' + gameId)).forEach(r => res.push(['summary ' + gameId + ' ' + r[0], r[1], r[2]]));
  else res.push(['a game to check the summary on', true, 'none this week yet']);
  let fail = 0;
  res.forEach(([n, ok, d]) => { if (!ok) fail++; console.log((ok ? '  ok    ' : '  FAIL  ') + n + '  (' + d + ')'); });
  console.log('\n' + res.length + ' ESPN format checks · ' + fail + ' failed');
  console.log('live=' + live);
  process.exitCode = fail ? 1 : 0;
}
if (require.main === module) main().catch(e => { console.log('  FAIL  ESPN could not be read: ' + e.message + '\nlive='); process.exitCode = 1; });
module.exports = { valuesAt, check, checkBoard, checkSummary, checkFpi, checkRanks, checkLeaders, BOARD, SUMMARY, PREGAME };
