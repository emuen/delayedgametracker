/* Design check: the design system's files in design/system (a snapshot of the agreed design) still match the page.
   - colours: one palette in :root (the only colour codes, in page styles and scripts alike), roles point only at it,
     and the design system has the same palette and roles with the same resolved colours, light and dark;
   - the corner sizes r / rs match (light in :root, dark in the dark block);
   - every component folder has its rules (README.md) and a preview, and the README lists every component;
   - output only: no dates, decisions, exploration names, branches or working notes inside the system.
   node tests/design.js    (under 1 s, no browser) · exits with code 1 if any check fails.
   A mismatch means the design system or the page drifted: the designer agent fixes whichever is wrong
   (the page on beta is the source of truth unless a spec or the running note says otherwise). */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), DS = path.join(ROOT, 'design', 'system');
let checks = 0, failed = 0;
const fail = m => { failed++; console.log('FAIL ' + m); };
const ok = (c, m) => { checks++; if (!c) fail(m); };
const norm = v => String(v).trim().toLowerCase().replace(/\s+/g, '');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const lightBlock = (html.match(/:root\{([\s\S]*?)\n\}/) || [])[1] || '';
const darkBlock = (html.match(/@media \(prefers-color-scheme:dark\)\{:root\{([\s\S]*?)\}\}/) || [])[1] || '';
const vars = b => { const o = {}; b.replace(/--([a-z0-9-]+)\s*:\s*([^;]+);?/gi, (_, k, v) => { o[k] = v.trim(); }); return o; };
const L = vars(lightBlock), D = Object.assign({}, L, vars(darkBlock));
ok(Object.keys(L).length > 5, 'could not read the page\'s light colours (:root)');
ok(Object.keys(vars(darkBlock)).length > 5, 'could not read the page\'s dark colours');

