/* UI check: the key screens at phone size, light and dark, from sample data (no network).
   node tests/ui.js            writes tests/out/ui.png (one contact sheet to look at) and prints flags
   node tests/ui.js beta|lab   checks the beta/ or lab/ folder instead of the root files
   Needs the repo served on :8765 (python3 -m http.server 8765).
   Flags: anything wider than the screen, tap targets under 44 px, controls closer than 8 px to the
   screen edge, controls still in the phone's native look, text cut off without an ellipsis.
   Every control is checked: inside sheets, the ticker row and the scoring list too, and below the first
   screen (each screen, sheet and scrolling row is scrolled through). Only the width check leaves out what
   sits inside a real sideways scroller. Exits with code 1 if there are any flags or page errors. */
const B = require('./browser');
const fs = require('fs'), path = require('path');
const DIR = __dirname, OUT = path.join(DIR, 'out'); fs.mkdirSync(OUT, { recursive: true });
const SUB = B.folder();

/* Sample week from the test fixtures: two live games, three upcoming, the rest final. */
function mock() {
  const G = {};
  for (const x of JSON.parse(fs.readFileSync(path.join(DIR, 'fixtures.json'), 'utf8'))) {
    const h = x.game.header; G[h.id] = G[h.id] || { header: h, drives: {} };
    for (const d of (x.game.drives.previous || [])) G[h.id].drives[d.id] = d;
  }
  const byWk = {}; Object.values(G).forEach(v => (byWk[v.header.week] = byWk[v.header.week] || []).push(v));
  const games = Object.values(byWk).sort((a, b) => b.length - a.length)[0].sort((a, b) => Object.keys(b.drives).length - Object.keys(a.drives).length);
  const wk = games[0].header.week, sums = {}, events = [];
  games.forEach((v, i) => {
    const c = JSON.parse(JSON.stringify(v.header.competitions[0]));
    c.competitors.forEach(t => { t.records = [{ type: 'total', summary: '6-4' }]; });
    if (i < 2) c.status = { period: 3, displayClock: '8:42', type: { state: 'in', name: 'STATUS_IN_PROGRESS', description: 'In Progress', shortDetail: '8:42 - 3rd' } };
    else if (i > games.length - 4) { c.status = { type: { state: 'pre', name: 'STATUS_SCHEDULED', shortDetail: 'Sun 7:20 PM' } }; c.competitors.forEach(t => delete t.score); }
    events.push({ id: v.header.id, date: c.date, competitions: [c], status: c.status });
    const h = JSON.parse(JSON.stringify(v.header)); h.competitions[0].status = c.status;
    sums[v.header.id] = { header: h, drives: { previous: Object.values(v.drives).sort((a, b) => a.id - b.id) }, boxscore: { teams: [], players: [] }, gameInfo: { venue: { fullName: 'Stadium' } } };
    if (c.status.type.state === 'pre') pregame(sums[v.header.id], c, events[0]);
  });
  const day = n => new Date(Date.UTC(2026, 8, 10) + n * 864e5).toISOString();
  const cal = [
    { value: '1', label: 'Preseason', entries: ['Hall of Fame Weekend', 'Preseason Week 1', 'Preseason Week 2', 'Preseason Week 3'].map((l, i) => ({ value: String(i + 1), label: l, startDate: day(-35 + 7 * i) })) },
    { value: '2', label: 'Regular Season', entries: Array.from({ length: 18 }, (_, i) => ({ value: String(i + 1), label: 'Week ' + (i + 1), startDate: day(7 * i) })) },
    { value: '3', label: 'Postseason', entries: ['Wild Card', 'Divisional Round', 'Conference Championship', 'Super Bowl'].map((l, i) => ({ value: String(i + 1), label: l, startDate: day(126 + 7 * i) })) }];
  const scoring = JSON.parse(fs.readFileSync(path.join(DIR, 'fixtures.json'), 'utf8')).filter(x => /^(pass_td|run_td|fg_good)$/.test(x.type) && x.i === 0).map(x => x.game);
  return { scoring, sb: { season: { year: 2026, type: 2 }, week: { number: wk, teamsOnBye: [{ id: '28', abbreviation: 'WSH', displayName: 'Washington Commanders', name: 'Commanders' }, { id: '4', abbreviation: 'CIN', displayName: 'Cincinnati Bengals', name: 'Bengals' }] }, events, leagues: [{ calendar: cal }] }, sums, main: games[0].header.id, wk };
}

/* Before kickoff ESPN adds season leaders, the two divisions' standings and season averages (box score);
   one rival in the division plays in a live game, so its record must wait. Shapes as ESPN sent them (Dec 2026). */
