/* Sabotage drill (mutation test): plants hundreds of small bugs in the files that matter most, one at a time ("at
   least" becomes "more than", a condition flips, a value goes missing), and runs the fast tests against each. A
   planted bug the tests don't notice is a gap in the tests. Writes openspec/maintenance/drill.md: a score per file
   and every bug that got through.
   harness.json: "drill": { "files": ["rules.js"], "run": "node tests/unit.js", "ignore": ["assets"] }
   JavaScript and TypeScript only. The run command must be quick: it runs once per planted bug. Not on GitHub (too slow). */
"use strict";
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const L = require('./lib.js');
const TOOL = path.join(os.homedir(), '.harness-tools/stryker');

function main(args) {
  const c = L.config(), ROOT = L.ROOT;
  if (!c.drill) { console.log('This project has no drill (harness.json, "drill").'); return 0; }
  const all = c.drill.files, files = args.length ? args : all, TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'drill-'));
  if (files.length < all.length) console.log('Only part of the files: the result is shown, not saved.');
  if (!fs.existsSync(path.join(TOOL, 'node_modules/.bin/stryker'))) {
    console.log('Installing Stryker into ' + TOOL + ' …');
    fs.mkdirSync(TOOL, { recursive: true });
    cp.execSync('npm init -y >/dev/null && npm i -s @stryker-mutator/core@9.6.1 typescript@6.0.2 >/dev/null 2>&1', { cwd: TOOL, stdio: 'inherit', shell: '/bin/sh' });
  }
  const config = {
    testRunner: 'command', commandRunner: { command: c.drill.run }, mutate: files,
    reporters: ['json'], jsonReporter: { fileName: path.join(TMP, 'result.json') },
    coverageAnalysis: 'off', concurrency: 4, timeoutMS: 10000, tempDirName: path.join(TMP, 'sandboxes'),
    ignorePatterns: ['.git', '.claude', '.agents', 'openspec', 'design', 'harness/out', ...(c.drill.ignore || [])]
  };
  fs.writeFileSync(path.join(TMP, 'stryker.json'), JSON.stringify(config));
  const run = cp.spawnSync(path.join(TOOL, 'node_modules/.bin/stryker'), ['run', path.join(TMP, 'stryker.json')], { cwd: ROOT, encoding: 'utf8' });
  if (!fs.existsSync(path.join(TMP, 'result.json'))) { console.error((run.stdout || '') + (run.stderr || '')); throw L.stop('the drill did not run (see above)'); }

  const result = JSON.parse(fs.readFileSync(path.join(TMP, 'result.json'), 'utf8'));
  const today = new Date().toISOString().slice(0, 10);
  const out = ['# Sabotage drill', '', 'Last run: ' + today + ' · `node harness/run.js drill` · planted bugs the tests caught, per file.', '',
    'A bug that got through is a gap in the tests: add a test that fails with it (normal case, boundary, missing data), or, if it changes nothing anyone could see, leave it.', '',
    '| File | Planted | Caught | Got through | Score |', '| --- | --- | --- | --- | --- |'];
  const detail = [];
  Object.keys(result.files).sort().forEach(f => {
    const src = result.files[f].source.split('\n');
    const ms = result.files[f].mutants;
    const caught = ms.filter(m => m.status === 'Killed' || m.status === 'Timeout').length;
    const missed = ms.filter(m => m.status === 'Survived' || m.status === 'NoCoverage');
    const counted = caught + missed.length;
    out.push('| ' + f + ' | ' + counted + ' | ' + caught + ' | ' + missed.length + ' | ' + (counted ? Math.round(100 * caught / counted) : 0) + '% |');
    /* Group what got through by the function it sits in: the nearest "function name" at or above it. */
    const fnAt = line => { for (let i = line - 1; i >= 0; i--) { const m = /function\s+([\w$]+)|([\w$]+)\s*[:=]\s*function/.exec(src[i]); if (m) return m[1] || m[2]; } return '(top level)'; };
    const by = {};
    missed.forEach(m => { const fn = fnAt(m.location.start.line); (by[fn] = by[fn] || []).push(m); });
    detail.push('', '## ' + f + ': what got through', '');
    Object.keys(by).sort((a, b) => by[b].length - by[a].length).forEach(fn => {
      detail.push('- **' + fn + '** (' + by[fn].length + '): ' + by[fn].slice(0, 6).map(m => 'line ' + m.location.start.line + ' ' + m.mutatorName + (m.replacement != null ? ' → `' + String(m.replacement).replace(/\s+/g, ' ').slice(0, 40) + '`' : '')).join('; ') + (by[fn].length > 6 ? '; …' : ''));
    });
  });
  if (files.length === all.length) fs.writeFileSync(path.join(ROOT, L.MAINT, 'drill.md'), out.concat(detail).join('\n') + '\n');
  console.log(out.slice(6).join('\n'));
  fs.rmSync(TMP, { recursive: true, force: true });
  return 0;
}
module.exports = { main };
