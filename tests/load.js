/* Load check: the page stays light (data, work on the phone), it doesn't hammer ESPN, and no two page scripts declare the same global name
   (all page scripts share one global scope, so a second `var X` silently overwrites the first).
   node tests/load.js            checks the root files
   node tests/load.js beta|lab   checks the beta/ or lab/ folder instead
   Needs the repo served on :8765 (python3 -m http.server 8765). Exits with code 1 if any check fails. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const B = require('./browser.js');
const SUB = B.folder(), DIR = path.join(__dirname, '..', SUB);
/* What the page may weigh and do. Going over a limit fails the check: make it lighter, or raise the limit with the
   owner's yes and the reason in the running note. Sizes are what the phone downloads (compressed), in kB. */
const LIMIT = { page: 210, players: 160, styleReads: 60 };
const gz = f => zlib.gzipSync(fs.readFileSync(f)).length / 1000;
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures.json'), 'utf8'));

/* Top-level names per page script: lines that start at column 0 with var/let/const/function. The page keeps
   its top-level declarations unindented, so this is enough without a JavaScript parser. */
function globalsOf(src) {
  const out = [];
  src.split('\n').forEach(l => {
    let m = /^function\s+([A-Za-z_$][\w$]*)/.exec(l); if (m) { out.push(m[1]); return; }
    m = /^(?:var|let|const)\s+(.*)$/.exec(l); if (!m) return;
    /* "var a=1, b={x:1,y:2}, c": take the names before "=" at bracket depth 0 */
    let depth = 0, cur = '', parts = [];
    for (const ch of m[1]) { if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth--; if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; } else if (ch === ';' && depth === 0) break; else cur += ch; }
    parts.push(cur);
    parts.forEach(p => { const n = /^\s*([A-Za-z_$][\w$]*)/.exec(p); if (n) out.push(n[1]); });
  });
  return out;
}

(async () => {
  const res = [];
  const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
  const files = [...html.matchAll(/<script src="([\w.-]+\.js)\?/g)].map(m => m[1]);
  if (fs.existsSync(path.join(DIR, 'chart3d.js'))) files.push('chart3d.js');   /* loaded later by main.js */
  const seen = {};
  files.forEach(f => globalsOf(fs.readFileSync(path.join(DIR, f), 'utf8')).forEach(n => (seen[n] = seen[n] || []).push(f)));
  const dup = Object.keys(seen).filter(n => seen[n].length > 1);
  res.push(['No two page scripts declare the same global name', !dup.length, dup.map(n => n + ' (' + seen[n].join(', ') + ')').join('; ')]);

  const page = ['index.html'].concat(files).reduce((n, f) => n + gz(path.join(DIR, f)), 0), players = gz(path.join(__dirname, '..', 'players.json'));
  res.push(['The page and its scripts download as at most ' + LIMIT.page + ' kB', page <= LIMIT.page, Math.round(page) + ' kB']);
  res.push(['…and the player list as at most ' + LIMIT.players + ' kB (then kept on the phone)', players <= LIMIT.players, Math.round(players) + ' kB']);

  /* A live game open for 4 s: the game summary is read once on opening and then every few seconds, never in a loop. */
  const fx = FX.find(f => f.type === 'pass_td'), id = fx.game.header.id, sum = JSON.parse(JSON.stringify(fx.game));
  sum.header.competitions[0].status = { period: 3, displayClock: '8:42', type: { state: 'in', name: 'STATUS_IN_PROGRESS', shortDetail: '8:42 - 3rd' } };
  let summaries = 0, boards = 0;
  const b = await B.launch(), pg = await B.open(b, { espn: u => { if (/summary/.test(u)) { summaries++; return sum; } boards++; return B.EMPTY_SB; } });
  await pg.goto(B.pageUrl(SUB, '#g-' + id));
  await pg.waitForTimeout(4000);
  res.push(['A live game open for 4 s reads its summary at most 3 times', summaries <= 3, summaries + ' summary requests']);
  res.push(['…and the scoreboard at most 4 times', boards <= 4, boards + ' scoreboard requests']);
  /* Playing a drive: the animation draws many frames a second, so it mustn't ask the page's styles for colours each time. */
  const reads = await pg.evaluate(async () => {
    let n = 0; const get = CSSStyleDeclaration.prototype.getPropertyValue;
    CSSStyleDeclaration.prototype.getPropertyValue = function (k) { n++; return get.call(this, k); };
    const rp = document.querySelector('.dc-rp'); if (!rp) return -1;
    rp.click(); await new Promise(r => setTimeout(r, 2000)); const on = rp.classList.contains('on'); if (on) rp.click();
    CSSStyleDeclaration.prototype.getPropertyValue = get; return on ? n : -1;
  });
  res.push(['Playing a drive for 2 s reads the page\'s styles at most ' + LIMIT.styleReads + ' times', reads >= 0 && reads <= LIMIT.styleReads, reads < 0 ? 'the drive did not play' : reads + ' reads']);
  /* Scrolling asks where the pinned chart is many times a second: that mustn't read the page's styles each time. */
  const pin = await pg.evaluate(async () => {
    document.body.style.paddingBottom = '2000px';   /* the example game is short: make it long enough to scroll */
    let n = 0, moved = 0; const get = window.getComputedStyle; window.getComputedStyle = function () { n++; return get.apply(window, arguments); };
    for (let i = 0; i < 20; i++) { const y = scrollY; scrollBy(0, i < 14 ? 60 : -60); await new Promise(r => requestAnimationFrame(r)); if (scrollY !== y) moved++; }
    window.getComputedStyle = get; const stuck = !!document.querySelector('.chartpin.stuck'); document.body.style.paddingBottom = ''; return { n, moved, stuck };
  });
  res.push(['Scrolling the game view reads the styles at most twice, not on every step', pin.moved > 5 && pin.stuck && pin.n <= 2, JSON.stringify(pin)]);
  /* Offline: errors are retried calmly, not in a loop. */
  summaries = 0;
  await pg.route('https://site.api.espn.com/**', r => { summaries++; r.abort(); });
  await pg.waitForTimeout(4000);
  res.push(['Offline, a failing feed is retried at most twice in 4 s', summaries <= 2, summaries + ' tries']);
  await b.close();
  process.exitCode = B.report('load', res, pg.errors, SUB) ? 1 : 0;
})();