function pregame(sum, c, liveEv) {
  sum.drives = { previous: [] };
  const roster = JSON.parse(fs.readFileSync(path.join(DIR, '..', 'players.json'), 'utf8')), R = roster.p || roster.players || roster;
  const ids = Object.keys(R), ofTeam = ab => ids.filter(id => (R[id].team || R[id].t) === ab);
  const rival = liveEv.competitions[0].competitors[0].team;
  const lines = [['passingYards', 'YDS', '2,763', '264/395, 19 TD, 11 INT'], ['rushingYards', 'YDS', '812', '171 CAR, 4.7 AVG, 6 TD'], ['receivingYards', 'YDS', '1,024', '71 REC, 14.4 AVG, 7 TD'], ['sacks', 'SACK', '9.5', '9.5 SACK, 31 TOT'], ['totalTackles', 'TOT', '88', '88 TOT, 52 SOLO']];
  /* The second team's leaders have smaller numbers (0.8x), so the two cards show different ranks. */
  sum.leaders = c.competitors.map((t, k) => ({ team: t.team, leaders: lines.map((l, i) => { const id = ofTeam(t.team.abbreviation)[i] || '9' + i;
    const v = Math.round(+l[2].replace(',', '') * (k ? 8 : 10)) / 10;
    return { name: l[0], displayName: l[0], leaders: [{ value: v, displayValue: l[3], summary: l[3], mainStat: { value: v.toLocaleString('en-US'), label: l[1] },
      athlete: { id, displayName: 'Christian McCaffrey-Longname ' + i, shortName: 'C. McCaffrey' + i, jersey: String(10 + i), position: { abbreviation: ['QB', 'RB', 'WR', 'DE', 'LB'][i] } } }] }; }) }));
  /* ESPN's standings rows carry the id and only the city as "team". */
  const entry = (tm, w, l) => ({ team: tm.location || String(tm.displayName).split(' ').slice(0, -1).join(' '), id: String(tm.id), stats: [{ name: 'wins', value: w }, { name: 'losses', value: l }, { name: 'overall', summary: w + '-' + l, displayValue: w + '-' + l }] });
  const away = c.competitors.find(t => t.homeAway === 'away').team, home = c.competitors.find(t => t.homeAway === 'home').team;
  const fill = [{ displayName: 'New York Jets', id: 20, abbreviation: 'NYJ' }, { displayName: 'Miami Dolphins', id: 15, abbreviation: 'MIA' }, { displayName: 'Buffalo Bills', id: 2, abbreviation: 'BUF' }]
    .filter(f => ![away, home, rival].some(t => t.abbreviation === f.abbreviation));
  sum.standings = { groups: [
    { header: '2026 NFC West Standings', standings: { entries: [entry(away, 7, 4), entry(rival, 10, 1), entry(fill[0], 3, 8)] } },
    { header: '2026 AFC West Standings', standings: { entries: [entry(fill[1], 6, 5), entry(home, 8, 3)] } }] };
  const st = [['totalPointsPerGame', 'Points Per Game', '25.6', '22.1'], ['yardsPerGame', 'Total Yards', '390.8', '344.0'], ['passingYardsPerGame', 'Yards Passing', '262.1', '240.5'],
    ['rushingYardsPerGame', 'Yards Rushing', '128.7', '103.5'], ['totalPointsPerGameAllowed', 'Points Allowed Per Game', '16.0', '21.4'], ['yardsPerGameAllowed', 'Yards Allowed', '309.7', '330.2']];
  sum.boxscore = { teams: c.competitors.map((t, k) => ({ team: t.team, statistics: st.map(s => ({ name: s[0], label: s[1], displayValue: s[2 + k] })) })), players: [] };
  /* The injury report: the away team has three (one hurt after kickoff, which must never show), the home team none. */
  const kick = Date.parse(sum.header.competitions[0].date), hurt = (n, status, ago, type) => ({ status, date: new Date(kick - ago).toISOString(),
    athlete: { id: ofTeam(away.abbreviation)[n] || '8' + n, displayName: 'Injured Player-Longname ' + n, jersey: String(80 + n), position: { abbreviation: 'WR' } }, details: { type, returnDate: '2026-12-27' } });
  sum.injuries = [{ team: away, injuries: [hurt(5, 'Injured Reserve', 9e8, 'Knee - ACL'), hurt(6, 'Questionable', 9e7, 'Hamstring'), hurt(7, 'Out', 2e8, 'Ankle'), hurt(8, 'Out', -6e4, 'Concussion')] }, { team: home, injuries: [] }];
  sum.fpi = { teams: c.competitors.map((t, k) => ({ team: { id: t.team.id, abbreviation: t.team.abbreviation }, categories: [{ name: 'projections', values: k ? [12.006, 4.979, 6.8, null, 44.4, 99.8, 63.4, 18.7, 8.8, 34.5] : [10.388, 6.592, 3.2, null, 0.3, 62.5, 41.7, 10.1, 5.3, 20.0] }] })) };
}

/* ESPN's league leaders (top 100 per stat) with the pregame game's key players at their numbers. */
function leagueLeaders(M) {
  const pre = Object.values(M.sums).find(s => s.fpi);
  return { categories: ['passingYards', 'rushingYards', 'receivingYards', 'sacks', 'totalTackles'].map((name, i) => {
    const mine = pre.leaders.map(t => t.leaders[i].leaders[0]).map(l => ({ id: l.athlete.id, value: l.value }));
    const all = Array.from({ length: 60 }, (_, k) => ({ id: '77' + k, value: Math.round(mine[0].value * (1.4 - (k + 0.37) / (30 + 15 * i)) * 10) / 10 })).concat(mine).sort((a, b) => b.value - a.value);
    return { name, leaders: all.map(x => ({ value: x.value, athlete: { $ref: 'http://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/athletes/' + x.id + '?lang=en' } })) };
  }) };
}

/* ESPN's league team stats table (byteam) for 32 teams, the pregame game's two teams with their pregame numbers. */
function leagueTable(M) {
  const pre = Object.values(M.sums).find(s => s.fpi), ids = pre.boxscore.teams.map(t => String(t.team.id)), num = (k, n) => +pre.boxscore.teams[k].statistics.find(s => s.name === n).displayValue;
  const row = (id, k) => ({ team: { id }, categories: [
    { name: 'passing', splitId: '0', values: k < 0 ? [330, 220, 21] : [num(k, 'yardsPerGame'), num(k, 'passingYardsPerGame'), num(k, 'totalPointsPerGame')] },
    { name: 'passing', splitId: '900', values: k < 0 ? [330, 220, 21] : [num(k, 'yardsPerGameAllowed'), 200, num(k, 'totalPointsPerGameAllowed')] },
    { name: 'rushing', splitId: '0', values: [k < 0 ? 110 : num(k, 'rushingYardsPerGame')] }] });
  const teams = ids.map((id, k) => row(id, k)); for (let i = 1; teams.length < 32; i++) if (!ids.includes(String(900 + i))) teams.push(row(String(900 + i), -1));
  return { categories: [{ name: 'passing', names: ['yardsPerGame', 'netPassingYardsPerGame', 'totalPointsPerGame'] }, { name: 'rushing', names: ['rushingYardsPerGame'] }], teams };
}

/* A team's season as ESPN's team schedule sends it: two finished games (one long ago, one just now, whose
   result must wait), one live, one to come. */
function teamSchedule(id) {
  const ids = Object.fromEntries([...fs.readFileSync(path.join(DIR, '..', 'teamcard.js'), 'utf8').match(/IDS=\{([^}]+)\}/)[1].matchAll(/(\w+):(\d+)/g)].map(m => [m[2], m[1]]));
  const tm = { id, abbreviation: ids[id], displayName: 'Team' }, op = n => ({ id: String(n), abbreviation: ['SF', 'SEA', 'ARI', 'KC'][n % 4], displayName: 'Opp' });
  const ev = (wk, days, state, a, b) => ({ id: '9' + wk, date: new Date(Date.now() + days * 864e5).toISOString(), week: { number: wk, text: 'Week ' + wk },
    competitions: [{ status: { type: { state } }, competitors: [{ homeAway: 'home', team: Object.assign({}, tm, { abbreviation: tm.abbreviation }), score: a == null ? undefined : { value: a, displayValue: String(a) } },
      { homeAway: 'away', team: op(wk), score: b == null ? undefined : { value: b, displayValue: String(b) } }] }] });
  return { events: [ev(1, -60, 'post', 27, 7), ev(2, -0.05, 'post', 30, 3), ev(3, 0, 'in'), ev(4, 7, 'pre')] };
}

