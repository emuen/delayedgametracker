/* Shared by the type check (tests/types.js) and the lint check (tests/lint.js): the page scripts, the
   code tools (TypeScript, ESLint: installed on GitHub, global in sessions) and one TypeScript program
   over all page scripts (they share one global scope, so they are read together, in load order). */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

/* index.html's scripts in load order, plus chart3d.js (main.js loads it); not Sentry's own code. */
function pageScripts() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const files = [...html.matchAll(/<script src="([\w.-]+\.js)\?/g)].map(m => m[1]).filter(f => f !== 'vendor-sentry.js');
  if (fs.existsSync(path.join(ROOT, 'chart3d.js'))) files.push('chart3d.js');
  return files;
}

function tool(name, install) {
  const tries = [name];
  try { tries.push(path.join(require('child_process').execSync('npm root -g', { encoding: 'utf8' }).trim(), name)); } catch (e) { /* no npm */ }
  for (const t of tries) { try { return require(t); } catch (e) { /* next */ } }
  console.error(name + ' not found: ' + install); process.exit(2);
}
const typescript = () => tool('typescript', 'npm i -g typescript@6.0.2');
const eslint = () => tool('eslint', 'npm i -g eslint@10.1.0');

function program(ts, files) {
  const cfg = ts.parseJsonConfigFileContent(ts.readConfigFile(path.join(ROOT, 'tsconfig.json'), ts.sys.readFile).config, ts.sys, ROOT);
  return ts.createProgram(files.map(f => path.join(ROOT, f)).concat(path.join(__dirname, 'types', 'globals.d.ts')), cfg.options);
}

/* Known problems ("baseline") files: { key: count }. A key may appear up to its count; more is new. */
function readKnown(file) { return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}; }
function writeKnown(file, list) {
  const count = {}; list.forEach(p => { count[p.key] = (count[p.key] || 0) + 1; });
  const sorted = {}; Object.keys(count).sort().forEach(k => { sorted[k] = count[k]; });
  fs.writeFileSync(file, JSON.stringify(sorted, null, 1) + '\n');
}
/* Splits found problems into new ones and counts the known ones that were fixed. */
function compare(found, known, strictFiles) {
  const fresh = [], seen = {}, count = {};
  found.forEach(p => {
    count[p.key] = (count[p.key] || 0) + 1;
    seen[p.key] = (seen[p.key] || 0) + 1;
    const allowed = (strictFiles || []).includes(p.file) ? 0 : (known[p.key] || 0);
    if (seen[p.key] > allowed) fresh.push(p);
  });
  const fixed = Object.keys(known).reduce((n, k) => n + Math.max(0, known[k] - (count[k] || 0)), 0);
  return { fresh, fixed };
}

module.exports = { ROOT, pageScripts, typescript, eslint, program, readKnown, writeKnown, compare };
