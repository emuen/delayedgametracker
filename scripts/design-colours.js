/* Rebuild the design system's colours (design/system/tokens.json) from the page's palette and roles in index.html
   (:root and its dark block), so the design system can't drift from the page.
   - Roles point at palette colours, per theme ({paper-200}); the design system page shows them as links to the palette.
   - Palette colours have one value (the page greys out their Dark column as "same as Light").
   - Usage notes already written are kept; new roles get a placeholder to fill in.
   The design system page is read-only ("editing": "code" in design-system.json): the repo copy is the source.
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
const old = {}; for (const t of [...tokens.color.tokens, ...((tokens.palette || {}).tokens || [])]) old[t.name] = String(t.usage || '').replace(MAP, '').replace(/^Palette\. /, '');
const usedBy = {};
for (const r of roles) for (const v of [L[r], D[r]]) { const p = ref(v || ''); if (p) (usedBy[p] = usedBy[p] || new Set()).add(r); }

delete tokens.palette;
const pal = palette.map(p => ({ name: p, value: L[p].toLowerCase(), usage: `Palette. Used by: ${[...(usedBy[p] || [])].join(', ') || 'nothing yet'}.` }));
const rl = roles.map(r => ({ name: r, value: { light: `{${ref(L[r])}}`, dark: `{${ref(r in D ? D[r] : L[r])}}` },
  usage: old[r] || 'Role: describe its one job here.' }));
tokens.color.tokens = [...rl, ...pal];   /* roles first; the design system page links each role to its palette colour */
fs.writeFileSync(TOK, JSON.stringify(tokens, null, 1) + '\n');
console.log(`${palette.length} palette colours, ${roles.length} roles written to design/system/tokens.json`);
