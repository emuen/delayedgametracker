/* Shared browser setup for the four checks (play, delay, rules, UI).
   - open(): a phone-sized page with ESPN, cdnjs (three.js) and fonts stood in, no network needed.
   - Every uncaught page error is collected; report() counts each one as a failure.
   The site is served on 8765 automatically if nothing is running there (CHECK_PORT=... to use another port). */
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright'); }
const fs = require('fs');
const PORT = process.env.CHECK_PORT || 8765;
const THREE = process.env.THREE_JS || '/home/claude/test3d/node_modules/three/build/three.min.js';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const EMPTY_SB = '{"events":[],"leagues":[{"calendar":[]}]}';

/* "beta" or "lab" as the first plain argument checks that folder instead of the root files. */
function folder(argv) { const a = (argv || process.argv.slice(2)).find(x => !x.startsWith('--')); return /^(beta|lab)$/.test(a || '') ? a + '/' : ''; }
function pageUrl(sub, hash) { return 'http://localhost:' + PORT + '/' + (sub || '') + 'index.html' + (hash || ''); }

/* Serve the repo on PORT if nothing answers there yet; the server stops when the check ends. */
function up() { return new Promise(r => require('http').get('http://localhost:' + PORT + '/index.html', x => { x.resume(); r(true); }).on('error', () => r(false))); }
async function serve() {
  if (await up()) return;
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: require('path').join(__dirname, '..'), stdio: 'ignore' });
  srv.unref(); process.on('exit', () => srv.kill());
  for (let i = 0; i < 50 && !(await up()); i++) await new Promise(r => setTimeout(r, 100));
}
async function launch(o) { await serve(); return pw.chromium.launch(o && o.gl ? { args: GL } : {}); }

/* o: viewport, deviceScaleFactor, colorScheme, hasTouch, init (function run before the page's scripts, with o.initArg),
   three: 'real' | 'stub' (default stub: the flat chart), fonts: 'allow' | 'block' (default block),
   espn: function(url) -> body (string or object) for ESPN requests, the FPI power index and league leaders included (default: an empty scoreboard),
   errors: array that collects page errors (default: a new one, returned as pg.errors). */
async function open(b, o) {
  o = o || {};
  const pg = await b.newPage({ viewport: o.viewport || { width: 390, height: 800 }, deviceScaleFactor: o.deviceScaleFactor || 1, colorScheme: o.colorScheme, hasTouch: !!o.hasTouch });
  const errors = o.errors || [];
  pg.errors = errors;
  pg.on('pageerror', e => errors.push(String(e.message).split('\n')[0]));
  if (o.init) await pg.addInitScript(o.init, o.initArg);
  /* A chat name is already set, so the first-visit welcome sheet doesn't cover the page (o.noName: leave it out). */
  if (!o.noName) await pg.addInitScript(() => { try { if (!localStorage.getItem('db_name')) localStorage.setItem('db_name', '"Tester"'); } catch (e) {} });
  const three = o.three === 'real' && fs.existsSync(THREE) ? fs.readFileSync(THREE, 'utf8') : 'window.THREE=undefined;';
  await pg.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: three }));
  await pg.route(/^https:\/\/(site(\.web)?\.api|sports\.core\.api)\.espn\.com\//, r => {
    const body = o.espn ? o.espn(r.request().url()) : EMPTY_SB;
    r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  });
  await pg.route(/fonts\.(googleapis|gstatic)/, r => o.fonts === 'allow' ? r.continue().catch(() => r.abort()) : r.abort());
  await pg.route(/espncdn|static\.www\.nfl\.com/, r => r.abort());
  return pg;
}

/* Waits until the page has settled instead of a fixed time: no finite CSS animation or transition still running
   (sheets sliding in, fades), all images loaded, then two frames. Gives up quietly after `ms`. */
async function settle(pg, ms) {
  await pg.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running' || a.effect.getComputedTiming().iterations === Infinity)
    && [...document.images].every(i => i.complete), null, { timeout: ms || 5000, polling: 'raf' }).catch(() => {});
  await pg.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/* Prints [name, passed, detail] results and the page errors; returns the number of failures (page errors count). */
function report(kind, res, errors, sub) {
  let fail = 0;
  res.forEach(([name, pass, detail]) => { if (!pass) fail++; console.log((pass ? '  ok    ' : '  FAIL  ') + name + (pass || !detail ? '' : '  (' + detail + ')')); });
  const errs = [...new Set(errors || [])];
  errs.forEach(e => console.log('  FAIL  PAGE ERROR ' + e));
  console.log('\n' + res.length + ' ' + kind + ' checks · ' + fail + ' failed · ' + errs.length + ' page errors' + (sub ? ' · ' + sub : ''));
  return fail + errs.length;
}

module.exports = { pw, PORT, THREE, folder, pageUrl, launch, open, settle, report, EMPTY_SB };
