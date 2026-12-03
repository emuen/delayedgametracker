/* Delay Booth · League ranks from before this week (ranks.json), for the pregame "Season per game" card.
   Run once a day by .github/workflows/ranks.yml, which saves ranks.json to the data branch.
   While other games this week are under way (or ended less than one delay ago), the page can't use
   ESPN's live league table without spoiling, so it shows the ranks from before this week's games:
   this file. It is written only when no game of the coming week has started, so it holds the league
   table after last week's games and before this week's (normally from Tuesday to Thursday kickoff).
   Once a game of the week has started, the file is left as it is.
   Output: {season, type, week, at, table}; table is ESPN's byteam table cut down to the passing and
   rushing categories (the shape pregame.js's rankTable reads). season 0 = no snapshot (the repo's
   copy on main and beta, which never matches a real week).
   node scripts/ranks.js [out=ranks.json] */
'use strict';
const fs = require('fs');
const API = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';
const RANKS_URL = 'https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/statistics/byteam?region=us&lang=en&contentorigin=espn&limit=40';
const KEEP_CATS = ['passing', 'rushing'];

/* The week this snapshot is "before": the shown week if none of its games has started, the next one if
   all of them are over; null while a week is part played (or empty). Pure. */
function weekOf(board) {
  const ev = (board && board.events) || [], st = e => ((((e.competitions || [])[0] || {}).status || e.status || {}).type || {}).state;
  const se = (board && board.season) || {}, wk = ((board && board.week) || {}).number;
  if (!ev.length || !se.year || !se.type || !wk) return null;
  if (ev.every(e => st(e) === 'pre')) return { season: se.year, type: se.type, week: wk };
  if (ev.every(e => st(e) === 'post')) return { season: se.year, type: se.type, week: wk + 1 };
  return null;
}
/* ESPN's table cut down to what the ranks use; null if it doesn't look complete. Pure. */
function cut(d) {
  const teams = ((d && d.teams) || []).map(t => ({ team: { id: String((t.team || {}).id || '') },
    categories: (t.categories || []).filter(c => KEEP_CATS.includes(c.name)).map(c => ({ name: c.name, splitId: c.splitId, displayName: c.displayName, values: c.values })) }))
    .filter(t => t.team.id && t.categories.length);
  const categories = ((d && d.categories) || []).filter(c => KEEP_CATS.includes(c.name)).map(c => ({ name: c.name, names: c.names }));
  return teams.length >= 30 && categories.length === KEEP_CATS.length ? { categories, teams } : null;
}

async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return r.json(); }
async function main() {
  const out = process.argv[2] || 'ranks.json';
  const wk = weekOf(await get(API + '/scoreboard'));
  if (!wk) { console.log('A week is under way: ranks.json kept as it is.'); return; }
  const table = cut(await get(RANKS_URL));
  if (!table) { console.log('ESPN\'s league table looks incomplete: ranks.json kept as it is.'); process.exitCode = 1; return; }
  let old = {}; try { old = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) {}
  if (old.season === wk.season && old.type === wk.type && old.week === wk.week && JSON.stringify(old.table) === JSON.stringify(table)) { console.log('No change.'); return; }
  fs.writeFileSync(out, JSON.stringify(Object.assign({}, wk, { at: new Date().toISOString(), table })) + '\n');
  console.log('ranks.json: before week ' + wk.week + ' (' + wk.season + ', type ' + wk.type + '), ' + table.teams.length + ' teams');
}
if (require.main === module) main().catch(e => { console.log('ESPN could not be read: ' + e.message + ' (ranks.json kept)'); process.exitCode = 1; });
module.exports = { weekOf, cut };
