/* Delay check: nothing shows ahead of the user's delay (spec: openspec/specs/delay-and-spoilers).
   node tests/delay.js            checks the root files
   node tests/delay.js beta|lab   checks the beta/ or lab/ folder instead
   Needs the repo served on :8765 (python3 -m http.server 8765). No network: ESPN is mocked.
   Most checks look at what the user sees (the page's text, the score header, the ticker, the game list,
   the stats tab), with the page's clock moved forward instead of waiting. A few check building blocks.
   Exits with code 1 if any check fails or the page throws an error. */
const B = require('./browser');
const fs = require('fs'), path = require('path');
const SUB = B.folder();
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures.json'), 'utf8'));
const sec = 1000;

/* A drive ending in a touchdown (8 plays), served as a live game. */
const TD = FX.find(f => f.type === 'run_td' && f.game.drives.previous[0].plays.length >= 6) || FX.find(f => /_td$/.test(f.type));
const GAMES = {};
function liveGame(id, now, ages, upTo) {
  const g = JSON.parse(JSON.stringify(TD.game)), c = g.header.competitions[0];
  g.header.id = c.id = id;
  c.status = { period: 3, displayClock: '8:42', type: { state: 'in', name: 'STATUS_IN_PROGRESS', description: 'In Progress', shortDetail: '8:42 - 3rd' } };
  const d = g.drives.previous[0]; g.drives = { previous: [], current: d };
  d.plays = d.plays.slice(0, upTo == null ? d.plays.length : upTo);
  d.plays.forEach((p, i) => { p.id = id + p.id; const a = ages(i, d.plays.length);   /* own play ids per game */ if (a == null) delete p.wallclock; else p.wallclock = new Date(now - a * sec).toISOString(); });
  return g;
}

/* Page helpers, installed once the page has loaded. */
function helpers() {
  window.__at = t => { window.__skew += t - Date.now(); };            /* move the page's clock to time t */
  window.__text = () => {                                              /* every piece of text in the page, shown or not */
    const c = document.body.cloneNode(true);
    c.querySelectorAll('script,style,template').forEach(e => e.remove());
    const attrs = [...c.querySelectorAll('[aria-label],[title],[alt]')].map(e => [e.getAttribute('aria-label'), e.getAttribute('title'), e.getAttribute('alt')].join(' '));
    return (c.textContent + ' ' + attrs.join(' ')).replace(/\s+/g, ' ');
  };
  /* What the game view shows about plays: the score header and whether each play's text appears anywhere. */
  window.__view = ids => {
    render();
    const t = window.__text(), plays = allPlays(S.sum), shown = {};
    /* A play's full text is on the page or in the drive card, which shows it when the user steps to that play. */
    const card = ((S.spec3d || {}).rows || []).map(r => r.full || '').join(' | ');
    ids.forEach(id => { const p = plays.find(x => x.id === id); const s = aliasCodes(cleanText(dropNoise(p.text))).slice(0, 40); shown[id] = t.indexOf(s) >= 0 || card.indexOf(s) >= 0; });
    const result = [...document.querySelectorAll('#drives .dr')].map(e => e.textContent).join(',');
    return { score: $('awayPts').textContent + '-' + $('homePts').textContent, shown, result };
  };
}