/* Flags for what is on screen right now (runs in the page). */
const FLAGS = () => {
  const W = innerWidth, H = innerHeight, out = [], seen = new Set();
  const name = el => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : '')) + (el.textContent ? ' "' + el.textContent.trim().slice(0, 24) + '"' : '');
  /* The part of an element not clipped by a scrolling or hidden-overflow parent, or by the screen. */
  const visRect = el => {
    const r = el.getBoundingClientRect(); let x0 = Math.max(0, r.left), y0 = Math.max(0, r.top), x1 = Math.min(W, r.right), y1 = Math.min(H, r.bottom);
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p); if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const q = p.getBoundingClientRect(); x0 = Math.max(x0, q.left); y0 = Math.max(y0, q.top); x1 = Math.min(x1, q.right); y1 = Math.min(y1, q.bottom);
    }
    return x1 - x0 >= 1 && y1 - y0 >= 1 ? { x: (x0 + x1) / 2, y: (y0 + y1) / 2 } : null;
  };
  const shown = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !!visRect(el); };
  /* Inside a real sideways scroller (the ticker row, a wide stats table): content may run past the screen. */
  const sideways = el => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll') && p.scrollWidth > p.clientWidth + 1) return true; } return false; };
  const add = (k, el) => { const s = k + ': ' + name(el); if (!seen.has(s)) { seen.add(s); out.push(s); } };
  for (const el of document.querySelectorAll('body *')) {
    if (!shown(el) || sideways(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) add('wider than the screen', el);
  }
  for (const el of document.querySelectorAll('button,a[href],select,input,summary,[role=switch]')) {
    if (!shown(el) || el.closest('[aria-hidden=true]')) continue;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el), c = visRect(el);
    const top = document.elementFromPoint(c.x, c.y);
    if (top && top !== el && !el.contains(top) && !top.contains(el) && !(el.closest('label') && el.closest('label').contains(top))) continue; /* under a sheet or overlay */
    const lab = el.closest('label'), h = Math.max(r.height, lab ? lab.getBoundingClientRect().height : 0);
    if (h < 43.5) add('tap target ' + Math.round(h) + ' px tall', el);
    if ((r.left < 8 || W - r.right < 8) && !sideways(el) && !el.closest('.chart,.dock,.dongview')) add('control ' + Math.round(Math.min(r.left, W - r.right)) + ' px from the edge', el);
    if (/^(select|input)$/i.test(el.tagName) && !/^(hidden|range)$/i.test(el.type || '') && cs.appearance !== 'none' && cs.webkitAppearance !== 'none') add('native look', el);
  }
  for (const el of document.querySelectorAll('body *')) {
    if (!shown(el) || !el.childNodes.length || [...el.childNodes].every(n => n.nodeType !== 3 || !n.textContent.trim())) continue;
    const cs = getComputedStyle(el);
    if (el.scrollWidth > el.clientWidth + 1 && cs.overflowX === 'hidden' && cs.textOverflow !== 'ellipsis') add('text cut off', el);
  }
  return out;
};
/* Runs FLAGS at every scroll position: the page, then each scrolling sheet, list or row (down, and sideways
   for rows), and puts every scroll position back afterwards. */
const SCAN = async () => {
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const root = document.scrollingElement, all = new Set(), run = () => window.__FLAGS().forEach(f => all.add(f));
  const scrolls = el => { const cs = getComputedStyle(el), r = el.getBoundingClientRect(); if (!r.width || !r.height || cs.visibility === 'hidden') return false;
    return (/auto|scroll/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) || (/auto|scroll/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1); };
  const boxes = [root, ...[...document.querySelectorAll('body *')].filter(scrolls)];
  const saved = boxes.map(b => [b.scrollTop, b.scrollLeft]);
  run();
  for (const b of boxes) {
    const isRoot = b === root, vh = isRoot ? innerHeight : b.clientHeight, vw = isRoot ? innerWidth : b.clientWidth;
    if (!isRoot) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    for (let y = 0; ; y = Math.min(y + vh * 0.8, b.scrollHeight - vh)) {
      for (let x = 0; ; x = Math.min(x + vw * 0.8, b.scrollWidth - vw)) {
        b.scrollTo({ top: y, left: x, behavior: 'instant' }); await frame(); run();
        if (x >= b.scrollWidth - vw - 1) break;
      }
      if (y >= b.scrollHeight - vh - 1) break;
    }
  }
  boxes.forEach((b, i) => b.scrollTo({ top: saved[i][0], left: saved[i][1], behavior: 'instant' })); await frame();
  return [...all];
};

