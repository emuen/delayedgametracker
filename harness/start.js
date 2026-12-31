/* Session start: installs the tools, gets onto an up-to-date work branch and prints what's pending.
   Runs by itself in Claude Code (.claude/settings.json); by hand in a chat. A line starting with "!" comes first.
   Never fails the session: every problem is a line. */
"use strict";
const L = require('./lib.js'), U = require('./upkeep.js'), S = require('./self-check.js');
const say = t => console.log(t), minutes = t => Math.floor((Date.now() / 1000 - Number(t || 0)) / 60);

function tools(c) {
  if (L.run('openspec', ['--version']) === null && L.run('npm', ['i', '-g', '@fission-ai/openspec@latest']) === null) say('! OpenSpec could not be installed');
  if (c.install.session) { const r = L.shell(c.install.session); if (!r.ok) say('! The project\'s tools could not be installed: ' + r.output.split('\n').pop()); }
}
function branch(c) {
  const { production, work } = c.branches;
  if (L.git('status', '--porcelain')) return say('! Uncommitted changes: skipped fetching and switching branch');
  /* Session clones are often shallow and follow one branch only. */
  L.git('config', 'remote.origin.fetch', '+refs/heads/*:refs/remotes/origin/*');
  if (L.git('fetch', '-q', ...(L.git('rev-parse', '--is-shallow-repository') === 'true' ? ['--depth=200'] : []), 'origin') === null) return say('! Could not fetch from GitHub');
  if (L.git('rev-parse', '-q', '--verify', 'origin/' + work) === null) return say('! There is no "' + work + '" branch on GitHub yet: create it from ' + production);
  const ahead = L.git('rev-list', '--count', 'origin/' + work + '..' + work);
  if (Number(ahead) > 0) { L.git('checkout', '-q', work); say('! ' + ahead + ' commit(s) on ' + work + ' are not pushed yet: kept, nothing fetched on top'); }
  else if (L.git('checkout', '-q', '-B', work, 'origin/' + work) === null) return say('! Could not switch to ' + work);
  if (L.git('rev-parse', '-q', '--verify', 'origin/' + production) !== null && L.git('merge-base', '--is-ancestor', 'origin/' + production, 'HEAD') === null) {
    if (L.git('merge', '-q', '--no-edit', 'origin/' + production) !== null) say('Merged production\'s newer commits into ' + work + ' (push to save it).');
    else { L.git('merge', '--abort'); say('! ' + work + ' and production conflict: merge origin/' + production + ' by hand'); }
  }
  say('On branch ' + L.git('rev-parse', '--abbrev-ref', 'HEAD') + '.');
}
function github(c) {
  const { work, experiment } = c.branches;
  const [state, result, sha] = (L.run('gh', ['api', 'repos/' + c.repo + '/actions/workflows/checks.yml/runs?per_page=1&branch=' + work, '--jq', '.workflow_runs[0] | "\\(.status) \\(.conclusion) \\(.head_sha[0:7])"']) || '').split(' ');
  if (!state || state === 'null') say('GitHub checks: unknown');
  else if (state !== 'completed') say('GitHub checks: still running on ' + sha);
  else say(result === 'success' ? 'GitHub checks: green (' + sha + ')' : '! GitHub checks: RED on ' + sha + ': fix before anything else');
  const pulls = L.run('gh', ['api', 'repos/' + c.repo + '/pulls?state=open', '--jq', '.[] | "\\(.title): \\(.html_url)"']);
  if (pulls) { say('Open pull requests, waiting for the owner:'); pulls.split('\n').forEach(p => say('  ' + p)); }
  const age = minutes(L.git('log', '-1', '--format=%ct', 'origin/' + work));
  if (age < 30) say('! Last push to ' + work + ' was ' + age + ' min ago: another session may be active. Pull before pushing.');
  const lab = L.git('log', '-1', '--format=%ct', 'origin/' + experiment), days = Math.floor(minutes(lab) / 1440);
  if (lab && days >= 7) say('! The ' + experiment + ' experiment has not changed for ' + days + ' days: ask the owner to keep it (merge into ' + work + ') or delete it.');
}
function main() {
  const c = L.config();
  const steps = [() => tools(c), () => branch(c), () => github(c), () => {
    S.problems().forEach(p => say('! ' + p));
    const note = (L.read(L.NOTE).split(/^## What Changes/m)[1] || '').split(/^## /m)[0].split('\n').filter(l => l.startsWith('- '));
    say('On ' + c.branches.work + ', not live yet:' + (note.length ? '' : ' nothing'));
    note.slice(0, 15).forEach(l => say('  ' + l.slice(0, 200)));
    if (note.length > 15) say('  … and ' + (note.length - 15) + ' more in ' + L.NOTE);
    U.main([]);
  }];
  steps.forEach(s => { try { s(); } catch (e) { say('! ' + e.message); } });
  return 0;
}
module.exports = { main };
