/* Shared by every harness script: the project's settings, and running commands. */
"use strict";
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const ROOT = process.env.HARNESS_ROOT || path.join(__dirname, '..');
const NOTE = 'openspec/changes/next-release/proposal.md', MAINT = 'openspec/maintenance';
const DEFAULTS = {
  branches: { production: 'main', work: 'beta', experiment: 'lab' },
  links: {}, install: {}, checks: [], drill: null, serve: null, publish: null, reviewIgnores: [],
  limits: { guideWords: 1200, reviewerWords: 700, drillScore: 80, drillDays: 30, reviewDays: 90, harnessDays: 60, openItems: 10, notNowDays: 31, followUpReviews: 2 }
};

/* An error the owner's agent can act on: printed as "Stopped: ..." without a stack trace. */
function stop(message) { const e = new Error(message); e.stop = true; return e; }
function read(file, root) { try { return fs.readFileSync(path.join(root || ROOT, file), 'utf8'); } catch (e) { return ''; } }

function parseConfig(text) {
  let own; try { own = JSON.parse(text); } catch (e) { throw stop('harness.json is missing or not valid JSON (' + e.message + ')'); }
  const c = Object.assign({}, DEFAULTS, own);
  ['branches', 'limits'].forEach(k => { c[k] = Object.assign({}, DEFAULTS[k], own[k]); });
  return c;
}
const config = root => parseConfig(read('harness.json', root));

/* What is wrong with the settings, in words. */
function configProblems(c) {
  const out = [], unknown = Object.keys(c.limits).filter(k => !(k in DEFAULTS.limits));
  if (!c.name) out.push('harness.json has no "name"');
  if (!/^[\w.-]+\/[\w.-]+$/.test(c.repo || '')) out.push('harness.json: "repo" should be owner/name');
  if (unknown.length) out.push('harness.json: unknown limit ' + unknown.join(', '));
  Object.entries(c.limits).forEach(([k, v]) => { if (typeof v !== 'number') out.push('harness.json: limit ' + k + ' is not a number'); });
  const names = c.checks.map(k => k.name);
  c.checks.forEach(k => { if (!k.name || !k.run) out.push('harness.json: every check needs a "name" and a "run" command'); });
  if (new Set(names).size !== names.length) out.push('harness.json: two checks have the same name');
  return out;
}

/* Which rules became easier to pass from one version of the settings to another. Only the owner may loosen a rule,
   so the go-live pull request says so in plain sight. */
function loosened(before, after) {
  const out = [], LOWER_IS_LOOSER = ['drillScore'];
  Object.keys(after.limits).forEach(k => {
    const a = before.limits[k], b = after.limits[k];
    if (LOWER_IS_LOOSER.includes(k) ? b < a : b > a) out.push('limit ' + k + ': ' + a + ' → ' + b);
  });
  before.checks.forEach(o => {
    const n = after.checks.find(k => k.name === o.name);
    if (!n) out.push('the check "' + o.name + '" was removed');
    else if (!o.confirm && n.confirm) out.push('the check "' + o.name + '" no longer stops a go-live by itself');
    else if ((n.strict || n.run) !== (o.strict || o.run)) out.push('the check "' + o.name + '" runs a different command');
  });
  if (before.drill && !after.drill) out.push('the sabotage drill was removed');
  else if (before.drill) before.drill.files.filter(f => !after.drill.files.includes(f)).forEach(f => out.push('the sabotage drill no longer covers ' + f));
  before.reviewIgnores.length < after.reviewIgnores.length && out.push('more files are left out of the review: ' + after.reviewIgnores.filter(f => !before.reviewIgnores.includes(f)).join(', '));
  return out;
}

