/* Reporting check: error reports to Sentry (monitor.js) work on the real addresses and never spoil.
   node tests/monitor.js            checks the root files
   node tests/monitor.js beta|lab   checks the beta/ or lab/ folder instead
   The page is opened at its real production, beta and lab addresses (served from this folder, with a stand-in
   DSN), a live game is shown, a play is tapped, play text is written to the console, then an error and a
   quiet problem are raised. Every report that would leave the phone is caught and read: it must carry no
   play text, no taps or console lines, and no error text made from play text. The lab and a simulation must send nothing.
   The chat must be off at the production address and on at beta and lab.
   Exits with code 1 if any check fails (spec: environments-and-release). */
const fs = require('fs'), path = require('path');
const B = require('./browser.js');
const SUB = B.folder(), DIR = path.join(__dirname, '..', SUB);
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures.json'), 'utf8'));
const DSN = 'https://checkkey@o1.ingest.sentry.io/1';
const TYPES = { '.js': 'application/javascript', '.html': 'text/html', '.json': 'application/json', '.mp3': 'audio/mpeg' };

/* A live game with real plays, the same as the load check uses. */
const fx = FX.find(f => f.type === 'pass_td'), id = fx.game.header.id, sum = JSON.parse(JSON.stringify(fx.game));
sum.header.competitions[0].status = { period: 3, displayClock: '8:42', type: { state: 'in', name: 'STATUS_IN_PROGRESS', shortDetail: '8:42 - 3rd' } };
const plays = [];
((sum.drives || {}).previous || []).concat(sum.drives.current ? [sum.drives.current] : []).forEach(d => (d.plays || []).forEach(p => p.text && plays.push(p.text)));
/* Pieces of play text that must never appear in a report: the start of every play's text (who did what). */
const secrets = [...new Set(plays.map(t => t.slice(0, 18)).filter(t => t.length >= 12))];

