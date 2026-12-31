/* Visual check: pictures compared with saved "known good" pictures (tests/visual/), like the play check does for text.
   node tests/visual.js            draws the drive chart for a set of example plays (flat and 3D) plus key UI screens,
                                   and flags any picture that changed by more than a little (diff images: tests/out/visual-diff/)
   node tests/visual.js --accept   saves this run as known good (the go-live does this, like the play check)
   Runs in the session only, not on GitHub: pictures depend on the machine's fonts and graphics, and the sessions all
   use the same machine image, so comparing there is steady. Covers the drawing and styling rules (drive-chart,
   info-box placement and styling, chips, cards, team colours); a flagged change is shown to the owner at go-live.
   On GitHub it compares against production drawn on the same machine in the same run (VISUAL_GOLD = the folder
   production's pictures were saved to), so the machine's fonts and graphics cancel out; there it only lists
   changes and keeps the diff images as a download (scripts/visual-check.sh). */
const B = require('./browser');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const DIR = __dirname, OUT = path.join(DIR, 'out'), GOLD = process.env.VISUAL_GOLD || path.join(DIR, 'visual'), DIFF = path.join(OUT, 'visual-diff');
const ACCEPT = process.argv.includes('--accept');
/* One example per drawing rule: score, change of possession, defensive score, safety, a play wiped out by a penalty,
   a kick return, a field goal, a note line, a long play, several players. */
const TYPES = '^(pass_td|int_ret_gain|int_td|safety|pen_td_null|punt_return|fg_good|rev_chal_up|lat_multi|pass_lateral)$';
const UI = ['light-game list', 'light-game view', 'light-ticker card', 'dark-game view'];
const LIMIT = 0.005;   /* more than 0.5% of the pixels visibly different = changed */
/* Game times on the screens follow the machine's time zone: draw on the owner's (Copenhagen) so every session matches. */
const VIS_ENV = Object.assign({}, process.env, { TZ: 'Europe/Copenhagen' });

function draw() {
  const run = mode => {
    execFileSync('node', [path.join(DIR, 'run.js'), TYPES, '--shots'].concat(mode === '3d' ? ['--3d'] : []), { stdio: 'ignore', env: VIS_ENV });
    const src = path.join(OUT, 'img'), dst = path.join(OUT, 'visual-new', mode); fs.mkdirSync(dst, { recursive: true });
    fs.readdirSync(src).forEach(f => fs.copyFileSync(path.join(src, f), path.join(dst, f)));   /* run.js wrote only the TYPES examples (img/ was emptied first) */
  };
  fs.rmSync(path.join(OUT, 'visual-new'), { recursive: true, force: true }); fs.rmSync(path.join(OUT, 'img'), { recursive: true, force: true });
  run('2d'); fs.rmSync(path.join(OUT, 'img'), { recursive: true, force: true }); run('3d');
  try { execFileSync('node', [path.join(DIR, 'ui.js')], { stdio: 'ignore', env: VIS_ENV }); } catch (e) { /* UI flags are the UI check's business; the screens are still written */ }
  const ui = path.join(OUT, 'visual-new', 'ui'); fs.mkdirSync(ui, { recursive: true });
  UI.forEach(n => { const f = path.join(OUT, 'ui-' + n + '.png'); if (fs.existsSync(f)) fs.copyFileSync(f, path.join(ui, n.replace(/ /g, '_') + '.png')); });
}
function files(root) { const o = []; for (const d of fs.existsSync(root) ? fs.readdirSync(root) : []) for (const f of fs.readdirSync(path.join(root, d))) o.push(d + '/' + f); return o.sort(); }

(async () => {
  draw();
  const NEW = path.join(OUT, 'visual-new'), now = files(NEW);
  if (ACCEPT) { fs.rmSync(GOLD, { recursive: true, force: true }); now.forEach(f => { fs.mkdirSync(path.dirname(path.join(GOLD, f)), { recursive: true }); fs.copyFileSync(path.join(NEW, f), path.join(GOLD, f)); });
    console.log(now.length + ' pictures saved as known good in tests/visual/'); return; }
  const old = files(GOLD); fs.rmSync(DIFF, { recursive: true, force: true }); fs.mkdirSync(DIFF, { recursive: true });
  if (!old.length) { console.log('No known good pictures yet: run node tests/visual.js --accept'); process.exitCode = 1; return; }
  const b = await B.launch(), pg = await b.newPage(); let changed = 0;
  for (const f of [...new Set(old.concat(now))]) {
    if (!now.includes(f)) { console.log('~ ' + f + ': missing now'); changed++; continue; }
    if (!old.includes(f)) { console.log('~ ' + f + ': new picture (no known good)'); changed++; continue; }
    const uri = p => 'data:image/' + (p.endsWith('.png') ? 'png' : 'jpeg') + ';base64,' + fs.readFileSync(p).toString('base64');
    const r = await pg.evaluate(async ([a, c]) => {
      const load = s => new Promise(f => { const i = new Image(); i.onload = () => f(i); i.src = s; });
      const [A, C] = await Promise.all([load(a), load(c)]);
      if (A.width !== C.width || A.height !== C.height) return { size: true };
      const cv = document.createElement('canvas'); cv.width = A.width; cv.height = A.height; const x = cv.getContext('2d');
      x.drawImage(A, 0, 0); const da = x.getImageData(0, 0, A.width, A.height).data; x.drawImage(C, 0, 0); const id = x.getImageData(0, 0, A.width, A.height), dc = id.data;
      let n = 0; for (let i = 0; i < da.length; i += 4) { const d = Math.max(Math.abs(da[i] - dc[i]), Math.abs(da[i + 1] - dc[i + 1]), Math.abs(da[i + 2] - dc[i + 2]));
        if (d > 40) { n++; dc[i] = 255; dc[i + 1] = 0; dc[i + 2] = 255; } }
      x.putImageData(id, 0, 0); return { share: n / (da.length / 4), diff: cv.toDataURL('image/png').split(',')[1] };
    }, [uri(path.join(GOLD, f)), uri(path.join(NEW, f))]);
    if (r.size || r.share > LIMIT) { changed++; console.log('~ ' + f + ': ' + (r.size ? 'size changed' : (r.share * 100).toFixed(1) + '% of the picture changed') + ' (diff: tests/out/visual-diff/)');
      if (r.diff) fs.writeFileSync(path.join(DIFF, f.replace('/', '-').replace(/\.jpg$/, '.png')), Buffer.from(r.diff, 'base64')); }
  }
  await b.close();
  console.log('\n' + now.length + ' pictures · ' + changed + ' changed vs known good');
  process.exitCode = changed ? 1 : 0;
})();