/* Building blocks, run inside the page. Each check returns [name, passed, detail]. */
function unitChecks(fixtures) {
  const out = [], ok = (name, pass, detail) => out.push([name, !!pass, detail || '']);
  const now = Date.now(), sec = 1000;
  const fx = fixtures.find(f => allPlays(f.game).length >= 4);
  const j = JSON.parse(JSON.stringify(fx.game)), plays = allPlays(j), n = plays.length, last = plays[n - 1];
  const reset = () => { S.seen = {}; S.estimated = {}; S.shownAt = {}; S.loaded = true; S.delay = 45; S.lagSamples = [20]; };
  /* The game view's three steps (render.js): hold the text, cut at the delay, note what first shows. */
  const visibleIds = j => { const t = Date.now(), ps = allPlays(j); Delay.holdTexts(ps, t); const V = Delay.visible(ps, t); Delay.markShown(V, t); return V; };
  const FINALOK = Delay.known.finalOk, FINALTRY = Delay.known.finalTry;

  reset();
  plays.forEach((p, i) => { S.seen[p.id] = now - (i < n - 1 ? 120 : 40) * sec; });
  let v = visibleIds(j);
  ok('A play received 40 s ago is hidden with a 45 s delay', !v.ids[last.id] && v.last === n - 2, 'last shown index ' + v.last + ' of ' + (n - 1));
  S.seen[last.id] = now - 46 * sec; v = visibleIds(j);
  ok('A play received 46 s ago is shown with a 45 s delay', !!v.ids[last.id]);

  reset();
  plays.forEach((p, i) => { S.seen[p.id] = now - (i < n - 1 ? 120 : 60) * sec; });
  S.delay = 30; const before = !!visibleIds(j).ids[last.id];
  S.delay = 90; const after = !!visibleIds(j).ids[last.id];
  ok('Raising the delay from 30 s to 90 s hides a play received 60 s ago', before && !after);

  /* Opening mid-way: plays timed from when they happened plus the feed lag (20 s here). */
  reset();
  plays.forEach((p, i) => { S.seen[p.id] = now; S.estimated[p.id] = 1; p.wallclock = new Date(now - (i < n - 2 ? 300 : i === n - 2 ? 70 : 55) * sec).toISOString(); });
  v = visibleIds(j);
  ok('On opening, a play 55 s old is hidden only because of the 20 s feed lag (45 s delay); one 70 s old is shown', !v.ids[last.id] && !!v.ids[plays[n - 2].id], 'shown up to index ' + v.last + ' of ' + (n - 1));

  /* Opening mid-way, newest play without an ESPN time: it waits a full delay from when the page received it. */
  reset();
  plays.forEach((p, i) => { S.seen[p.id] = now - 5 * sec; S.estimated[p.id] = 1; p.wallclock = new Date(now - 300 * sec).toISOString(); });
  delete last.wallclock; v = visibleIds(j);
  ok('On opening, a play with no ESPN time received 5 s ago is hidden (and so are none before it)', !v.ids[last.id] && v.last === n - 2, 'shown up to index ' + v.last + ' of ' + (n - 1));

  /* ESPN edits a play that is already shown (a review ruling, the extra point): the new wording waits a full delay. */
  reset(); S.texts = {};
  plays.forEach(p => { S.seen[p.id] = now - 120 * sec; delete p.espnText; });
  const t1 = last.text; visibleIds(j);
  delete last.espnText; last.text = t1 + ' The ruling on the field was upheld.';
  const editEarly = (visibleIds(j), last.text);
  const tEdit = Date.now(); window.__at(tEdit + 46 * sec);
  const editLater = (delete last.espnText, last.text = t1 + ' The ruling on the field was upheld.', visibleIds(j), last.text);
  window.__at(tEdit);
  ok('An edit to a shown play is hidden for a full delay, then shown', editEarly === t1 && /upheld/.test(editLater), 'early: ' + editEarly.slice(-40) + ' · later: ' + editLater.slice(-40));

  /* Final, from the game list's saved scoreboards. */
  reset();
  const id = 'delay-check-' + now; delete FINALOK[id]; delete FINALTRY[id];
  const H = LS.hist; LS.hist = [{ t: now - 20 * sec, m: { [id]: { st: 'post' } } }];
  Delay.checkFinal(id); const early = Delay.finalSafe(id);
  delete FINALTRY[id]; LS.hist = [{ t: now - 60 * sec, m: { [id]: { st: 'post' } } }];
  Delay.checkFinal(id);
  ok('checkFinal: a game that ended 20 s ago is not final yet; one that ended 60 s ago is', !early && Delay.finalSafe(id));
  delete FINALOK[id]; LS.hist = H; try { localStorage.setItem('db_finalok', JSON.stringify(FINALOK)); } catch (e) {}

  /* The delay rule's building blocks (delay.js). 45 s delay, 20 s feed lag. */
  reset();
  ok('Delay.isDue: received 44 s ago is not due, 45 s ago is', !Delay.isDue(now - 44 * sec, now) && Delay.isDue(now - 45 * sec, now));
  ok('Delay.happenedDue: happened 64 s ago (never seen arriving) is not due, 65 s ago is (delay + feed lag)',
    !Delay.happenedDue(now - 64 * sec, now) && Delay.happenedDue(now - 65 * sec, now));
  const snapList = [{ t: now - 90 * sec, n: 1 }, { t: now - 50 * sec, n: 2 }, { t: now - 10 * sec, n: 3 }];
  ok('Delay.newestDue: the newest snapshot at least one delay old; none when all are newer',
    (Delay.newestDue(snapList, now) || {}).n === 2 && Delay.newestDue(snapList.slice(2), now) === null);
  ok('Delay.waitMs: received 10 s ago, due in 35 s', Delay.waitMs(now - 10 * sec, now) === 35 * sec);
  S.seen[last.id] = now - 10 * sec;
  ok('Delay.dueAt: a play received 10 s ago lands 35 s from now', Delay.dueAt(last) === now + 35 * sec);
  S.estimated[last.id] = 1; last.wallclock = new Date(now - 300 * sec).toISOString();
  ok('Delay.receivedAt: a play found on opening counts from when it happened plus the feed lag', Delay.receivedAt(last) === now - 280 * sec);
  reset();
  plays.forEach((p, i) => { S.seen[p.id] = now - (i < n - 1 ? 120 : 10) * sec; });
  const shownBefore = JSON.stringify(S.shownAt), V = Delay.visible(plays, now);
  ok('Delay.visible only reads: the newest play is held, and nothing is written', V.last === n - 2 && !V.ids[last.id] && JSON.stringify(S.shownAt) === shownBefore);
  S.loaded = true; Delay.markShown(V, now);
  ok('Delay.markShown notes when each shown play first showed, and not the held one', S.shownAt[plays[0].id] === now && !(last.id in S.shownAt));

  /* Held text: a stale copy of the old wording (ESPN's caches) doesn't add a version or flip the shown text. */
  reset(); S.texts = {};
  const hp = { id: 'hold-check', text: 'Pass for 5 yards.' };
  Delay.holdTexts([hp], now - 100 * sec);
  const edit = (txt, t) => { delete hp.espnText; hp.text = txt; Delay.holdTexts([hp], t); return hp.text; };
  edit('Pass for 5 yards. The ruling on the field was upheld.', now - 60 * sec);
  edit('Pass for 5 yards.', now - 54 * sec);
  const held = edit('Pass for 5 yards. The ruling on the field was upheld.', now);
  ok('Held text: an edit flipping back and forth is stored once, and shows a delay after it first came', S.texts[hp.id].length === 2 && /upheld/.test(held), S.texts[hp.id].length + ' versions');
  S.texts = {};
  S.seen = {}; S.estimated = {}; S.shownAt = {};
  return out;
}