/* Opens the page at a real address; returns the report bodies sent to Sentry. */
let fbOn = false, failFile = null, cutFile = null;   /* failFile: a page file that never arrives, to test that case */   /* serve chat.js with a Firebase config, to test the chat failing to load */
async function visit(b, address, act) {
  const errors = [], sent = [];
  const pg = await B.open(b, { errors, espn: u => /summary/.test(u) ? sum : B.EMPTY_SB });
  await pg.route('https://emuen.github.io/**', r => {
    let rel = new URL(r.request().url()).pathname.replace(/^\/delayedgametracker\/(beta\/|lab\/)?/, '') || 'index.html';
    if (rel === failFile) return r.abort();
    if (rel === cutFile) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(DIR, rel), 'utf8').slice(0, 2000) });   /* arrives cut short */
    let file = path.join(DIR, rel);
    if (!fs.existsSync(file)) file = path.join(__dirname, '..', rel);   /* shared root files */
    if (!fs.existsSync(file)) return r.fulfill({ status: 404, body: '' });
    let body = fs.readFileSync(file);
    if (rel === 'chat.js' && fbOn) body = String(body).replace('var CHAT_FIREBASE = null', 'var CHAT_FIREBASE = {apiKey:"x",databaseURL:"https://x.firebaseio.com"}');
    if (rel === 'monitor.js') body = String(body).replace(/var MON_DSN = "[^"]*"/, 'var MON_DSN = "' + DSN + '"').replace(/MON_LOAD_AFTER_MS = \d+/, 'MON_LOAD_AFTER_MS = 100');
    r.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body });
  });
  await pg.route(/gstatic\.com\/firebasejs/, r => r.abort());
  await pg.route(/ingest\.sentry\.io/, r => { sent.push(r.request().postData() || ''); r.fulfill({ status: 200, body: '{}' }); });
  await pg.goto(address);
  await pg.waitForTimeout(1500);
  if (act) await act(pg);
  await pg.waitForTimeout(2500);
  await pg.close();
  return { sent, errors: errors.filter(e => !/check-boom/.test(e)) };
}
/* What a test user does: taps a drive, a play's text goes to the console, then something breaks. */
async function act(pg) {
  const s = await pg.$('#drives button.drive'); if (s) await s.click().catch(() => {});
  await pg.evaluate(t => {
    console.log(t);
    window.Monitor.problem('check-problem', { minutes: 3, status: 'STATUS_IN_PROGRESS', text: t, score: '21-14' });
    setTimeout(() => { throw new Error('check-boom ' + t + ' ' + 'x'.repeat(300)); }, 0);
    /* An error event with no Error object, only a message made from play text (raw text must not get through). */
    window.dispatchEvent(new ErrorEvent('error', { message: 'check-bare ' + t }));
  }, plays[plays.length - 1] || 'no plays');
}
/* The feed stall rule, driven directly with made-up feed states and times; returns the problems it raised. */
async function stall(pg) {
  return pg.evaluate(() => {
    const got = [], real = window.Monitor.problem;
    window.Monitor.problem = (k, info) => got.push(k + ':' + JSON.stringify(info));
    const st = (state, name) => ({ header: { competitions: [{ status: { type: { state, name } } }] } }), MIN = 60000, T = 1e12;
    const out = {};
    window.lastNewPlayAt = 0; window.feedFails = 0;
    feedHealth(true, st('pre', 'STATUS_SCHEDULED'), '', 0, T);
    feedHealth(true, st('pre', 'STATUS_SCHEDULED'), '', 0, T + 29 * MIN);
    feedHealth(true, st('in', 'STATUS_IN_PROGRESS'), '', 0, T + 30 * MIN);
    out.kickoff = got.length;
    feedHealth(true, st('in', 'STATUS_HALFTIME'), '', 0, T + 31 * MIN);
    feedHealth(true, st('in', 'STATUS_HALFTIME'), '', 0, T + 55 * MIN);
    feedHealth(true, st('in', 'STATUS_IN_PROGRESS'), '', 0, T + 56 * MIN);
    out.halftime = got.length;
    feedHealth(true, st('in', 'STATUS_DELAYED'), '', 0, T + 57 * MIN);
    feedHealth(true, st('in', 'STATUS_DELAYED'), '', 0, T + 90 * MIN);
    feedHealth(true, st('in', 'STATUS_IN_PROGRESS'), '', 0, T + 91 * MIN);
    out.delay = got.length;
    feedHealth(true, st('in', 'STATUS_IN_PROGRESS'), '', 0, T + 112 * MIN);
    out.stalled = got.slice();
    got.length = 0;
    for (let i = 0; i < 3; i++) feedHealth(false, null, 'HTTP 503', 0, T + 113 * MIN);
    out.failing = got.slice();
    window.Monitor.problem = real;
    return out;
  });
}
/* Sentry's envelopes: one JSON header line, then item header and item lines. */
function events(sent) {
  const out = [];
  sent.forEach(s => s.split('\n').forEach(l => { try { const j = JSON.parse(l); if (j.exception || j.message) out.push(j); } catch (e) {} }));
  return out;
}