const T = JSON.parse(fs.readFileSync(path.join(DS, 'tokens.json'), 'utf8'));
const DK = vars(darkBlock);
/* Colours: one palette, roles on top. */
const isHex = v => /^(#[0-9a-f]{3,8}|rgba?\([0-9., ]+\))$/i.test(String(v).trim());   /* a colour code, see-through ones included */
const refOf = v => (String(v).trim().match(/^var\(--([a-z0-9-]+)\)$/i) || [])[1];
/* The palette is the colour codes written before the ROLES comment in :root; after it, only roles. */
const palBlock = lightBlock.split(/\/\*\s*ROLES/)[0];
ok(/\/\*\s*ROLES/.test(lightBlock), 'the ROLES comment that ends the palette in :root is missing');
const palette = new Set(Object.keys(vars(palBlock)).filter(k => isHex(L[k])));
ok(palette.size > 10, 'could not find the palette in :root');
const resolve = (k, theme) => { let v = (theme === 'dark' && DK[k] !== undefined) ? DK[k] : L[k], n = 0; while (refOf(v) && n++ < 8) v = L[refOf(v)]; return v; };
for (const k of Object.keys(L).concat(Object.keys(DK))) {
  const v = (DK[k] !== undefined && !(k in L)) ? DK[k] : null;
  for (const [th, val] of [['light', L[k]], ['dark', DK[k]]]) {
    if (val === undefined) continue;
    const r = refOf(val);
    if (r) ok(palette.has(r), `role "${k}" (${th}) points at "${r}", which is not in the palette`);
    else if (isHex(val)) ok(th === 'light' && palette.has(k), `"${k}" (${th}) is a colour code outside the palette: point it at a palette colour`);
    if (palette.has(k) && th === 'dark') fail(`palette colour "${k}" is changed in dark mode: re-point a role instead`);
  }
}
/* No colour codes outside the palette: page styles (declarations only) and every script. */
const style = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
const outside = style.replace(/:root\{[\s\S]*?\n\}/, '').replace(/@media \(prefers-color-scheme:dark\)\{:root\{[\s\S]*?\}\}/, '');
const decl = (outside.match(/:[^;{}]*(#[0-9a-f]{3,8}\b|rgba?\(\s*\d)[^;{}]*[;}]/gi) || []).filter(d => !/^:[a-z-]+\s*#/i.test(d));
ok(!decl.length, `colour code in the page styles outside the palette: ${decl.slice(0, 3).join(' | ')}`);
for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith('.js') && f !== 'vendor-sentry.js')) {
  const m = fs.readFileSync(path.join(ROOT, f), 'utf8').match(/['"]#[0-9a-f]{3,8}['"]|['"][^'"\n]*rgba?\(\s*\d[^'"\n]*['"]/gi);
  ok(!m, `${f} has colour codes (${m && m.slice(0, 3).join(', ')}): use DriveCore.role("<role>") or a role in the page styles`);
}
/* The design system's colours match the page: palette colours with one value each, and roles that point at the same
   palette colours as the page, per theme (the design system page shows those as links). */
const TT = {}; for (const t of T.color.tokens) TT[t.name] = t;
ok(!T.palette, 'tokens.json has a separate palette section: palette colours belong in "color" so roles can point at them');
for (const p of palette) {
  const t = TT[p];
  ok(t && typeof t.value === 'string' && t.value.toLowerCase() === String(L[p]).toLowerCase(), `palette colour "${p}": design system ${t && JSON.stringify(t.value)}, page ${L[p]} (one value; run node scripts/design-colours.js)`);
}
const roleNames = Object.keys(L).filter(k => refOf(L[k]) && palette.has(refOf(L[k])));
for (const k of roleNames) {
  const t = TT[k];
  ok(t, `role "${k}" is missing from the design system (run node scripts/design-colours.js)`);
  if (!t) continue;
  for (const th of ['light', 'dark']) {
    const want = refOf(th === 'dark' && DK[k] !== undefined ? DK[k] : L[k]);
    ok((t.value || {})[th] === `{${want}}`, `role "${k}" ${th}: design system ${(t.value || {})[th]}, page points at ${want}`);
  }
  ok(k.includes('-'), `role "${k}" needs a two-part name (group-job) so the design system files it under a group`);
}
for (const n of Object.keys(TT)) ok(roleNames.includes(n) || palette.has(n), `design system colour "${n}" is neither a role nor a palette colour on the page`);
const DSI = JSON.parse(fs.readFileSync(path.join(DS, 'design-system.json'), 'utf8'));
ok(DSI.editing === 'code', 'design-system.json must keep "editing": "code": the design system page is read-only and the repo copy is the source');
const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
const rad = {}; for (const t of (T.radius || {}).tokens || []) rad[t.name] = t.value;
for (const k of ['r', 'rs']) if (rad[k] && L[k]) ok(same(rad[k], L[k]), `corner "${k}": design system ${rad[k]}, page ${L[k]}`);
const css = fs.readFileSync(path.join(DS, 'components', 'bundle.css'), 'utf8');
const dk = vars(darkBlock), dcss = vars((css.match(/\[data-theme="dark"\]\{([^}]*)\}/) || [])[1] || '');
for (const k of ['r', 'rs']) if (dk[k]) ok(same(dcss[k] || rad[k], dk[k]), `corner "${k}" dark: design system ${dcss[k] || rad[k]}, page ${dk[k]}`);

const readme = fs.readFileSync(path.join(DS, 'README.md'), 'utf8');
const comps = fs.readdirSync(path.join(DS, 'components')).filter(n => fs.statSync(path.join(DS, 'components', n)).isDirectory() && n !== 'Cover');
for (const c of comps) {
  ok(fs.existsSync(path.join(DS, 'components', c, 'README.md')), `component ${c} has no README.md (its rules)`);
  ok(fs.existsSync(path.join(DS, 'components', c, 'preview.html')), `component ${c} has no preview.html`);
  ok(readme.includes(c), `README's component list doesn't name ${c}`);
}
/* Output only: the system shows the agreement, not how it was reached. No dates, decisions, owners, exploration or
   mood-board names, branches or working notes in the brand book, component rules, token notes or theme names. */
const PROCESS = /\b(20\d\d|TODO|not yet|not synced|chosen|decided|decision|mood ?board|exploration|direction [A-Z]|round \d|beta|lab|experiment|branch|repo(sitory)?|owner|previously|used to|ballpark × station|station|blue-hour)\b/i;
const texts = [['README.md', readme], ['tokens.json', JSON.stringify(T)]];
for (const c of comps) { const f = path.join(DS, 'components', c, 'README.md'); if (fs.existsSync(f)) texts.push([`components/${c}/README.md`, fs.readFileSync(f, 'utf8')]); }
for (const [name, text] of texts) { const m = text.match(PROCESS); ok(!m, `${name} holds process, not output ("${m && m[0]}"): keep history and working notes in design/notes.md`); }
console.log(`${checks} design checks · ${failed} failed`);
process.exit(failed ? 1 : 0);