/* Runs a program with its arguments as a list; returns its output, or null if it failed. */
function run(cmd, args, o) {
  const r = cp.spawnSync(cmd, args || [], Object.assign({ cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 }, o));
  return r.status === 0 ? (r.stdout || '').trim() : null;
}
const git = (...args) => run('git', args);
function must(message, cmd, args) { const out = run(cmd, args); if (out === null) throw stop(message); return out; }
/* Session clones often hold only the newest commit. Without the whole history git can't tell that one branch already holds
   another, and sees a conflict that isn't there. (A fetch with a depth doesn't help: it skips branches that are up to date.) */
function fullHistory() { return git('rev-parse', '--is-shallow-repository') !== 'true' || git('fetch', '-q', '--unshallow', 'origin') !== null; }
/* A command line from harness.json, run in a shell. */
function shell(line, env) {
  const r = cp.spawnSync(line, { cwd: ROOT, shell: true, encoding: 'utf8', maxBuffer: 1e8, env: Object.assign({}, process.env, env) });
  return { ok: r.status === 0, output: ((r.stdout || '') + (r.stderr || '')).trim() };
}

/* Starts the project's local server for the checks if it has one and nothing answers yet; returns a function that stops it. */
async function serve(c) {
  if (!c.serve) return () => {};
  const port = process.env.CHECK_PORT || String(c.serve.port), url = 'http://localhost:' + port + (c.serve.ready || '/');
  const up = () => fetch(url).then(r => r.ok, () => false);
  process.env.CHECK_PORT = port;
  if (await up()) return () => {};
  const child = cp.spawn(c.serve.run, { cwd: ROOT, shell: true, detached: true, stdio: 'ignore', env: process.env });
  const end = () => { try { process.kill(-child.pid); } catch (e) { /* already gone */ } };
  for (let i = 0; i < 100; i++) { if (await up()) return end; await new Promise(r => setTimeout(r, 200)); }
  end(); throw stop('the local server did not answer on ' + url);
}

/* The parts of a review record: [{title, severity, outcome, text}]. */
function findings(text) {
  return text.split(/^(?=### )/m).filter(p => p.startsWith('### ')).map(p => ({
    title: p.split('\n')[0].slice(4).trim(), text: p,
    severity: ((/^- Severity: *(\w+)/m.exec(p) || [])[1] || '').toLowerCase(),
    outcome: ((/^- Outcome: *(.*)$/m.exec(p) || [])[1] || '').trim()
  }));
}
/* Findings that stop a go-live: open or without an outcome, and not a craft finding. */
const blocking = list => list.filter(f => (!f.outcome || /^open\b/i.test(f.outcome)) && f.severity !== 'craft');

/* Files that differ from a commit, leaving out the paperwork (specs and records) and what the project excuses. */
function changedSince(sha, c) {
  if (!sha || git('merge-base', '--is-ancestor', sha, 'HEAD') === null) return null;
  const files = [git('diff', '--name-only', sha), git('ls-files', '-o', '--exclude-standard')].join('\n').split('\n').filter(Boolean);
  return files.filter(f => !['openspec/', ...c.reviewIgnores].some(p => f === p || (p.endsWith('/') && f.startsWith(p))));
}

const hash = text => crypto.createHash('sha256').update(text).digest('hex');
const pullLink = (c, n) => 'https://github.com/' + c.repo + '/pull/' + n;
/* gh pr doesn't work in Claude sessions (no GraphQL): always the REST address. */
function openPull(c, title, head, body) {
  const n = run('gh', ['api', 'repos/' + c.repo + '/pulls', '--input', '-', '--jq', '.number'], { input: JSON.stringify({ title, head, base: c.branches.production, body }) });
  if (!n) throw stop('the branch is pushed, but the pull request could not be opened. Open it with gh api repos/' + c.repo + '/pulls');
  return pullLink(c, n);
}

module.exports = { ROOT, NOTE, MAINT, DEFAULTS, stop, read, parseConfig, config, configProblems, loosened, run, git, must, fullHistory, shell, serve, findings, blocking, changedSince, hash, openPull };
