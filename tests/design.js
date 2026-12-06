/* Design check: the design system's files in design/system (a snapshot of the agreed design) still match the page.
   - every colour token with a CSS variable of the same name has the same value, light and dark;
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
const isAlias = v => /^\{.*\}$/.test(String(v));
const same = (a, b) => norm(a) === norm(b) || (norm(a) === '#00000000' && norm(b) === 'transparent') || (norm(b) === '#00000000' && norm(a) === 'transparent');
for (const t of T.color.tokens) {
  const v = typeof t.value === 'string' ? { light: t.value } : t.value;
  if (L[t.name] !== undefined && v.light && !isAlias(v.light))
    ok(same(v.light, L[t.name]), `colour "${t.name}" light: design system ${v.light}, page ${L[t.name]}`);
  if (vars(darkBlock)[t.name] !== undefined && v.dark && !isAlias(v.dark))
    ok(same(v.dark, D[t.name]), `colour "${t.name}" dark: design system ${v.dark}, page ${D[t.name]}`);
}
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