(async () => {
  const res = [], errs = [];
  const b = await B.launch();
  const base = 'https://emuen.github.io/delayedgametracker/';

  const prod = await visit(b, base + '#g-' + id, act); errs.push(...prod.errors);
  const ev = events(prod.sent), all = prod.sent.join('\n');
  const err = ev.find(e => e.exception && !(e.tags || {}).problem);
  const prob = ev.find(e => (e.tags || {}).problem === 'check-problem');
  res.push(['Production: an error is reported', !!err, ev.length + ' reports']);
  res.push(['…a quiet problem is reported, with the game id', !!prob && (prob.tags || {}).game === id, prob ? JSON.stringify(prob.tags) : 'none']);
  res.push(['…marked as production', !!err && err.environment === 'production', err && err.environment]);
  const leak = secrets.filter(t => all.includes(t));
  res.push(['…no play text in anything sent (' + secrets.length + ' plays)', !leak.length && !/TOUCHDOWN/.test(all), leak.slice(0, 2).join(' | ')]);
  res.push(['…no score or free text in a problem\'s details', !!prob && !/21-14/.test(JSON.stringify(prob)) && !('text' in ((prob.contexts || {}).details || {})), prob && JSON.stringify((prob.contexts || {}).details)]);
  const crumbs = ev.flatMap(e => e.breadcrumbs || []).map(c => c.category);
  res.push(['…no taps or console lines in the trail before an error', !crumbs.some(c => /^(ui\.|console)/.test(c || '')), [...new Set(crumbs)].join(', ')]);
  const val = err ? ((err.exception.values || [])[0] || {}).value || '' : '';
  res.push(['…an error text made from play text is withheld (file and line kept)', val === '(text withheld: may hold game details)' && !!((err.exception.values[0].stacktrace || {}).frames || []).length, val.slice(0, 60)]);
  res.push(['…no screen recording', !/replay_event|replay_recording/.test(all), '']);
  res.push(['…an error with no Error object sends no raw text', !/check-bare|__serialized__/.test(all), '']);

  let st = null;
  await visit(b, base + '#g-' + id, async pg => { st = await stall(pg); });
  res.push(['Feed stall: no report when a game opened early kicks off', st && st.kickoff === 0, st && st.kickoff]);
  res.push(['…nor after halftime, nor after a weather delay', st && st.halftime === 0 && st.delay === 0, st && [st.halftime, st.delay].join(', ')]);
  res.push(['…but over 20 minutes in play with no new play is reported', st && st.stalled.length === 1 && /^feed-stalled:\{"minutes":22/.test(st.stalled[0]), st && st.stalled.join(' ')]);
  res.push(['Feed failing: reported with a short code only', st && st.failing.length === 1 && st.failing[0] === 'feed-failing:{"fails":3,"error":"HTTP_503"}', st && st.failing.join(' ')]);

  const beta = await visit(b, base + 'beta/#g-' + id, act); errs.push(...beta.errors);
  const bev = events(beta.sent);
  res.push(['Beta: reports, marked as beta', bev.length > 0 && bev.every(e => e.environment === 'beta'), bev.map(e => e.environment).join(', ')]);

  const lab = await visit(b, base + 'lab/#g-' + id, act); errs.push(...lab.errors);
  res.push(['Lab: sends nothing', lab.sent.length === 0, lab.sent.length + ' requests']);
  const sim = await visit(b, base + '?sim=1&speed=16#g-' + id, act); errs.push(...sim.errors);
  res.push(['Simulation: sends nothing', sim.sent.length === 0, sim.sent.length + ' requests']);

  /* The chat can't load Firebase: the page says "Chat unavailable", keeps working, and reports codes only (no names or text). */
  fbOn = true; let txt = '';
  const chat = await visit(b, base + 'beta/#g-' + id, async pg => {
    await pg.evaluate(() => { localStorage.setItem('db_name', '"Secretname"'); ChatUI.open(); });
    await pg.waitForFunction(() => /unavailable/i.test(document.getElementById('chatGate').textContent), null, { timeout: 8000 }).catch(() => {});
    txt = await pg.evaluate(() => document.getElementById('chatGate').textContent + '|' + document.getElementById('mid').textContent);
  }); errs.push(...chat.errors);
  fbOn = false;
  const cev = events(chat.sent).find(e => (e.tags || {}).problem === 'chat-load');
  res.push(['Chat: when Firebase cannot load, the panel says "Chat unavailable" and the page keeps going', /Chat unavailable/.test(txt) && /Q\d|Final|Kickoff/.test(txt), txt]);
  res.push(['…and reports chat-load with codes only, no name or message text', !!cev && !/Secretname/.test(chat.sent.join('\n')) && JSON.stringify((cev.contexts || {}).details || {}) === '{"step":"script","code":"load"}', cev ? JSON.stringify((cev.contexts || {}).details) : 'none']);

  /* A page file never arrives: one clear report naming it, none of its knock-on errors, and a reload banner. */
  failFile = 'drivecore.js'; let bar = null;
  const miss = await visit(b, base + '#g-' + id, async pg => {
    bar = await pg.evaluate(() => { const n = document.getElementById('reloadBar'); return n && getComputedStyle(n).visibility === 'visible' ? n.textContent : null; });
  });
  failFile = null;
  const mev = events(miss.sent), mp = mev.filter(e => (e.tags || {}).problem === 'core-file-missing');
  res.push(['Missing page file: reported once as core-file-missing, naming the file', mp.length === 1 && JSON.stringify((mp[0].contexts || {}).details || {}) === '{"file":"drivecore.js"}', mev.map(e => (e.tags || {}).problem || 'error').join(', ')]);
  res.push(['…its knock-on errors are not reported', mev.length === mp.length, mev.length + ' reports']);
  res.push(['…and the page offers a reload', /Tap to reload/.test(bar || ''), bar || 'no banner']);

  cutFile = 'core.js';
  const half = await visit(b, base + '#g-' + id, async () => {}); cutFile = null;
  const hev = events(half.sent);
  res.push(['A page file cut short: also one report naming it, without its knock-on errors', hev.length === 1 && JSON.stringify((hev[0].contexts || {}).details || {}) === '{"file":"core.js"}', hev.map(e => (e.tags || {}).problem || 'error').join(', ')]);

  /* Something the page catches and carries on from: in the console and in Sentry, with the error's own words. */
  let said = [];
  const caught = await visit(b, base + '#g-' + id, async pg => {
    pg.on('console', m => said.push(m.text()));
    await pg.evaluate(() => { const E = window.Chart2D, r = E.render; E.render = () => { throw new Error('3D context lost'); }; S.keys.drives = null; render(); E.render = r; });
  }); errs.push(...caught.errors);
  const cv = events(caught.sent).filter(e => (e.tags || {}).problem === 'chart-2d-failed');
  res.push(['A failure the page catches reaches Sentry whole, and the console', cv.length === 1 && cv[0].exception.values[0].value === '3D context lost' && said.some(t => /chart-2d-failed/.test(t)), cv.length + ' reports, console: ' + said.join(' ')]);

  /* A content blocker stops monitor.js: the page runs as usual, just without reports. */
  failFile = 'monitor.js'; let rows = 0;
  const blocked = await visit(b, base + '#g-' + id, async pg => {
    rows = await pg.evaluate(() => { Monitor.fail('x'); Monitor.problem('x'); return document.querySelectorAll('#drives button.drive').length; });
  }); failFile = null; errs.push(...blocked.errors);
  res.push(['With monitor.js blocked the game still shows', rows > 0 && !blocked.sent.length, rows + ' drives']);

  /* The chat is off on the production link until the owner launches it (chatui.js, CHATUI_ON_PRODUCTION); beta and lab keep it. */
  const shown = pg => pg.evaluate(() => {
    const vis = id => { const n = document.getElementById(id); return !!n && getComputedStyle(n).display !== 'none'; };
    ChatUI.welcome(true); ChatUI.open();
    return { btn: vis('chatBtn'), sect: vis('setChatSect'), welcome: !document.getElementById('nameSheet').hidden, panel: !document.getElementById('chatPanel').hidden };
  });
  let pc = null, bc = null, lc = null, sc = null;
  await visit(b, base + '#g-' + id, async pg => { pc = await shown(pg); });
  await visit(b, base + 'index.html?sim=1&speed=16#g-' + id, async pg => { sc = await shown(pg); });
  await visit(b, base + 'beta/#g-' + id, async pg => { bc = await shown(pg); });
  await visit(b, base + 'lab/#g-' + id, async pg => { lc = await shown(pg); });
  const none = c => !!c && !c.btn && !c.sect && !c.welcome && !c.panel;
  res.push(['Chat off on production: no Chat button, no chat name in Settings, no welcome sheet, the panel never opens', none(pc), JSON.stringify(pc)]);
  res.push(['…a simulation on the production link too', none(sc), JSON.stringify(sc)]);
  res.push(['…but beta and lab have the chat', !!bc && bc.btn && bc.sect && bc.panel && !!lc && lc.btn && lc.panel, JSON.stringify([bc, lc])]);

  await b.close();
  process.exitCode = B.report('reporting', res, errs, SUB) ? 1 : 0;
})();