(async () => {
  const M = mock(), sbTxt = JSON.stringify(M.sb), b = await B.launch({ gl: true });
  const shots = [], flags = {}, errors = [];
  for (const scheme of ['light', 'dark']) {
    const pg = await B.open(b, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, hasTouch: true, three: 'real', fonts: 'allow', errors,
      espn: u => { const ts = u.match(/teams\/(\d+)\/schedule/); if (ts) return teamSchedule(ts[1]);
        if (/statistics\/byteam/.test(u)) return leagueTable(M);
        if (/\/leaders\?/.test(u)) return leagueLeaders(M);
        if (/powerindex/.test(u)) return Object.values(M.sums).find(s => s.fpi).fpi; const m = u.match(/event=(\d+)/); return m ? M.sums[m[1]] || {} : sbTxt; },
      init: fav => { localStorage.clear(); localStorage.setItem('db_delay', '45'); localStorage.setItem('db_fav', fav); localStorage.setItem('db_scores', 'true'); },
      initArg: M.sb.events[0].competitions[0].competitors[0].team.abbreviation });
    await pg.addInitScript('window.__FLAGS = ' + FLAGS.toString());
    /* The league table from before this week (ranks.json from the data branch), for the pregame game's week. */
    await pg.route(/\/ranks\.json/, r => { const h = Object.values(M.sums).find(s => s.fpi).header || {};
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ season: +h.season.year, type: +h.season.type, week: +(h.week != null ? h.week : h.competitions[0].week), table: leagueTable(M),
        players: Object.fromEntries(leagueLeaders(M).categories.map(c => [c.name, Object.fromEntries(c.leaders.map(l => [l.athlete.$ref.match(/athletes\/(\d+)/)[1], l.value]))])) }) }); });
    const snap = async (label, prep) => {
      if (prep) await prep(); await B.settle(pg);
      const f = path.join(OUT, 'ui-' + scheme + '-' + label + '.png'); await pg.screenshot({ path: f });
      shots.push({ f, label: scheme + ' · ' + label }); flags[scheme + ' · ' + label] = await pg.evaluate(SCAN);
    };
    await pg.goto(B.pageUrl(SUB)); await pg.waitForSelector('#games .game', { timeout: 30000 });
    await snap('game list');
    await snap('welcome name', () => pg.evaluate(() => { localStorage.removeItem('db_name'); ChatUI.welcome(true); }));
    await pg.evaluate(() => { document.getElementById('welcomeLater').click(); localStorage.setItem('db_name', '"Mads"'); });
    if (scheme === 'light') {
      const r = await pg.evaluate(() => { const out = [], keep = S.favs.slice();
        const evs = LS.data.events, abs = [evs[1], evs[2]].map(e => e.competitions[0].competitors[0].team.abbreviation);
        const favIds = evs.filter(e => e.competitions[0].competitors.some(c => abs.includes(c.team.abbreviation))).map(e => String(e.id));
        S.favs = abs; save('db_favs', S.favs); LS.html = ''; renderList();
        const rows = [...document.querySelectorAll('#games [href^="#g-"]')], isFav = r => favIds.includes(r.getAttribute('href').slice(3));
        const favs = rows.map((r, i) => isFav(r) ? i : -1).filter(i => i >= 0), others = rows.map((r, i) => isFav(r) ? -1 : i).filter(i => i >= 0);
        if (favs.length < 2) out.push('your teams: expected both picked teams\' games in the list (' + abs.join(', ') + ', ' + favs.length + ' rows)');
        else if (!favs.every(i => rows[i].querySelector('.star'))) out.push('your teams: a picked team\'s game has no star');
        else if (others.length && Math.max(...favs) > Math.min(...others)) out.push('your teams: picked teams\' games are not pinned on top');
        S.favs = keep; save('db_favs', S.favs); LS.html = ''; renderList(); return out; });
      flags['light · your teams behaviour'] = r;
    }
    /* One sheet component: every sheet has the grab handle and ✕ top left, and swipe-down closes it. */
    if (scheme === 'light') flags['light · sheets behave the same'] = await pg.evaluate(async () => { const out = [], wait = ms => new Promise(f => setTimeout(f, ms));
      const sheets = [['sheet', () => sheet(true)], ['weekSheet', () => weeksOpen(true)], ['teamSheet', () => teamsOpen(true)], ['favSheet', () => favsOpen(true)], ['nameSheet', () => ChatUI.welcome(true)], ['dongView', () => dongMsg('Test', 'Hello')]];
      for (const [id, open] of sheets) {
        open(); await wait(450); const el = document.getElementById(id), x = el.querySelector('.sx'), g = el.querySelector('.grip');
        if (el.hidden) { out.push(id + ': did not open'); continue; }
        if (!x) { out.push(id + ': no ✕ button'); continue; }
        const r = x.getBoundingClientRect(), head = el.querySelector('.sheethead,.dvh').getBoundingClientRect();
        if (r.left - head.left > 20 || r.width < 43 || r.height < 43) out.push(id + ': ✕ is not top left and 44 px');
        if (!g || !g.getBoundingClientRect().width) out.push(id + ': no grab handle');
        const ev = (t, y) => g.dispatchEvent(new PointerEvent(t, { clientY: y, pointerId: 5, bubbles: true }));
        ev('pointerdown', 300); for (let i = 1; i <= 4; i++) { ev('pointermove', 300 + 15 * i); await wait(40); } ev('pointerup', 360); await wait(450);
        if (el.hidden || el.style.transform) out.push(id + ': a short drag closed it or left it displaced');
        ev('pointerdown', 300); for (let i = 1; i <= 4; i++) { ev('pointermove', 300 + 150 * i); await wait(40); } ev('pointerup', 900); await wait(450);
        if (!el.hidden) out.push(id + ': swipe down did not close it');
        el.hidden = true; document.getElementById('scrim').hidden = true; await wait(350);
      }
      return out; });
    await snap('week picker', () => pg.click('#wkSel'));
    await pg.keyboard.press('Escape');
    await snap('settings', () => pg.click('#openSettings2'));
    await snap('your teams', async () => { await pg.click('#openFavs'); await pg.evaluate(() => { document.querySelectorAll('#favList .tchip')[0].click(); }); });
    await pg.evaluate(() => { document.querySelectorAll('#favList .tchip')[0].click(); });
    await pg.click('#favDone');
    await snap('teams', () => pg.click('#openTeams'));
    await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape');
    await pg.goto(B.pageUrl(SUB, '#g-' + M.main));
    await pg.waitForFunction(() => S.sum && document.querySelector('#drives button.drive') && document.querySelector('#drives .dcard'), null, { timeout: 30000 }); await B.settle(pg);
    await snap('game view');
    /* Drive card behaviour (spec drive-card), once, in the light pass. */
    if (scheme === 'light') {
      const r = await pg.evaluate(async () => {
        const out = [], ok = (n, c, d) => { if (!c) out.push(n + (d ? ' (' + d + ')' : '')); };
        const card = document.querySelector('#drives .dcard'), rp = card.querySelector('.dc-rp'), prev = card.querySelector('.dc-prev'), next = card.querySelector('.dc-next'), num = card.querySelector('.dc-n'), img = card.querySelector('.dc-c img');
        ok('drive card: opens on the still picture', /Replay drive/.test(rp.textContent) && !img.hidden && num.textContent === '' && !S.replay, rp.textContent);
        rp.click(); await new Promise(f => setTimeout(f, 150));
        ok('drive card: Replay starts a replay with stepping off', /Stop/.test(rp.textContent) && prev.disabled && next.disabled, rp.textContent);
        ok('drive card: the game view pauses while it replays', !!S.replay);
        rp.click(); await new Promise(f => setTimeout(f, 50));
        ok('drive card: Stop goes back to the still picture', /Replay drive/.test(rp.textContent) && !img.hidden && !S.replay, rp.textContent);
        next.click(); const n1 = num.textContent; const tx = card.querySelector('.dc-tx'); prev.click(); const n2 = num.textContent; next.click(); const n3 = num.textContent;
        ok('drive card: stepping shows the play\'s full text', !!tx && !tx.hidden && tx.textContent.length > 10, tx && tx.textContent);
        ok('drive card: the arrows step between plays', !!n1 && n1 !== n2 && n3 === n1 && /Whole drive/.test(rp.textContent), [n1, n2, n3].join(' / '));
        ok('drive card: the game view pauses while stepping', !!S.replay);
        rp.click();
        ok('drive card: Whole drive goes back to the still picture and the game view resumes', /Replay drive/.test(rp.textContent) && num.textContent === '' && !S.replay, rp.textContent);
        ok('drive card: the full text hides on the still picture', tx.hidden);
        return out;
      });
      flags['light · drive card behaviour'] = r;
    }
    if (scheme === 'light') {
      const r = await pg.evaluate(async gs => { const out = [], card = () => document.querySelector('#drives .dcard');
        /* Main game first: other games' scores go to the dock at the bottom; the chart doesn't move. */
        const top0 = card().getBoundingClientRect().top;
        scoreShow(gs.map((g, i) => ({ j: g, p: allPlays(g).filter(p => p.scoringPlay).pop(), gid: 'ui' + i }))); await new Promise(f => setTimeout(f, 200));
        const dock = document.getElementById('dock'), dr = dock.getBoundingClientRect();
        if (dock.hidden || dr.bottom < innerHeight - 4) out.push('main game first: the other games are not in a dock at the bottom');
        if (Math.abs(card().getBoundingClientRect().top - top0) > 1) out.push('main game first: other games\' scores moved the main chart');
        /* Syncing: tapping a play as it happens on TV adds the time since it appeared to the delay. */
        let nw = null; for (let k = S.V.last; k >= 0; k--) if (!isNonPlay(S.V.plays[k])) { nw = S.V.plays[k]; break; }
        if (nw) { delete S.synced[nw.id]; S.shownAt[nw.id] = Date.now() - 8000; S.keys.drives = null; render(); }
        const b = document.querySelector('[data-sync]');
        if (!b) out.push('sync: no play to sync to in the game view');
        else { const d0 = S.delay; b.click();
          if (S.delay !== d0 + 8) out.push('sync: the delay grew by ' + (S.delay - d0) + ' s instead of 8'); setDelay(d0); }
        /* Charts use the page's fonts. */
        const fonts = [], d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font');
        Object.defineProperty(CanvasRenderingContext2D.prototype, 'font', { configurable: true, get: d.get, set(v) { fonts.push(v); d.set.call(this, v); } });
        try { DriveCore.still(S.spec3d, false); } finally { Object.defineProperty(CanvasRenderingContext2D.prototype, 'font', d); }
        const off = [...new Set(fonts.filter(f => !/Big Shoulders Display|Work Sans/.test(f)))];
        if (!fonts.length) out.push('fonts: the chart drew no text'); else if (off.length) out.push('fonts: chart text not in the page fonts: ' + off.slice(0, 3).join(' | '));
        return out; }, M.scoring);
      flags['light · game view behaviour'] = r;
    }
    await snap('drive list', () => pg.evaluate(() => { const d = document.querySelector('#drives .qhead'); if (d) d.scrollIntoView({ block: 'start' }); }));
    await snap('stepping', () => pg.evaluate(() => { scrollTo(0, 0); const n = document.querySelector('#drives .dc-prev'); if (n) n.click(); }));
    await pg.evaluate(() => { const r = document.querySelector('#drives .dc-rp'); if (r && r.textContent === 'Whole drive') r.click(); });
    await snap('ticker card', () => pg.evaluate(() => { const vis = allPlays(S.sum).filter(p => S.V.ids[p.id] && !isNonPlay(p)), ps = vis.filter(p => p.scoringPlay), p = ps.length ? ps[ps.length - 1] : vis[vis.length - 1]; if (p) dongOpen({ j: S.sum, p: p }); const n = document.querySelector('#dvChart .dc-next'); if (n) n.click(); }));
    /* The drive card must offer the same controls wherever it appears. */
    const cardDiff = await pg.evaluate(() => { const k = el => el ? ['.cap', '.dc-rp', '.dc-prev', '.dc-next', '.dc-n', '.dc-c img'].filter(s => el.querySelector(s)).join(' ') : 'none';
      const a = k(document.querySelector('#drives .dcard')), b = k(document.querySelector('#dvChart .dcard')); return a === b ? null : 'drive card differs: game [' + a + '] vs ticker [' + b + ']'; });
    if (cardDiff) flags[scheme + ' · ticker card'].push(cardDiff);
    if (scheme === 'light') {
      const r = await pg.evaluate(() => { const v = document.getElementById('dongView'), c = v && v.querySelector('.dcard'), st = document.getElementById('dvStory'), out = [];
        if (!c) out.push('ticker card: no drive card in the ticker sheet');
        else if (st && c.contains(st)) out.push('ticker card: the story sits inside the card');
        else if (st && !st.hidden && !st.textContent.trim()) out.push('ticker card: the story outside the card is empty');
        else if (st && !st.hidden && !st.querySelector('.pf')) out.push('ticker card: the top contributors show no face cards');
        return out; });
      flags['light · ticker extras outside the card'] = r;
    }
    await pg.evaluate(() => dongClose());
    await snap('scoring list', () => pg.evaluate(gs => { const items = gs.map((g, i) => ({ j: g, p: allPlays(g).filter(p => p.scoringPlay).pop(), gid: 'ui' + i }));
      DG.game = { title: 'Scores', sub: 'Q3 8:42', items: items }; dongGame(); }, M.scoring));
    await pg.evaluate(() => dongClose());
    /* GameDay chat: the panel over the lower screen with a conversation (demo backend), the people here expanded, a mention. */
    await snap('chat panel', () => pg.evaluate(async () => {
      scrollTo(0, 0); setDelay(45); ChatUI.open();
      while (!ChatUI.debug.state().connected) await new Promise(f => setTimeout(f, 50));
      const c = ChatUI.debug.conn(), old = Date.now() - 120000;
      c.say(0, 'Did you see that run?', old); c.say(1, '@Mads that flag was brutal, no way that was holding', old + 1000); c.say(0, 'x'.repeat(120) + ' a very long message that has to wrap over several lines on a narrow phone', old + 2000);
      document.getElementById('chatInput').value = 'Totally agree'; document.getElementById('chatForm').requestSubmit();
      await new Promise(f => setTimeout(f, 5600)); ChatUI.refresh();   /* the friends join after a few seconds: small grey lines */
      ChatUI.alert('uiA', { kind: 'TD', who: 'Bills', line: 'BUF 21–14 MIA', col: { bg: '#00338d', ink: '#fff' } });
      document.getElementById('chatHereBtn').click();
    }));
    if (scheme === 'light') flags['light · chat behaviour'] = await pg.evaluate(async () => { const out = [], q = id => document.getElementById(id);
      const panel = q('chatPanel').getBoundingClientRect(), card = document.querySelector('#chatCard .dcard'), cr = card && card.getBoundingClientRect(), inp = q('chatInput').getBoundingClientRect(), lr = q('chatLog').getBoundingClientRect();
      if (!cr || cr.height < 40) out.push('chat: the drive card is not in the chat sheet');
      else {
        if (cr.top < panel.top || cr.bottom > lr.top + 1) out.push('chat: the drive card is not at the top of the chat sheet, above the messages');
        if (cr.left < -0.5 || cr.right > innerWidth + 0.5) out.push('chat: the drive card is cut off sideways (' + Math.round(cr.left) + '..' + Math.round(cr.right) + ')');
        if (card.querySelector('.dc-c img').getBoundingClientRect().width < 150) out.push('chat: the chart is too small');
        if (!card.querySelector('.dc-next') || !document.getElementById('c3d') || !q('chatCard').contains(document.getElementById('c3d'))) out.push('chat: the card in the sheet is not the live, steppable card');
      }
      if (document.querySelector('#drives .dcard')) out.push('chat: a second drive card is left in the page behind');
      if (panel.top > 60 || panel.top < 0) out.push('chat: the sheet should cover nearly the whole screen (top ' + Math.round(panel.top) + ')');
      if (inp.bottom > innerHeight + 1 || inp.top < panel.top) out.push('chat: the box is not at the bottom of the screen');
      if (document.documentElement.scrollHeight > innerHeight + 1 && getComputedStyle(document.body).overflow !== 'hidden') out.push('chat: the page behind can scroll');
      { const ps = allPlays(S.sum), V = Delay.visible(ps, Date.now()), latest = Delay.receivedAt(ps[V.last]), c0 = ChatUI.debug.conn();
        c0.say(0, 'ZZtag reacting to an earlier play', latest - 1); ChatUI.refresh();
        const m = [...q('chatLog').querySelectorAll('.cm')].filter(e => /ZZtag/.test(e.textContent))[0];
        if (!m) out.push('chat: a message due now did not show'); else if (!m.querySelector('.ct')) out.push('chat: a message about an earlier play has no play tag');
        const same = c0.say(1, 'ZZnotag same play', latest + 1); ChatUI.refresh();
        const m2 = [...q('chatLog').querySelectorAll('.cm')].filter(e => /ZZnotag/.test(e.textContent))[0];
        if (m2 && m2.querySelector('.ct')) out.push('chat: a message about the newest play has a play tag'); }
      if (q('chatHere').hidden || !/Tom|Lise/.test(q('chatHere').textContent)) out.push('chat: the people here are not listed inline');
      if (!q('chatLog').querySelector('.cm.hit')) out.push('chat: a message mentioning you is not highlighted');
      if (!q('chatLog').querySelector('.cs')) out.push('chat: no join line');
      if ([...document.querySelectorAll('.sheet:not(#chatPanel)')].some(e => !e.hidden)) out.push('chat: a sheet is open on top of the chat');
      /* scrolled up: a new due message gives the pill, not a jump; a held one gives nothing */
      const log = q('chatLog'); log.style.maxHeight = '60px'; log.scrollTop = 0; const c = ChatUI.debug.conn(), t = Date.now(), top0 = log.scrollTop;
      c.say(0, 'ZZhold held message', t - 10000); ChatUI.refresh(); if (!q('chatNew').hidden) out.push('chat: a message that is not due shows the new-messages pill');
      c.say(1, 'ZZdue due message', t - 90000); ChatUI.refresh(); if (q('chatNew').hidden) out.push('chat: no new-messages pill when scrolled up'); if (log.scrollTop !== top0) out.push('chat: the list jumped while scrolled up');
      log.style.maxHeight = ''; q('chatNew').click();
      q('chatInput').value = 'hi @'; q('chatInput').dispatchEvent(new Event('input')); if (q('chatSug').hidden) out.push('chat: typing @ shows no name suggestions');
      q('chatInput').value = ''; q('chatInput').dispatchEvent(new Event('input'));
      return out; });
    if (scheme === 'light') flags['light · chat alert behaviour'] = await pg.evaluate(async () => { const out = [], q = id => document.getElementById(id), wait = ms => new Promise(f => setTimeout(f, ms));
      const line = q('chatLog').querySelector('.ca'); if (!line) return ['chat alert: no alert line in the chat'];
      const orig = window.dockOpen; window.dockOpen = gid => { dongMsg('Game ' + gid, 'opened'); };
      q('chatLog').scrollTop = 20; const keep = q('chatLog').scrollTop;
      line.click(); await wait(450);
      if (q('dongView').hidden) out.push('chat alert: tapping the line did not open the game view');
      if (!q('chatPanel').hidden) out.push('chat alert: the chat did not step aside in the phone split');
      dongClose(); await wait(450);
      if (q('chatPanel').hidden) out.push('chat alert: the chat did not come back after the sheet closed');
      if (Math.abs(q('chatLog').scrollTop - keep) > 2) out.push('chat alert: the chat lost its scroll position (' + keep + ' to ' + q('chatLog').scrollTop + ')');
      window.dockOpen = orig; return out; });
    if (scheme === 'light') flags['light · chat header and drag'] = await pg.evaluate(async () => { const out = [], q = id => document.getElementById(id), wait = ms => new Promise(f => setTimeout(f, ms));
      const x = q('chatClose').getBoundingClientRect(), h = q('chatHereBtn').getBoundingClientRect(), hd = document.querySelector('#chatPanel .sheethead').getBoundingClientRect(), gr = document.querySelector('#chatPanel .grip').getBoundingClientRect();
      if (x.left > 30 || x.right > h.left) out.push('chat header: the close button is not at the top left');
      if (!gr.width) out.push('chat header: no grab handle in the phone split');
      ChatUI.alert('uiC', { kind: 'TD', who: 'Bills', line: 'BUF 28–14 MIA', col: null }, { bg: '#00338d', edge: true });
      const bn = q('chatBanner').getBoundingClientRect(); if (bn.top < hd.bottom - 1) out.push('chat banner: it covers the chat header');
      const ev = (t, y, ts) => document.querySelector('#chatPanel .grip').dispatchEvent(new PointerEvent(t, { clientY: y, pointerId: 7, bubbles: true, timeStamp: ts }));
      const drag = async (dist, ms) => { ev('pointerdown', 500, 0); for (let i = 1; i <= 5; i++) { ev('pointermove', 500 + dist * i / 5, ms * i / 5); await wait(ms / 5); } ev("pointerup", 500 + dist, ms); };
      await drag(20, 600); await wait(450);
      if (q('chatPanel').hidden || q('chatPanel').style.transform) out.push('chat drag: a short slow drag did not snap back');
      await drag(300, 300); await wait(450);
      if (!q('chatPanel').hidden) out.push('chat drag: a long drag did not close the chat');
      ChatUI.open(); await wait(450);
      await drag(40, 40); await wait(450);
      if (!q('chatPanel').hidden) out.push('chat drag: a fast flick did not close the chat');
      ChatUI.open(); await wait(450);
      const log = q('chatLog'); log.dispatchEvent(new PointerEvent('pointerdown', { clientY: 500, pointerId: 8, bubbles: true })); log.dispatchEvent(new PointerEvent('pointermove', { clientY: 900, pointerId: 8, bubbles: true }));
      if (q('chatPanel').style.transform) out.push('chat drag: the message list started a drag');
      return out; });
    /* Short viewport (keyboard up): the chart scales down, the box stays visible. */
    await pg.setViewportSize({ width: 390, height: 430 }); await B.settle(pg);
    await snap('chat keyboard', () => pg.evaluate(() => { document.getElementById('chatInput').focus(); }));
    if (scheme === 'light') flags['light · chat keyboard behaviour'] = await pg.evaluate(() => { const out = [], q = id => document.getElementById(id), card = document.querySelector('#chatCard .dcard').getBoundingClientRect(), inp = q('chatInput').getBoundingClientRect(), log = q('chatLog').getBoundingClientRect();
      if (inp.bottom > innerHeight + 1 || inp.height < 40) out.push('chat keyboard: the box is off screen');
      if (card.height < 60 || card.bottom > log.top + 1) out.push('chat keyboard: the drive card is gone or overlaps the messages (' + Math.round(card.height) + ' px)');
      if (log.height < 60) out.push('chat keyboard: the message list is too short (' + Math.round(log.height) + ' px)');
      return out; });
    await pg.setViewportSize({ width: 390, height: 844 }); await B.settle(pg);
    /* Wide: the chat is a column on the right, the game view next to it stays usable (tabs, drives). */
    await pg.setViewportSize({ width: 1100, height: 800 }); await B.settle(pg);
    await snap('chat wide', () => pg.evaluate(() => { document.getElementById('chatLog').scrollTop = 1e6; }));
    if (scheme === 'light') flags['light · chat wide behaviour'] = await pg.evaluate(() => { const out = [], q = id => document.getElementById(id), p = q('chatPanel').getBoundingClientRect(), main = document.querySelector('#gameView > main').getBoundingClientRect();
      if (p.left < innerWidth - 345 || p.height < innerHeight - 2) out.push('chat wide: not a column on the right (left ' + Math.round(p.left) + ')');
      if (main.right > p.left + 1 || main.width < 420) out.push('chat wide: the game view is squeezed or under the chat (' + Math.round(main.width) + ' px)');
      if (!document.querySelector('.tabs').offsetParent || !document.querySelector('#drives button.drive').offsetParent) out.push('chat wide: the tabs or the drive list are hidden');
      if (!document.querySelector('#drives .dcard') || document.querySelector('#chatCard .dcard')) out.push('chat wide: the drive card should stay in the game view');
      return out; });
    if (scheme === 'light') flags['light · chat wide alert'] = await pg.evaluate(async () => { const out = [], q = id => document.getElementById(id), wait = ms => new Promise(f => setTimeout(f, ms));
      ChatUI.alert('uiB', { kind: 'FG', who: 'Dolphins', line: 'BUF 21–17 MIA', col: { bg: '#008e97', ink: '#fff' } });
      const orig = window.dockOpen; window.dockOpen = gid => { dongMsg('Game ' + gid, 'opened'); };
      q('chatBanner').click(); await wait(450);
      if (q('dongView').hidden) out.push('chat alert wide: tapping the banner did not open the game view');
      if (q('chatPanel').hidden) out.push('chat alert wide: the chat closed (it should stay)');
      if (q('dongView').getBoundingClientRect().right > q('chatPanel').getBoundingClientRect().left + 1) out.push('chat alert wide: the sheet covers the chat column');
      dongClose(); await wait(450); window.dockOpen = orig; return out; });
    await pg.setViewportSize({ width: 390, height: 844 });
    await pg.evaluate(() => ChatUI.close());
    /* Drive list (owner's choice, Dec 2026): one row per drive; a row puts that drive in the chart, Back to live returns.
       Run after the chat checks: while an earlier drive is in the chart the live animation waits, which would upset the checks above. */
    if (scheme === 'light') flags['light · drive list behaviour'] = await pg.evaluate(async () => { const out = [], ok = (n, c, d) => { if (!c) out.push(n + (d ? ' (' + d + ')' : '')); };
        const rows = [...document.querySelectorAll('#drives button.drive')];
        ok('drive list: no play-by-play under the drives', !document.querySelector('#drives ol, #drives details'));
        ok('drive list: the drive in the chart is marked', rows.length > 1 && rows[0].classList.contains('on'), rows.length);
        if (rows.length > 1) {
          const k = rows[rows.length - 1].dataset.k; rows[rows.length - 1].click(); await new Promise(f => setTimeout(f, 80));
          const on = document.querySelector('#drives button.drive.on');
          ok('drive list: tapping an earlier drive shows it in the chart with Back to live', S.chartDrive === k && !!on && on.dataset.k === k && !!document.querySelector('#drives .tolive'), S.chartDrive);
          document.querySelector('#drives [data-live]').click(); await new Promise(f => setTimeout(f, 80));
          ok('drive list: Back to live returns the chart to the newest drive', !S.chartDrive && !document.querySelector('.tolive') && document.querySelector('#drives button.drive').classList.contains('on'));
          await new Promise(f => setTimeout(f, 700));
          /* Pinned chart (owner, Dec 2026): scrolled down, the card sticks to the top, and tapping a drive
             keeps the tapped row where it was (no jump to the top). */
          scrollTo(0, document.scrollingElement.scrollHeight); await new Promise(f => setTimeout(f, 80));
          const pin = document.querySelector('#drives .chartpin'), rs = [...document.querySelectorAll('#drives button.drive')], t = rs[rs.length - 1], k2 = t.dataset.k, y0 = t.getBoundingClientRect().top;
          ok('pinned chart: the card sticks to the top when scrolled down', !!pin && scrollY > 0 && Math.abs(pin.getBoundingClientRect().top) < 1, pin && Math.round(pin.getBoundingClientRect().top));
          t.click(); await new Promise(f => setTimeout(f, 80));
          const t2 = document.querySelector('#drives button.drive[data-k="' + k2 + '"]'), pin2 = document.querySelector('#drives .chartpin');
          ok('pinned chart: tapping a drive keeps the tapped row in place', !!t2 && Math.abs(t2.getBoundingClientRect().top - y0) < 2, t2 && Math.round(t2.getBoundingClientRect().top - y0));
          ok('pinned chart: the card is still at the top after the tap', !!pin2 && Math.abs(pin2.getBoundingClientRect().top) < 1);
          /* Game over on screen: no live drive, so no Back to live bar on an earlier drive. */
          const T2 = teamsOf(S.sum); renderDrives(S.sum, T2, S.V, latestDrive(S.sum, T2, S.V), true);
          ok('game over: no Back to live bar on an earlier drive', S.chartDrive === k2 && !document.querySelector('.tolive') && !!document.querySelector('#drives button.drive.on'));
          S.chartDrive = null; S.keys.drives = null; render(); await new Promise(f => setTimeout(f, 700)); scrollTo(0, 0);
        }
      return out; });
    /* Short screens (small phones, landscape): the chart isn't pinned, so tapping a drive scrolls the chart into view. */
    if (scheme === 'light') {
      const vp = pg.viewportSize(); await pg.setViewportSize({ width: vp.width, height: 560 }); await new Promise(f => setTimeout(f, 300));
      flags['light · short screen drive list'] = await pg.evaluate(async () => { const out = [], ok = (n, c, d) => { if (!c) out.push(n + (d ? ' (' + d + ')' : '')); };
        const pin = document.querySelector('#drives .chartpin');
        ok('short screen: the chart is not pinned', !!pin && getComputedStyle(pin).position === 'static', pin && getComputedStyle(pin).position);
        scrollTo(0, document.scrollingElement.scrollHeight); await new Promise(f => setTimeout(f, 80));
        const rs = [...document.querySelectorAll('#drives button.drive')];
        if (rs.length > 1) {
          rs[rs.length - 1].click(); await new Promise(f => setTimeout(f, 120));
          const p2 = document.querySelector('#drives .chartpin'), top = p2 && Math.round(p2.getBoundingClientRect().top);
          ok('short screen: tapping a drive brings the chart into view', !!p2 && top >= -1 && top < innerHeight, top);
          S.chartDrive = null; S.keys.drives = null; render(); await new Promise(f => setTimeout(f, 700));
        }
        scrollTo(0, 0); return out; });
      await pg.setViewportSize(vp); await new Promise(f => setTimeout(f, 300));
    }
    await snap('stats', () => pg.evaluate(() => { scrollTo(0, 0); document.getElementById('tabStats').click(); }));
    /* Pregame view (spec scoreboard-and-game-list): matchup, key players, standings; season averages in the stats tab. */
    const preId = Object.keys(M.sums).find(k => M.sums[k].fpi);
    await pg.goto(B.pageUrl(SUB, '#g-' + preId));
    await pg.waitForFunction(() => document.querySelector('#drives .pg-match') && /playoff/i.test(document.querySelector('#drives .pg-match').textContent) && !/Checking/.test(document.getElementById('drives').textContent), null, { timeout: 30000 });
    await snap('pregame', () => pg.evaluate(() => scrollTo(0, 0)));
    if (scheme === 'light') flags['light · pregame behaviour'] = await pg.evaluate(() => { const out = [], d = document.getElementById('drives'), tx = d.textContent;
      if (d.querySelectorAll('.pg-keys').length !== 2) out.push('pregame: expected key players for both teams');
      if (/63%|62%/.test(tx) || !/chances show once the games under way match your delay/.test(tx)) out.push('pregame: with a rival playing, the playoff and division chances should wait (with a note)');
      const rows = [...d.querySelectorAll('.pg-st tr')], live = rows.filter(r => r.querySelector('.pend'));
      if (!live.length) out.push('pregame: the rival playing now should have its record held back');
      if (rows.some(r => /10-1/.test(r.textContent))) out.push('pregame: a live team\'s record shows');
      if (rows.some(r => !r.children[1].textContent.trim() || r.children[1].textContent.trim() === '–')) out.push('pregame: a standings row has no team name');
      if (!document.querySelector('.tabs') || document.querySelector('.tabs').offsetParent) out.push('pregame: the Drives/Stats tabs should be hidden');
      if (!/Season per game/.test(tx)) out.push('pregame: season per game missing');
      if (d.querySelectorAll('.cmp:not(.pg-match) .cvals .rk').length < 12) out.push('pregame: league ranks from before this week missing (a game is under way, so these should show)');
      if (!/before this week's games/.test(tx)) out.push('pregame: the ranks should say they are from before this week\'s games');
      const prk = [...d.querySelectorAll('.pg-keys .pg-num .rk')];
      if (prk.length !== 10 || !prk.every(r => /^(T-)?\d+(st|nd|rd|th) in NFL$/.test(r.textContent))) out.push('pregame: each key player should show his NFL rank (' + prk.length + ' of 10)');
      if (![...d.querySelectorAll('.pg-keys .pg-src')].every(n => /before this week's games/.test(n.textContent))) out.push('pregame: key players\' ranks should say they are from before this week\'s games (a game is under way)');
      const ib = d.querySelector('.pg-inj');
      if (!ib) out.push('pregame: no injury report button');
      else if (!/ 3 · .* 0$/.test(ib.textContent)) out.push('pregame: injury button should count 3 and 0 (one was hurt after kickoff): "' + ib.textContent + '"');
      if (!document.getElementById('info').offsetParent) out.push('pregame: game info missing');
      if (rows.filter(r => r.hasAttribute('data-team')).length !== rows.length) out.push('pregame: standings rows should open the team card');
      return out; });
    await snap('pregame key players', () => pg.evaluate(() => { const k = document.querySelectorAll('#drives .pg-keys')[1]; scrollTo(0, k.getBoundingClientRect().bottom + scrollY - innerHeight + 190); }));
    /* Injury report: a sheet from the button; most serious first, nobody hurt after kickoff; the ✕ closes it. */
    await snap('injury report', async () => { await pg.evaluate(() => document.querySelector('#drives .pg-inj').click());
      await pg.waitForFunction(() => !document.getElementById('injSheet').hidden && document.querySelector('#injBody .inj-l'), null, { timeout: 15000 }); });
    if (scheme === 'light') flags['light · injury report behaviour'] = await pg.evaluate(() => { const out = [], b = document.getElementById('injBody'), el = document.getElementById('injSheet');
      const st = [...b.querySelectorAll('.inj-st')].map(x => x.textContent);
      if (st.join(',') !== 'Out,Questionable,IR') out.push('injury report: expected Out, Questionable, IR in that order (' + st.join(',') + ')');
      if (/Concussion/.test(b.textContent)) out.push('injury report: a player hurt after kickoff shows');
      if (!/No injuries reported/.test(b.textContent)) out.push('injury report: the team without injuries should say so');
      if (!el.querySelector('.grip')) out.push('injury report: no grab handle (not the shared sheet)');
      document.getElementById('injDone').click();
      if (!el.hidden) out.push('injury report: ✕ does not close it');
      if (!document.getElementById('scrim').hidden) out.push('injury report: the dimmed background stays after closing');
      return out; });
    /* Team card: tap a team; results wait for the delay; not inside another sheet. */
    await snap('team card', async () => { await pg.evaluate(() => document.getElementById('awayAb').click());
      await pg.waitForFunction(() => !document.getElementById('tcSheet').hidden && /Week|vs|@/.test(document.getElementById('tcBody').textContent) && document.querySelector('#tcBody .tc-ros'), null, { timeout: 15000 }); });
    if (scheme === 'light') flags['light · team card behaviour'] = await pg.evaluate(() => { const out = [], b = document.getElementById('tcBody'), res = [...b.querySelectorAll('.tc-sch td.res')].map(t => t.textContent);
      if (res[0] !== 'W 27-7') out.push('team card: an old result should show (' + res[0] + ')');
      if (res[1] !== 'Live') out.push('team card: a game that ended less than a delay ago should still say Live ("' + res[1] + '")');
      if (res[2] !== 'Live') out.push('team card: a live game should say Live ("' + res[2] + '")');
      document.getElementById('tcDone').click();
      if (!document.getElementById('tcSheet').hidden) out.push('team card: Done does not close it');
      document.getElementById('openSettings2') && document.getElementById('openSettings2').click();
      const inSheet = document.createElement('span'); inSheet.setAttribute('data-team', 'LAR'); document.getElementById('sheet').querySelector('.in').appendChild(inSheet); inSheet.click(); inSheet.remove();
      if (!document.getElementById('tcSheet').hidden) out.push('team card: opened on top of another sheet');
      closeTopSheet(true);
      return out; });
    await pg.close();
  }
  /* One contact sheet: light row on top, dark below. */
  const n = shots.length / 2, pg = await b.newPage({ viewport: { width: n * 300, height: 1320 } });
  await pg.setContent('<body style="margin:0;background:#888;font:13px sans-serif;display:grid;grid-template-columns:repeat(' + n + ',300px)">' + shots.map(s => '<div style="padding:4px"><div style="color:#fff">' + s.label + '</div><img style="width:292px" src="data:image/png;base64,' + fs.readFileSync(s.f).toString('base64') + '"></div>').join('') + '</body>');
  await B.settle(pg); await pg.screenshot({ path: path.join(OUT, 'ui.png'), fullPage: true });
  await b.close();
  let total = 0; for (const k in flags) { if (!flags[k].length) continue; console.log('\n' + k); flags[k].forEach(f => console.log('  - ' + f)); total += flags[k].length; }
  const errs = [...new Set(errors)]; errs.forEach(e => console.log('  - PAGE ERROR ' + e));
  console.log('\n' + shots.length + ' screens · ' + total + ' flags · ' + errs.length + ' page errors · sheet: tests/out/ui.png' + (SUB ? ' · ' + SUB : ''));
  process.exitCode = total || errs.length ? 1 : 0;
})();