/* Stats, the ticker, alerts and the game list, run inside the page while a game is open. Synchronous, so the
   page's own timers can't change anything in between. */
function screenChecks(fixtures) {
  const out = [], ok = (name, pass, detail) => out.push([name, !!pass, detail || '']);
  const sec = 1000, j = S.sum, T = teamsOf(j), FINALOK = Delay.known.finalOk, FINALTRY = Delay.known.finalTry, EARLY = Delay.known.early;

  /* Stats: the newest snapshot at least one delay old. */
  S.delay = 45; S.state = 'in';
  const box = n => ({ teams: [{ team: { id: T.away.id }, statistics: [{ name: 'totalYards', label: 'Total Yards', displayValue: String(n) }] }, { team: { id: T.home.id }, statistics: [{ name: 'totalYards', label: 'Total Yards', displayValue: String(n + 1) }] }], players: [] });
  const snaps = S.snaps; let now = Date.now();
  S.snaps = [{ t: now - 120 * sec, box: box(110) }, { t: now - 60 * sec, box: box(220) }, { t: now - 10 * sec, box: box(330) }]; S.keys.stats = null; S.statTab = 'team';
  renderStats(j, T, false);
  let st = $('statsBody').textContent;
  ok('Stats show the newest numbers at least one delay old (60 s old, not 10 s or 120 s)', /220/.test(st) && !/330|110/.test(st), st.replace(/\s+/g, ' ').slice(0, 60));
  S.snaps = [{ t: now - 10 * sec, box: box(330) }]; S.keys.stats = null;
  renderStats(j, T, false); st = $('statsBody').textContent;
  ok('Stats received 10 s ago are not shown; the tab says when they catch up', /catch up/i.test(st) && !/330/.test(st), st.slice(0, 80));
  S.snaps = snaps; S.keys.stats = null;

  /* Other games: the ticker. */
  const day = hdrComp(j).date, mode = S.dongMode, hot = window.mainHot;
  S.dongMode = 'sound'; DG.flash = {}; DG.queue = []; DG.pending = [];
  const G = (id, state, a, h) => ({ id, date: day, state, period: 2, clock: '5:00', detail: state === 'post' ? 'Final' : '', name: '', a: { id: '901', ab: 'BUF', nm: 'Bills', score: a, team: { abbreviation: 'BUF' } }, h: { id: '902', ab: 'MIA', nm: 'Dolphins', score: h, team: { abbreviation: 'MIA' } } });
  const chip = id => { DG.dockHtml = ''; dockRender(); const c = document.querySelector('#tkrow [data-g="' + id + '"]'); return c ? [...c.querySelectorAll('b')].map(b => b.textContent).join('-') + ' · ' + (c.querySelector('small') || {}).textContent : '(no chip)'; };
  const tk = (age, seq, a) => ({ t: Date.now() - age * sec, seq, games: [G('t1', 'in', a, 0)] });
  setDelay(30); DG.snaps = [tk(100, 1, 7), tk(50, 2, 14), tk(10, 3, 21)]; DG.dispSeq = -1; DG.seq = 3;
  const c0 = chip('t1');
  ok('Ticker shows the newest scoreboard at least one delay old', /\b14\b/.test(c0) && !/\b21\b/.test(c0), c0);
  setDelay(90); const c1 = chip('t1');
  ok('Raising the delay freezes the ticker: the score doesn\'t go back, and nothing newer shows', /\b14\b/.test(c1) && !/\b(7|21)\b/.test(c1), c1);
  window.__skew += 40 * sec; const c2 = chip('t1');
  ok('40 s later (the new delay hasn\'t caught up yet) the ticker is still frozen', /\b14\b/.test(c2) && !/\b21\b/.test(c2), c2);
  window.__skew += 45 * sec; const c3 = chip('t1');
  ok('Once the new delay catches up, the ticker moves on', /\b21\b/.test(c3), c3);
  setDelay(45);
  DG.snaps = [{ t: Date.now() - 5 * sec, seq: 9, games: [G('t1', 'in', 21, 14), G('t2', 'post', 28, 3)] }]; DG.dispSeq = -1; DG.seq = 9;
  delete FINALOK.t2; delete EARLY.t1;
  const o1 = chip('t1'), o2 = chip('t2');
  ok('Just opened: a live game\'s score isn\'t shown before it is one delay old', !/\b(21|14)\b/.test(o1), o1);
  ok('Just opened: a game that ended 5 s ago doesn\'t show Final or its score', !/final|\b28\b/i.test(o2), o2);

  /* Other games: score alerts, as the user sees them (the chip's flash). */
  const fx = fixtures.find(f => f.type === 'pass_td'), sp = allPlays(fx.game).filter(p => p.scoringPlay).pop();
  const alert = (gid, age) => { delete DG.seen[sp.id + gid]; return { j: fx.game, p: Object.assign({}, sp, { id: sp.id + gid }), gid, seenAt: Date.now() - age * sec }; };
  DG.snaps = [tk(200, 20, 0)]; DG.dispSeq = -1; DG.seq = 20;
  window.mainHot = () => 0;
  DG.queue = [alert('a1', 40)]; dongTick();
  ok('Another game\'s touchdown seen 40 s ago doesn\'t flash in the ticker with a 45 s delay', !DG.flash.a1);
  window.__skew += 6 * sec; dongTick();
  ok('46 s after it was seen, it flashes', !!DG.flash.a1);
  DG.flash = {}; setDelay(30);
  window.mainHot = () => 2; DG.queue = [alert('a2', 40)]; dongTick();              /* due, but held while a play is under way */
  setDelay(90); window.mainHot = () => 0; dongTick();
  ok('An alert held during a play, then the delay raised from 30 s to 90 s: it waits for the new delay', !DG.flash.a2);
  window.__skew += 61 * sec; dongTick();
  ok('… and comes out once the stream has caught up (60 s after the change)', !!DG.flash.a2);
  window.mainHot = hot; S.dongMode = mode; DG.flash = {}; DG.queue = []; DG.pending = []; DG.snaps = []; DG.dispSeq = -1; setDelay(45);

  /* The game list. */
  const comp = JSON.parse(JSON.stringify(fixtures.find(f => f.type === 'pass_td').game.header.competitions[0]));
  const ev = (id, state, a, h) => { const c = JSON.parse(JSON.stringify(comp)); c.id = id; c.status = { type: { state, name: state === 'post' ? 'STATUS_FINAL' : 'STATUS_IN_PROGRESS', shortDetail: state === 'post' ? 'Final' : '5:00 - 2nd', detail: state === 'post' ? 'Final' : '5:00 - 2nd' }, period: 2, displayClock: '5:00' };
    c.competitors.forEach(x => { x.score = String(x.homeAway === 'away' ? a : h); }); c.date = new Date(Date.now() - 3.5 * 3600 * sec).toISOString();   /* kicked off 3½ h ago, like a game that just ended */
    return { id, date: c.date, competitions: [c], status: c.status }; };
  const keep = { data: LS.data, hist: LS.hist, histKey: LS.histKey, scores: LS.scores, html: LS.html };
  const row = (id, scores) => { LS.scores = scores; LS.html = ''; renderList(); const r = document.querySelector('#games [href="#g-' + id + '"]'); if (!r) return { text: '(no row)', fin: false };
    let h = r.previousElementSibling; while (h && h.tagName !== 'H2') h = h.previousElementSibling;
    return { text: r.textContent.replace(/\s+/g, ' ').trim(), fin: !!(h && /finished/i.test(h.textContent)), sc: [...r.querySelectorAll('.sc')].map(e => e.textContent).join('-') }; };
  now = Date.now(); LS.histKey = wkKey(LS.sel) || 'cur';
  LS.data = { events: [ev('9901', 'post', 31, 10)] }; LS.hist = []; delete FINALOK['9901']; delete FINALTRY['9901'];
  let r1 = row('9901', true), r2 = row('9901', false);
  ok('Game list, just opened: a game that ended moments ago doesn\'t show Final or its final score (scores on)', !/final/i.test(r1.text) && !r1.fin && r1.sc !== '31-10', r1.text + (r1.fin ? ' · under Finished' : ''));
  ok('Game list, just opened: … nor Final with scores off', !/final/i.test(r2.text) && !r2.fin, r2.text + (r2.fin ? ' · under Finished' : ''));
  LS.hist = [{ t: now - 60 * sec, m: { '9901': { st: 'post', a: 31, h: 10, c: 'Final' } } }, { t: now - 5 * sec, m: { '9901': { st: 'post', a: 31, h: 10, c: 'Final' } } }];
  r1 = row('9901', true);
  ok('Game list: a game that ended over one delay ago shows Final', /final/i.test(r1.text), r1.text);
  LS.data = { events: [ev('9902', 'in', 21, 0)] }; delete EARLY['9902'];
  LS.hist = [{ t: now - 60 * sec, m: { '9902': { st: 'in', a: 7, h: 0, c: '5:00 - 2nd' } } }, { t: now - 10 * sec, m: { '9902': { st: 'in', a: 14, h: 0, c: '1:00 - 2nd' } } }];
  r1 = row('9902', true);
  ok('Game list: a live score is the one from one delay ago (7, not 14 or 21)', r1.sc === '7-0', r1.text);
  LS.hist = [];
  r1 = row('9902', true);
  ok('Game list, just opened: a live score isn\'t shown before it is one delay old', !/\b21\b/.test(r1.sc), r1.text);
  Object.assign(LS, keep); renderList();

  /* The game list's decisions on their own (games.js listState, listShows, recordOf, lsFresh). 45 s delay. */
  now = Date.now(); S.delay = 45;
  const snap = (age, st, a, h, id) => ({ t: now - age * sec, m: { [id]: { st, a, h, c: st === 'post' ? 'Final' : 'Q2 5:00' } } });
  const ended = ev('9903', 'post', 24, 17), live = ev('9904', 'in', 21, 0);
  let ls = listState(ended, [], null, false, now);
  ok('List state, just opened with a game that just ended: shown as live and syncing, no Final, no score', ls.st === 'in' && ls.sync && ls.waitFinal && !listShows(ls, true, false).score, JSON.stringify(ls));
  ls = listState(ended, [snap(5, 'post', 24, 17, '9903')], null, false, now);
  ok('List state: a game that ended 5 s ago (saved scoreboard) waits for its Final', ls.st === 'in' && ls.sync && !ls.safe, JSON.stringify(ls));
  ls = listState(ended, [snap(60, 'post', 24, 17, '9903')], null, true, now);
  ok('List state: once it ended over a delay ago, Final and the score show', ls.st === 'post' && ls.safe && listShows(ls, true, false).score, JSON.stringify(ls));
  const H2 = [snap(100, 'in', 7, 0, '9904'), snap(50, 'in', 14, 0, '9904'), snap(10, 'in', 21, 0, '9904')];
  ls = listState(live, H2, null, false, now);
  ok('List state: a live game shows the newest score at least one delay old (14, not 21)', ls.a === 14 && !ls.sync, JSON.stringify(ls));
  S.delay = 90; ls = listState(live, H2, null, false, now); S.delay = 45;
  ok('List state, delay raised to 90 s: the score goes back to the one 90 s old (7)', ls.a === 7 && !ls.sync, JSON.stringify(ls));
  S.delay = 120; ls = listState(live, H2, null, false, now); S.delay = 45;
  ok('List state, nothing saved is one delay old yet: syncing, the score isn\'t shown', ls.sync && !listShows(ls, true, false).score && listShows(ls, true, false).pend, JSON.stringify(ls));
  ls = listState(live, [], { a: 3, h: 0 }, false, now);
  ok('List state, just opened: the play-by-play one delay ago gives the score (3)', ls.a === 3 && !ls.sync, JSON.stringify(ls));
  ls = listState(live, H2.slice(1), null, false, now);
  ok('List state: a "No spoilers" game never shows a score, nor the "–" placeholder', !listShows(ls, true, true).score && !listShows(ls, true, true).pend);
  ok('Game list, back after a long gap: saved scoreboards older than the delay plus 2 min are dropped', !lsFresh([{ t: now - 166 * sec }]) && !!lsFresh([{ t: now - 160 * sec }]));
  /* Rendered game list with scores switched off: a live score that is due still doesn't show. */
  LS.data = { events: [ev('9905', 'in', 21, 0)] }; delete EARLY['9905']; LS.histKey = wkKey(LS.sel) || 'cur';
  LS.hist = [{ t: now - 60 * sec, m: { '9905': { st: 'in', a: 7, h: 0, c: '5:00 - 2nd' } } }];
  r1 = row('9905', false);
  ok('Game list with scores off: a live score that is due isn\'t shown', !/\d/.test(r1.sc) && !/\b(7|21)\b/.test(r1.text), r1.text);
  Object.assign(LS, keep); renderList();

  /* "No spoilers" teams: never in the ticker or alerts (spec: per-team spoiler settings). */
  const teamsKeep = S.teams, modeKeep = S.dongMode, hotKeep = window.mainHot;
  S.teams = { BUF: 'x' }; S.dongMode = 'sound'; window.mainHot = () => 0;
  DG.snaps = [{ t: Date.now() - 60 * sec, seq: 30, games: [G('t3', 'in', 17, 3)] }]; DG.dispSeq = -1; DG.seq = 30;
  const cx = chip('t3');
  ok('Ticker: a game with a "No spoilers" team shows no score', !/\b(17|3)\b/.test(cx), cx);
  const fxa = fixtures.find(f => f.type === 'pass_td'), ta = teamsOf(fxa.game);
  S.teams = { [ab2(ta.away.ab)]: 'x' }; DG.flash = {};
  scoreShow([{ j: fxa.game, p: sp, gid: 'a9', seenAt: Date.now() - 60 * sec }]);
  ok('Alerts: a score in a game with a "No spoilers" team never flashes', !DG.flash.a9);
  S.teams = {}; DG.flash = {};
  scoreShow([{ j: fxa.game, p: sp, gid: 'a9', seenAt: Date.now() - 60 * sec }]);
  ok('(control) The same score flashes when both teams are followed', !!DG.flash.a9);

  /* Alerts hold while a play is under way in the main game, then come out. */
  DG.flash = {}; DG.snaps = [tk(200, 40, 0)]; DG.dispSeq = -1; DG.seq = 40;
  window.mainHot = () => 2; DG.queue = [alert('a8', 60)]; dongTick();
  const heldNow = !DG.flash.a8;
  window.mainHot = () => 0; window.__skew += 2 * sec; dongTick();
  ok('An alert that is due waits while a play is under way in your game, then comes out', heldNow && !!DG.flash.a8);
  S.teams = teamsKeep; S.dongMode = modeKeep; window.mainHot = hotKeep; DG.flash = {}; DG.queue = []; DG.pending = []; DG.snaps = []; DG.dispSeq = -1;

  const rec = (st, hide, safe) => recordOf({ score: '24', records: [{ type: 'total', summary: '5-3' }] }, { score: '17' }, st, hide, safe);
  ok('Record: a finished game with the score hidden shows no record until it ended a delay ago, then the record from before kickoff',
    rec('post', true, false) === '' && rec('post', true, true) === '4-3' && rec('post', false, true) === '5-3' && rec('in', true, false) === '5-3',
    [rec('post', true, false), rec('post', true, true), rec('post', false, true), rec('in', true, false)].join(' / '));

  const pe = (id, st, a, b) => ({ id, competitions: [{ status: { type: { state: st } }, competitors: [
    { homeAway: 'home', score: '20', team: { abbreviation: a }, records: [{ type: 'total', summary: '7-5' }] },
    { homeAway: 'away', score: '10', team: { abbreviation: b }, records: [{ type: 'total', summary: '3-9' }] }] }] });
  const prev = { events: [pe('p1', 'post', 'LAR', 'SEA'), pe('p2', 'post', 'DAL', 'NYG'), pe('p3', 'in', 'KC', 'LV')] };
  const by = byeRecords(prev, ['LAR', 'NYG', 'KC', 'BUF'], e => e.id !== 'p2');
  ok('Bye week: each bye team shows the record it took into the week, nothing while the week before\'s game hasn\'t ended a delay ago, nothing when not found',
    by.LAR === '7-5' && !('NYG' in by) && by.KC === '7-5' && !('BUF' in by) && !('SEA' in by) && Object.keys(byeRecords(null, ['LAR'], () => true)).length === 0, JSON.stringify(by));
  return out;
}

