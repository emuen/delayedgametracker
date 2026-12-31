/* Emergency undo: opens a pull request that takes the last release (go-live or hotfix) back out of production. The
   work branch keeps the work and records the undo without changing a file, so the next go-live brings it back, fixed.
   --dry does everything locally, pushes nothing. */
"use strict";
const L = require('./lib.js');
function main(args) {
  const c = L.config(), { production, work } = c.branches;
  if (L.git('status', '--porcelain')) throw L.stop('uncommitted changes. Commit them first');
  if (L.git('rev-parse', '--is-shallow-repository') === 'true') L.must('could not fetch the history', 'git', ['fetch', '-q', '--unshallow', 'origin']);
  L.must('could not reach GitHub', 'git', ['fetch', '-q', 'origin', ...[production, work].map(b => '+refs/heads/' + b + ':refs/remotes/origin/' + b)]);
  /* A release is a merge on production's own line. */
  const last = L.git('log', 'origin/' + production, '--first-parent', '--merges', '-1', '--format=%H');
  if (!last) throw L.stop('no release found on ' + production);
  const what = L.git('log', '-1', '--format=%s (%cd)', '--date=format:%d %b %H:%M', last);
  L.must('could not switch to ' + work, 'git', ['checkout', '-q', work]);
  L.must(work + ' has commits that differ from GitHub: push or pull first', 'git', ['merge', '-q', '--ff-only', 'origin/' + work]);
  if (L.git('rev-list', '--count', 'origin/' + work + '..HEAD') !== '0') throw L.stop('push ' + work + ' first');
  console.log('Taking back out of production: ' + what);
  L.must('could not prepare the undo', 'git', ['checkout', '-q', '-B', 'undo', 'origin/' + production]);
  if (L.git('revert', '--no-edit', '-m', '1', last) === null) { L.git('revert', '--abort'); L.git('checkout', '-q', work); throw L.stop('the undo does not apply cleanly; fix it as a hotfix instead'); }
  L.git('checkout', '-q', work);
  L.must('could not record the undo on ' + work, 'git', ['merge', '-q', '-s', 'ours', '--no-edit', '-m', 'Keep the release that was taken out of production: ' + what, 'undo']);
  if (args.includes('--dry')) { console.log('Dry run: prepared locally, nothing pushed.'); return 0; }
  L.must('could not push', 'git', ['push', '-q', '-f', 'origin', 'undo']);
  L.must('could not push', 'git', ['push', '-q', 'origin', work]);
  const link = L.openPull(c, 'Undo last release', 'undo', 'Production goes back to how it was before **' + what + '**. The work is kept on ' + work + ' and comes back with the next go-live, once it is fixed.');
  console.log('The pull request is open. The owner merges it once its checks are green, and then deletes the undo branch:\n' + link);
  return 0;
}
module.exports = { main };
