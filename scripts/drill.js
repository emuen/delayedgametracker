/* Sabotage drill (mutation test): plants hundreds of small bugs in the spoiler rule and the play-text
   reader, one at a time ("at least" becomes "more than", a condition flips, a value goes missing), and runs
   the unit check against each. A planted bug the unit check doesn't notice is a gap in the tests.
   Writes the result to openspec/maintenance/drill.md (score per file, and every bug that got through,
   grouped by function) for the next session to turn into tests.

   node scripts/drill.js                  delay.js and playtext.js (about a minute)
   node scripts/drill.js delay.js         one file

   Monthly, or before a go-live that changes delay.js or playtext.js; session start reminds when it is due.
   Not on GitHub (too slow). The tool (Stryker) is installed into /home/claude/stryker on first use.
   Only the unit check runs in the drill: the browser checks (tests/delay.js) protect more than this shows. */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), TOOL = '/home/claude/stryker', TMP = '/tmp/db-drill';
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['delay.js', 'playtext.js'];

if (!fs.existsSync(path.join(TOOL, 'node_modules/.bin/stryker'))) {
  console.log('Installing Stryker into ' + TOOL + ' …');
  fs.mkdirSync(TOOL, { recursive: true });
  cp.execSync('npm init -y >/dev/null && npm i -s @stryker-mutator/core@9.6.1 typescript@6.0.2 >/dev/null 2>&1', { cwd: TOOL, stdio: 'inherit', shell: '/bin/sh' });
}
fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
const config = {
  testRunner: 'command', commandRunner: { command: 'node tests/unit.js' }, mutate: files,
  reporters: ['json'], jsonReporter: { fileName: path.join(TMP, 'result.json') },
  coverageAnalysis: 'off', concurrency: 4, timeoutMS: 10000, tempDirName: path.join(TMP, 'sandboxes'),
  ignorePatterns: ['.claude', 'design', 'openspec', 'firebase', 'tests/out', 'tests/visual', 'node_modules', '*.mp3']
};
fs.writeFileSync(path.join(TMP, 'stryker.json'), JSON.stringify(config));
const run = cp.spawnSync(path.join(TOOL, 'node_modules/.bin/stryker'), ['run', path.join(TMP, 'stryker.json')], { cwd: ROOT, encoding: 'utf8' });
if (!fs.existsSync(path.join(TMP, 'result.json'))) { console.error((run.stdout || '') + (run.stderr || '')); console.error('The drill did not run (see above).'); process.exit(1); }

const result = JSON.parse(fs.readFileSync(path.join(TMP, 'result.json'), 'utf8'));
const today = new Date().toISOString().slice(0, 10);
const out = ['# Sabotage drill', '', 'Last run: ' + today + ' · `node scripts/drill.js` · planted bugs the unit check caught, per file.', '',
  'A bug that got through is a gap in tests/unit.js: add a test that fails with it (normal case, boundary, missing data), or, if it changes nothing anyone could see, leave it. The browser checks cover some of these; the drill only runs the unit check.', '',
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
fs.writeFileSync(path.join(ROOT, 'openspec/maintenance/drill.md'), out.concat(detail).join('\n') + '\n');
console.log(out.slice(6).join('\n'));
console.log('\nWritten to openspec/maintenance/drill.md');