(async () => {
  const b = await B.launch();
  const pg = await B.open(b, {
    espn: u => { const m = u.match(/event=(\w+)/); return m ? GAMES[m[1]] || {} : B.EMPTY_SB; },
    init: () => {
      const real = Date.now.bind(Date); window.__skew = 0; Date.now = () => real() + window.__skew;
      try { localStorage.setItem('db_delay', '45'); localStorage.setItem('db_lag', '[20]'); localStorage.setItem('db_dong', '"sound"'); } catch (e) {}
    } });
  const res = [];
  const run = async (name, fn) => { try { await fn(); } catch (e) { res.push([name, false, String(e.message).split('\n')[0].slice(0, 200)]); } };
  const ok = (name, pass, detail) => res.push([name, !!pass, detail || '']);
  const open = async (id, game) => {
    GAMES[id] = game;
    await pg.evaluate(() => { location.hash = '#'; });                 /* via the game list, as the user does */
    await pg.waitForFunction(() => S.view === 'list');
    await pg.evaluate(id => { location.hash = '#g-' + id; }, id);
    await pg.waitForFunction(id => S.eventId === id && S.loaded && S.sum && S.sum.header.id === id, id, { timeout: 10000 });
  };
  const pnow = () => pg.evaluate(() => Date.now());
  const plays = TD.game.drives.previous[0].plays, n = plays.length, prev = plays[n - 2];
  const before = prev.awayScore + '-' + prev.homeScore, after = plays[n - 1].awayScore + '-' + plays[n - 1].homeScore;
  let td, pv;   /* the touchdown's and the play before's ids in the current game */
  const ids = id => { td = id + plays[n - 1].id; pv = id + prev.id; };
  const hidden = (v) => v.score === before && !v.shown[td] && !/touchdown/i.test(v.result);
  const desc = v => 'score ' + v.score + (v.shown[td] ? ', play text shown' : '') + (v.result ? ', drive: ' + v.result : '');

  await pg.goto(B.pageUrl(SUB));
  await run('Delay check ran', async () => {
    await pg.waitForFunction(() => !!window.Delay && typeof isDue === 'function' && typeof listState === 'function' && typeof dockRender === 'function', null, { timeout: 30000 });
    await pg.evaluate(helpers);
    res.push(...await pg.evaluate(unitChecks, FX));
  });

  /* Opening a live game whose newest play (a touchdown) has no ESPN time. */
  await run('Opening a game: newest play without an ESPN time', async () => {
    let t = await pnow(); ids('8801');
    await open('8801', liveGame('8801', t, (i, k) => i < k - 1 ? 300 : null));
    let v = await pg.evaluate(ids => __view(ids), [td]);
    ok('Opening a game: a touchdown with no ESPN time stays hidden (score, play, drive result) for the delay', hidden(v), desc(v));
    t = await pg.evaluate(id => S.seen[id], td);
    await pg.evaluate(t => __at(t), t + 46 * sec);
    v = await pg.evaluate(ids => __view(ids), [td]);
    ok('… and shows 46 s after the page received it', v.score === after && v.shown[td], desc(v));
  });

  /* Opening a live game: the feed lag counts. */
  await run('Opening a game: feed lag', async () => {
    const t = await pnow(); ids('8802');
    await open('8802', liveGame('8802', t, (i, k) => i < k - 2 ? 300 : i === k - 2 ? 70 : 55));
    let v = await pg.evaluate(ids => __view(ids), [td, pv]);
    ok('Opening a game: a touchdown 55 s old stays hidden (45 s delay + 20 s feed lag); the play 70 s old shows', hidden(v) && v.shown[pv], desc(v));
    await pg.evaluate(t => __at(t), t + 11 * sec);
    v = await pg.evaluate(ids => __view(ids), [td]);
    ok('… and the touchdown shows once it is 66 s old', v.score === after && v.shown[td], desc(v));
  });

  /* Raising the delay while the live animation of the next play is lined up. */
  await run('Raising the delay during a live animation', async () => {
    const t = await pnow(); ids('8803');
    await open('8803', liveGame('8803', t, () => 300, n - 1));
    GAMES['8803'] = liveGame('8803', t, () => 300);
    await pg.evaluate(() => poll());
    await pg.waitForFunction(id => !!S.seen[id], td, { timeout: 10000 });
    const seen = await pg.evaluate(id => S.seen[id], td);
    await pg.evaluate(t => { __at(t); render(); }, seen + 36 * sec);
    const lined = await pg.evaluate(() => !!S.live);
    ok('(set-up) The live animation of a new play is lined up 9 s before it is due', lined);
    await pg.evaluate(() => setDelay(90));
    const end = () => pg.evaluate(() => S.live ? S.live.settleAt : null);
    let e = await end();
    ok('Raising the delay from 45 s to 90 s re-times the lined-up animation: it can\'t finish before the new delay', e == null || e >= seen + 90 * sec, e == null ? '' : 'finishes ' + Math.round((e - seen) / 1000) + ' s after the play arrived');
    await pg.evaluate(t => __at(t), seen + 50 * sec);
    let v = await pg.evaluate(ids => __view(ids), [td]); e = await end();
    ok('50 s after the play arrived (new delay 90 s): nothing of it shows, and no animation is about to land it', hidden(v) && (e == null || e >= seen + 90 * sec), desc(v));
    await pg.evaluate(t => { __at(t); if (S.live) endLive(); }, seen + 92 * sec);
    v = await pg.evaluate(ids => __view(ids), [td]);
    ok('… and it shows once it is 90 s old', v.score === after && v.shown[td], desc(v));
    await pg.evaluate(() => setDelay(45));
  });

  /* GameDay chat (spec: delay-and-spoilers, chat): a friend's message appears at its game moment plus your delay, never before. */
  await run('Chat: held messages', async () => {
    const t = await pnow(); ids('8804');
    await open('8804', liveGame('8804', t, () => 300));
    await pg.evaluate(() => { setDelay(45); ChatUI.open(); });
    await pg.waitForFunction(() => ChatUI.debug.state().connected, null, { timeout: 10000 });
    const see = txt => pg.evaluate(txt => { ChatUI.refresh(); return __text().indexOf(txt) >= 0; }, txt);
    const now = await pnow();
    await pg.evaluate(n => ChatUI.debug.conn().say(0, 'ZZHELD marker', n - 40000), now);   /* the sender saw it 40 s ago; due in 5 s at a 45 s delay */
    ok('Chat: a message stamped ahead of your delayed moment is not in the page at all', !(await see('ZZHELD')));
    ok('Chat: …and the Chat button gives no hint of it (no unread dot, no count)', await pg.evaluate(() => $('chatDot').hidden && !/\d/.test($('chatBtn').textContent)));
    await pg.evaluate(t => __at(t), now + 4000);
    ok('Chat: 1 s before it is due it is still not in the page', !(await see('ZZHELD')));
    await pg.evaluate(t => __at(t), now + 5000);
    ok('Chat: exactly when it is due it shows', await see('ZZHELD'));
    await pg.evaluate(() => { $('chatInput').value = 'ZZOWN line'; $('chatForm').requestSubmit(); });
    ok('Chat: your own message shows at once', await see('ZZOWN'));
    await pg.evaluate(() => setDelay(90));
    ok('Chat: raising the delay does not take away a message already shown', await see('ZZHELD') && await see('ZZOWN'));
    const t2 = await pnow();
    await pg.evaluate(n => ChatUI.debug.conn().say(1, 'ZZNEW marker', n - 60000), t2);        /* due at 45 s, not at 90 s */
    ok('Chat: after raising the delay a new message waits for the new delay', !(await see('ZZNEW')));
    await pg.evaluate(t => __at(t), t2 + 30000);
    ok('Chat: …and shows 30 s later', await see('ZZNEW'));
    ok('Chat: a message that arrives late with an older game moment goes at the bottom, not into the history', await pg.evaluate(n => {
      ChatUI.debug.conn().say(0, 'ZZOLD marker', n - 200000); ChatUI.refresh(); const t = document.getElementById('chatLog').textContent;
      return t.indexOf('ZZOLD') > t.indexOf('ZZNEW') && t.indexOf('ZZNEW') > t.indexOf('ZZOWN'); }, t2));
    /* Other games' alerts in the chat come out exactly when the ticker's would: not before the delay. */
    const t3 = await pnow();
    await pg.evaluate(async fx => {
      setDelay(45); S.dongMode = 'sound'; window.mainHot = () => 0; DG.flash = {}; DG.queue = []; DG.pending = [];
      const g = fx.game, sp = allPlays(g).filter(p => p.scoringPlay).pop();
      DG.queue = [{ j: g, p: sp, gid: 'chatalert', seenAt: Date.now() - 10000 }]; dongTick();
    }, FX.find(f => f.type === 'pass_td'));
    ok('Chat alert: 10 s after the other game scored (45 s delay) there is no alert line and no banner', await pg.evaluate(() => !document.querySelector('#chatLog .ca') && !document.getElementById('chatBanner').classList.contains('on')));
    await pg.evaluate(t => { __at(t); dongTick(); }, t3 + 36000);
    ok('Chat alert: it appears with the ticker\'s chime, once the delay has passed (line and banner)', await pg.evaluate(() => !!document.querySelector('#chatLog .ca') && document.getElementById('chatBanner').classList.contains('on') && !!DG.flash.chatalert));
    await pg.evaluate(t => { __at(t); DG.flash = {}; DG.queue = []; DG.pending = []; }, t3);
    await pg.evaluate(() => { setDelay(45); ChatUI.close(); });
    ok('Chat: closing the panel while a message waits keeps it out of the page', await pg.evaluate(n => { ChatUI.debug.conn().say(0, 'ZZLATE marker', Date.now() - 10000); ChatUI.refresh(); return __text().indexOf('ZZLATE') < 0 && $('chatDot').hidden; }, t2));
  });

  await run('Stats, other games and the game list', async () => { res.push(...await pg.evaluate(screenChecks, FX)); });
  await b.close();
  process.exitCode = B.report('delay', res, pg.errors, SUB) ? 1 : 0;
})();
