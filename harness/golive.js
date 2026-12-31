/* The go-live check, on the work branch: every check in its strict form, open findings, upkeep, loosened rules and
   size. Saves which version passed, so finish can refuse anything newer. Changes and accepts nothing. */
"use strict";
const fs = require('fs'), path = require('path');
const L = require('./lib.js'), C = require('./check.js'), U = require('./upkeep.js');
const PASSED = 'harness/out/golive.json';

/* Bug, risk and tidy findings still open in full reviews of existing code. */
function openReviews() {
  let files = []; try { files = fs.readdirSync(path.join(L.ROOT, L.MAINT)).filter(f => /^review-.*\.md$/.test(f)); } catch (e) { /* none yet */ }
  return files.flatMap(f => L.blocking(L.findings(L.read(path.join(L.MAINT, f)))).map(x => f + ': ' + x.title));
}
function rulesLoosened(c) {
  const before = L.git('show', 'origin/' + c.branches.production + ':harness.json');
  return before ? L.loosened(L.parseConfig(before), c) : [];
}
function onWork(c) {
  if (L.git('rev-parse', '--abbrev-ref', 'HEAD') !== c.branches.work) throw L.stop('run this on the ' + c.branches.work + ' branch');
}

async function main() {
  const c = L.config(), out = path.join(L.ROOT, PASSED);
  onWork(c);
  fs.rmSync(out, { force: true });
  if (L.git('status', '--porcelain')) throw L.stop('commit the changes first, so it is clear which version was checked');
  if (!L.fullHistory()) throw L.stop('could not fetch the history');
  L.must('could not update ' + c.branches.work + ' from GitHub', 'git', ['pull', '-q', '--ff-only', 'origin', c.branches.work]);
  L.must('could not fetch production', 'git', ['fetch', '-q', 'origin', '+refs/heads/' + c.branches.production + ':refs/remotes/origin/' + c.branches.production]);
  const results = await C.runChecks(c, { strict: true });
  C.print(results);
  const left = openReviews(), late = U.pastLimit(), loose = rulesLoosened(c), bad = results.filter(r => !r.ok && !r.confirm);
  console.log('\n' + (left.length ? 'FAIL   Findings still open in full reviews:\n  ' + left.join('\n  ') : 'pass   Review records'));
  console.log(late.length ? 'FAIL   Upkeep past its limit (do it now, or ask the owner):\n  ' + late.map(i => i.key + ': ' + i.text).join('\n  ') : 'pass   Upkeep');
  if (loose.length) console.log('ASK    Rules made easier to pass since production; only the owner may say yes:\n  ' + loose.join('\n  '));
  if (results.some(r => !r.ok && r.confirm)) console.log('ASK    Explain every difference above to the owner in plain words; he says whether it was meant.');
  const times = (L.git('log', 'origin/' + c.branches.production + '..HEAD', '--no-merges', '--format=%ct') || '').split('\n').filter(Boolean).map(Number);
  if (times.length) {
    const days = Math.floor((Date.now() / 1000 - Math.min(...times)) / 86400);
    console.log('Size   ' + times.length + ' commits over ' + days + ' days' + (days > 7 ? ' (more than a week: tell the owner; smaller go-lives are easier to undo)' : ''));
  }
  if (bad.length || left.length || late.length) { console.log('\nNot ready.'); return 1; }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ commit: L.git('rev-parse', 'HEAD') }) + '\n');
  console.log('\nThe checks are ready for a go-live. Next: the independent review (harness/guide/going-live.md).');
  return 0;
}
module.exports = { main, openReviews, rulesLoosened, onWork, PASSED };
