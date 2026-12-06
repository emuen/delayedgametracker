/* Rebuild the design system's colour section (design/system/tokens.json → color) from the page's palette and roles
   in index.html (:root and its dark block), so the design system can't drift from the page.
   - Palette entries (a colour code) become palette tokens, with which roles use them.
   - Roles (var(--palette-name)) become alias tokens, Light and Dark.
   - Usage notes already written for a token are kept; new roles get a placeholder note to fill in.
   node scripts/design-colours.js   then run node tests/design.js. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), TOK = path.join(ROOT, 'design', 'system', 'tokens.json');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const light = (html.match(/:root\{([\s\S]*?)\n\}/) || [])[1] || '';
const dark = (html.match(/@media \(prefers-color-scheme:dark\)\{:root\{([\s\S]*?)\}\}/) || [])[1] || '';
const vars = b => { const o = {}; b.replace(/--([a-z0-9-]+)\s*:\s*([^;]+);?/gi, (_, k, v) => { o[k] = v.trim(); }); return o; };
const L = vars(light), D = vars(dark);
const isHex = v => /^(#[0-9a-f]{3,8}|rgba?\([0-9., ]+\))$/i.test(v);   /* a colour code, see-through ones included */
const ref = v => (String(v).match(/^var\(--([a-z0-9-]+)\)$/i) || [])[1];
const palette = Object.keys(L).filter(k => isHex(L[k]));
const roles = Object.keys(L).filter(k => ref(L[k]) || (k in D && ref(D[k])) || k === 'plate');

const tokens = JSON.parse(fs.readFileSync(TOK, 'utf8'));
const old = {}; for (const t of tokens.color.tokens) old[t.name] = t.usage;
const usedBy = {};
for (const r of roles) for (const v of [L[r], D[r]]) { const p = ref(v || ''); if (p) (usedBy[p] = usedBy[p] || new Set()).add(r); }
const out = [];
for (const p of palette) {
  const fam = p.replace(/-\d+$/, '');
  out.push({ name: p, value: L[p].toLowerCase(),   /* one colour: the palette doesn't change with the theme */
    usage: `Palette (${fam}). Used by: ${[...(usedBy[p] || [])].join(', ') || 'nothing yet'}. Use a role, never this directly.` });
}
const alias = v => { const p = ref(v || ''); return p ? `{${p}}` : (v === 'transparent' ? '#00000000' : v); };
for (const r of roles) {
  const lv = alias(L[r]), dv = alias(r in D ? D[r] : L[r]);
  out.push({ name: r, value: { light: lv, dark: dv }, usage: old[r] || 'Role: describe its one job here.' });
}
for (const keep of ['plate-edge', 'scrim']) { const t = tokens.color.tokens.find(x => x.name === keep); if (t && !out.find(x => x.name === keep)) out.push(t); }
tokens.color.tokens = out;
fs.writeFileSync(TOK, JSON.stringify(tokens, null, 1) + '\n');
console.log(`${palette.length} palette colours, ${roles.length} roles written to design/system/tokens.json`);
