/* Runs the project's checks, as listed in harness.json:
     { "name": "Unit", "run": "node tests/unit.js" }
   and, where a check compares with "known good" (production):
     "strict"   the command to use at go-live and on pull requests, if it differs
     "confirm"  true: a difference is not a mistake but something the owner says yes or no to at go-live
     "accept"   the command that saves today's result as known good (run by finish)
   On GitHub (--github) the strict commands run on production and on pull requests; elsewhere a "confirm" check is only listed. */
"use strict";
const L = require('./lib.js'), S = require('./self-check.js');

async function runChecks(c, o) {
  const wanted = (o.only || []).map(n => n.toLowerCase()), results = [];
  const unknown = wanted.filter(n => n !== 'harness' && !c.checks.some(k => k.name.toLowerCase() === n));
  if (unknown.length) throw L.stop('no check called ' + unknown.join(', ') + '. There is: Harness, ' + c.checks.map(k => k.name).join(', '));
  if (!wanted.length || wanted.includes('harness')) {
    const bad = S.problems();
    results.push({ name: 'Harness', ok: !bad.length, output: bad.join('\n') });
  }
  const list = c.checks.filter(k => !wanted.length || wanted.includes(k.name.toLowerCase()));
  const end = list.length ? await L.serve(c) : () => {};
  try {
    for (const k of list) {
      const r = L.shell(o.strict && k.strict || k.run);
      results.push({ name: k.name, ok: r.ok, confirm: !!k.confirm, output: r.output });
    }
  } finally { end(); }
  return results;
}
const lastLine = t => (t.trim().split('\n').pop() || '').slice(0, 160);
function print(results, detail) {
  results.forEach(r => console.log((r.ok ? 'pass   ' : r.confirm ? 'DIFFER ' : 'FAIL   ') + r.name + (r.ok && r.output ? '   ' + lastLine(r.output) : '')));
  results.filter(r => !r.ok).forEach(r => console.log('\n--- ' + r.name + ' ---\n' + r.output.split('\n').slice(-(detail || 60)).join('\n')));
}

async function main(args) {
  const c = L.config(), github = args.includes('--github');
  const strict = args.includes('--strict') || (github && (process.env.GITHUB_EVENT_NAME === 'pull_request' || process.env.GITHUB_REF_NAME === c.branches.production));
  const results = await runChecks(c, { strict, only: args.filter(a => !a.startsWith('--')) });
  print(results);
  if (!c.checks.length) console.log('\nThis project has no checks of its own yet (harness.json, "checks").');
  return results.some(r => !r.ok && (strict || !r.confirm)) ? 1 : 0;
}
module.exports = { main, runChecks, print };
