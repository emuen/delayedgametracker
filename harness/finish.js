/* Last step of going live. Refuses unless the checks passed and an independent review looked at this exact version,
   every bug, risk and tidy finding has an outcome, and upkeep is within its limits. Then: craft findings go to the
   backlog, "known good" is saved, the change is archived, and the pull request is opened for the owner. */
"use strict";
const fs = require('fs'), path = require('path');
const L = require('./lib.js'), G = require('./golive.js'), U = require('./upkeep.js'), T = require('./thinking.js');
const BACKLOG = L.MAINT + '/backlog.md';

/* Moves open craft findings from a review into the backlog. Pure: [review, backlog] in, [review, backlog, number] out. */
function moveCraft(review, backlog, source) {
  let next = Math.max(0, ...[...backlog.matchAll(/^### M-(\d+)/gm)].map(m => +m[1])) + 1; const items = [];
  const done = review.split(/^(?=### )/m).map(p => {
    const f = L.findings(p)[0];
    if (!f || f.severity !== 'craft' || !/^open\b/i.test(f.outcome)) return p;
    const id = 'M-' + String(next++).padStart(3, '0');
    const body = p.split(/^(?=## (?!#))/m)[0].split('\n').slice(1).join('\n').replace(/^- (Severity|Outcome):.*\n?/gm, '').trim();
    items.push('### ' + id + ' ' + f.title.replace(/^\d+\. /, '') + '\n' + body + '\n- From: ' + source + '\n');
    return p.replace(/^- Outcome: *open.*$/mi, '- Outcome: backlog ' + id);
  }).join('');
  if (items.length && !/^## Done/m.test(backlog)) throw L.stop(BACKLOG + ' has no "## Done" heading');
  return [done, items.length ? backlog.replace(/^## Done/m, () => items.join('\n') + '\n## Done') : backlog, items.length];
}

/* Every reason not to go live yet, in words. */
function reasons(c, dir) {
  const out = [], review = L.read(dir + '/review.md');
  let passed = {}; try { passed = JSON.parse(L.read(G.PASSED)); } catch (e) { /* not run */ }
  const sinceChecks = L.changedSince(passed.commit, c);
  if (!sinceChecks) out.push('the go-live check has not passed in this session: node harness/run.js golive');
  else if (sinceChecks.length) out.push('changed since the go-live check passed, so run it again: ' + sinceChecks.join(', '));
  if (!review) out.push('no review record (' + dir + '/review.md): run the golive-reviewer agent');
  else {
    const commits = [...review.matchAll(/^Commit: *([0-9a-f]{7,40})/gm)].map(m => m[1]), since = L.changedSince(commits.at(-1), c);
    if (!since) out.push('the review does not say which version it looked at ("Commit: ...")');
    else if (since.length) out.push(commits.length > c.limits.followUpReviews
      ? 'still changing after ' + (commits.length - 1) + ' follow-up reviews: stop and ask the owner how to go on (' + since.join(', ') + ')'
      : 'changed after the review, so nobody independent has seen it: run the golive-reviewer agent as a follow-up (' + since.join(', ') + ')');
    L.blocking(L.findings(review)).forEach(f => out.push('finding still open: ' + f.title));
  }
  T.problems().forEach(t => out.push(t));
  G.openReviews().forEach(f => out.push('finding still open in a full review: ' + f));
  U.pastLimit().forEach(i => out.push('upkeep past its limit, do it or ask the owner: ' + i.text));
  return out;
}

async function main(args) {
  const c = L.config(), name = args[0] || '', dir = 'openspec/changes/' + name;
  G.onWork(c);
  if (!/^[\w-]+$/.test(name) || !fs.existsSync(path.join(L.ROOT, dir))) throw L.stop('no change called "' + name + '" in openspec/changes/');
  if (name === 'next-release') throw L.stop('give the change a name of its own first (harness/guide/going-live.md, step 1)');
  const no = reasons(c, dir);
  if (no.length) throw L.stop(no.length + ' thing(s) missing:\n  - ' + no.join('\n  - '));
  process.env.OPENSPEC_TELEMETRY = '0';
  const valid = L.shell('openspec validate ' + name + ' --strict'); if (!valid.ok) throw L.stop('the spec change is not valid:\n' + valid.output);
  const loose = G.rulesLoosened(c), end = await L.serve(c);
  try {
    for (const k of c.checks.filter(k => k.accept)) { const r = L.shell(k.accept); if (!r.ok) throw L.stop('could not save known good for ' + k.name + ':\n' + r.output); }
  } finally { end(); }
  const [review, backlog, moved] = moveCraft(L.read(dir + '/review.md'), L.read(BACKLOG), 'go-live ' + name);
  fs.writeFileSync(path.join(L.ROOT, dir, 'review.md'), review);
  if (moved) fs.writeFileSync(path.join(L.ROOT, BACKLOG), backlog);
  const archived = L.shell('openspec archive ' + name + ' -y'), home = 'openspec/changes/archive';
  const folder = fs.existsSync(path.join(L.ROOT, home)) && fs.readdirSync(path.join(L.ROOT, home)).filter(f => f.replace(/^\d{4}-\d\d-\d\d-/, '') === name).sort().pop();
  if (!archived.ok || !folder || fs.existsSync(path.join(L.ROOT, dir))) throw L.stop('the change could not be archived:\n' + archived.output);
  L.must('could not commit', 'git', ['add', '-A']);
  L.must('could not commit', 'git', ['commit', '-qm', 'Go live: ' + name]);
  L.must('could not push ' + c.branches.work, 'git', ['push', '-q', 'origin', c.branches.work]);
  const body = (loose.length ? '**Rules made easier to pass in this release. Merging says yes to it:**\n' + loose.map(l => '- ' + l).join('\n') + '\n\n' : '') + L.read(home + '/' + folder + '/proposal.md');
  const link = L.openPull(c, 'Go live: ' + name, c.branches.work, body);
  console.log(moved + ' craft finding(s) moved to the backlog.\nThe pull request is open. The owner merges it once its checks are green:\n' + link);
  return 0;
}
module.exports = { main, moveCraft, reasons };
