/* Rebuild the design system's colours (design/system/tokens.json) from the page's palette and roles in index.html
   (:root and its dark block), so the design system can't drift from the page.
   - "palette": its own section, one colour per entry (the palette never changes with the theme).
   - "color": the roles only, with their Light and Dark colour. The design system page shows a role's final colour code,
     so each role's usage note starts with the palette colours it uses, e.g. "Light: paper-200 · Dark: slate-700.".
   - Usage notes already written are kept (the part after that first sentence); new roles get a placeholder to fill in.
   node scripts/design-colours.js   then run node tests/design.js. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), TOK = path.join(ROOT, 'design', 'system', 'tokens.json');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const light = (html.match(/:root\{([\s\S]*?)\n\}/) || [])[1] || '';
const dark = (html.match(/@media \(prefers-color-scheme:dark\)\{:root\{([\s\S]*?)\}\}/) || [])[1] || '';
const vars = b => { const o = {}; b.replace(/--([a-z0-9-]+)\s*:\s*([^;]+);?/gi, (_, k, v) => { o[k] = v.trim(); }); return o; };
const L = vars(light), D = vars(dark);
const isColour = v => /^(#[0-9a-f]{3,8}|rgba?\([0-9., ]+\))$/i.test(v);
const ref = v => (String(v).match(/^var\(--([a-z0-9-]+)\)$/i) || [])[1];
const palBlock = vars(light.split(/\/\*\s*ROLES/)[0]);
const palette = Object.keys(palBlock).filter(k => isColour(L[k]));
const roles = Object.keys(L).filter(k => ref(L[k]) && palette.includes(ref(L[k])));

const tokens = JSON.parse(fs.readFileSync(TOK, 'utf8'));
const MAP = /^(Light: [a-z0-9-]+ · Dark: [a-z0-9-]+|[a-z0-9-]+ in both themes)\. /;
const old = {}; for (const t of [...tokens.color.tokens, ...((tokens.palette || {}).tokens || [])]) old[t.name] = String(t.usage || '').replace(MAP, '');
const usedBy = {};
for (const r of roles) for (const v of [L[r], D[r]]) { const p = ref(v || ''); if (p) (usedBy[p] = usedBy[p] || new Set()).add(r); }

tokens.palette = { tokens: palette.map(p => ({ name: p, value: L[p].toLowerCase(),
  usage: `Used by: ${[...(usedBy[p] || [])].join(', ') || 'nothing yet'}.` })) };
const css = v => { const p = ref(v); return p ? L[p].toLowerCase() : v; };
tokens.color.tokens = roles.map(r => {
  const lp = ref(L[r]), dp = ref(r in D ? D[r] : L[r]);
  const map = lp === dp ? `${lp} in both themes.` : `Light: ${lp} · Dark: ${dp}.`;
  return { name: r, value: { light: css(L[r]), dark: css(r in D ? D[r] : L[r]) }, usage: `${map} ${old[r] || 'Role: describe its one job here.'}` };
});
fs.writeFileSync(TOK, JSON.stringify(tokens, null, 1) + '\n');
console.log(`${palette.length} palette colours, ${roles.length} roles written to design/system/tokens.json`);
