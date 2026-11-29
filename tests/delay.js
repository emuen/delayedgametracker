/* Delay check: nothing shows ahead of the user's delay (spec: openspec/specs/delay-and-spoilers).
   node tests/delay.js            checks the root files
   node tests/delay.js beta|lab   checks the beta/ or lab/ folder instead
   Needs the repo served on :8765 (python3 -m http.server 8765). No network: ESPN is mocked.
   Exits with code 1 if any check fails. */
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright'); }
const fs = require('fs'), path = require('path');
const DIR = __dirname;
const SUB = /^(beta|lab)$/.test(process.argv[2] || '') ? process.argv[2] + '/' : '';
const BASE = 'http://localhost:8765/' + SUB + 'index.html';
const FX = JSON.parse(fs.readFileSync(path.join(DIR, 'fixtures.json'), 'utf8'));

/* Runs inside the page. Each check returns [name, passed, detail]. */
function checks(fixtures) {
  const out = [], ok = (name, pass, detail) => out.push([name, !!pass, detail || '']);
  const now = Date.now(), sec = 1000;
  const fx = fixtures.find(f => allPlays(f.game).length >= 4);
  const j = JSON.parse(JSON.stringify(fx.game)), plays = allPlays(j), n = plays.length;
  const reset = () => { S.seen = {}; S.estimated = {}; S.shownAt = {}; S.loaded = true; S.delay = 45; S.lagSamples = []; };

  /* 1. A play is held back until the delay has passed since the page received it. */
  reset();
  plays.forEach((p, i) => { S.seen[p.id] = now - (i < n - 1 ? 120 : 40) * sec; });
  let v = visibleIds(j);
  ok('A play received 40 s ago is hidden with a 45 s delay', !v.ids[plays[n - 1].id] && v.last === n - 2, 'last shown index ' + v.last + ' of ' + (n - 1));
  S.seen[plays[n - 1].id] = now - 46 * sec; v = visibleIds(j);
  ok('A play received 46 s ago is shown with a 45 s delay', !!v.ids[plays[n - 1].id]);

  /* 2. Raising the delay hides plays again. */
  reset();
  plays.forEach((p, i) => { S.seen[p.id] = now - (i < n - 1 ? 120 : 60) * sec; });
  S.delay = 30; const before = !!visibleIds(j).ids[plays[n - 1].id];
  S.delay = 90; const after = !!visibleIds(j).ids[plays[n - 1].id];
  ok('Raising the delay from 30 s to 90 s hides a play received 60 s ago', before && !after);

  /* 3. Opening a game mid-way: plays the page didn't see arrive are timed from when they happened plus feed lag. */
  reset();
  plays.forEach((p, i) => { S.seen[p.id] = now; S.estimated[p.id] = 1; p.wallclock = new Date(now - (i < n - 1 ? 300 : 30) * sec).toISOString(); });
  v = visibleIds(j);
  ok('On opening, a play that happened 30 s ago is hidden (45 s delay + 20 s feed lag)', !v.ids[plays[n - 1].id] && !!v.ids[plays[0].id]);

  /* 4. Stats wait for the delay. */
  reset(); S.state = 'in';
  const T = teamsOf(j);
  S.snaps = [{ t: now - 10 * sec, box: j.boxscore || { teams: [], players: [] } }]; S.keys.stats = null;
  renderStats(j, T, false);
  const waitText = (document.getElementById('statsBody') || {}).textContent || '';
  ok('Stats received 10 s ago are not shown; the tab says when they catch up', /catch up/i.test(waitText), waitText.slice(0, 80));

  /* 5. Other games: alerts wait for the delay. */
  reset();
  ok('Another game\'s score seen 40 s ago is not due with a 45 s delay', !isDue({ seenAt: now - 40 * sec }, now));
  ok('Another game\'s score seen 46 s ago is due with a 45 s delay', isDue({ seenAt: now - 46 * sec }, now));

  /* 6. Final only once the game ended at least one delay ago (from the game list's saved scoreboards). */
  reset();
  const id = 'delay-check-' + now; delete FINALOK[id]; delete FINALTRY[id];
  LS.hist = [{ t: now - 20 * sec, m: { [id]: { st: 'post' } } }];
  checkFinal(id);
  const early = finalSafe(id);
  delete FINALTRY[id]; LS.hist = [{ t: now - 60 * sec, m: { [id]: { st: 'post' } } }];
  checkFinal(id);
  ok('A game that ended 20 s ago is not shown as final; one that ended 60 s ago is', !early && finalSafe(id));
  delete FINALOK[id]; try { localStorage.setItem('db_finalok', JSON.stringify(FINALOK)); } catch (e) {}
  return out;
}

(async () => {
  const b = await pw.chromium.launch();
  const pg = await b.newPage({ viewport: { width: 390, height: 800 } });
  const errors = []; pg.on('pageerror', e => errors.push(e.message));
  await pg.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: 'window.THREE=undefined;' }));
  await pg.route('https://site.api.espn.com/**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"events":[],"leagues":[{"calendar":[]}]}' }));
  await pg.route(/fonts\.(googleapis|gstatic)|static\.www\.nfl\.com/, r => r.abort());
  await pg.goto(BASE);
  await pg.waitForFunction(() => typeof visibleIds === 'function' && typeof isDue === 'function' && typeof checkFinal === 'function', null, { timeout: 30000 });
  let res;
  try { res = await pg.evaluate(checks, FX); }
  catch (e) { res = [['Delay check ran', false, String(e.message).slice(0, 200)]]; }
  await b.close();
  let fail = 0;
  res.forEach(([name, pass, detail]) => { if (!pass) fail++; console.log((pass ? '  ok    ' : '  FAIL  ') + name + (pass || !detail ? '' : '  (' + detail + ')')); });
  errors.forEach(e => console.log('  PAGE ERROR ' + e));
  console.log('\n' + res.length + ' delay checks · ' + fail + ' failed' + (SUB ? ' · ' + SUB : ''));
  process.exitCode = fail ? 1 : 0;
})();
