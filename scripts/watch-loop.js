/* Game-day watcher (.github/workflows/watch.yml): one run that stays for the whole game window.
   GitHub starts scheduled runs hours late or skips them, so an hourly schedule gave two runs on a night that
   should have had eleven. Now any one start is enough: the run checks, sleeps, and checks again every hour while
   games are live or about to start, and asks for a successor before GitHub's time limit.
   Each round: ESPN's format (espn-shape.js), the live page while a game is on (watch-page.js), a check-in with Sentry.
   node scripts/watch-loop.js          the whole window
   node scripts/watch-loop.js --once   one round (also what a private repository gets, where minutes cost)
   Writes result=done|successor|failed to GITHUB_OUTPUT. No result at all means GitHub's machine was lost on the way
   (seen after 57 minutes, 28 Dec 2026); the workflow's second job then starts a replacement. Exits with 1 when a round fails. */
"use strict";
const cp = require('child_process'), fs = require('fs'), path = require('path');
const MIN = 60000, ROUND = 60 * MIN, SOON = 4 * 60 * MIN, STAY = 320 * MIN, AFTER_KICKOFF = 10 * MIN;
const BOARD = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard';

/* How long to wait before the next round, or null when no game is on or about to start. A long wait ends just after a kickoff. */
function nextWait(events, now) {
  const st = e => (((e || {}).status || {}).type || {}).state;
  if (events.some(e => st(e) === 'in')) return ROUND;
  const kick = events.filter(e => st(e) === 'pre').map(e => Date.parse(e.date)).filter(t => t > now - ROUND && t - now <= SOON).sort((a, b) => a - b)[0];
  return kick === undefined ? null : Math.min(SOON + AFTER_KICKOFF, Math.max(AFTER_KICKOFF, kick + AFTER_KICKOFF - now));
}
/* "wait", "successor" (more to watch, but this run's time is up) or "done". */
function after(events, now, started, once) {
  const wait = nextWait(events, now);
  if (wait === null || once) return { step: 'done', wait: 0 };
  return now + wait - started > STAY ? { step: 'successor', wait: 0 } : { step: 'wait', wait };
}

function run(args) { const r = cp.spawnSync('node', args, { cwd: path.join(__dirname, '..'), encoding: 'utf8', timeout: 5 * MIN }); process.stdout.write((r.stdout || '') + (r.stderr || '')); return { ok: r.status === 0, out: r.stdout || '' }; }
/* Sentry hears of every round. The monitor expects one a day and allows for GitHub starting late. */
async function checkIn(ok) {
  const m = /^var MON_DSN = "https:\/\/([^@"]+)@([^/"]+)\/(\d+)"/m.exec(fs.readFileSync(path.join(__dirname, '..', 'monitor.js'), 'utf8'));
  if (!m) { console.log('No Sentry DSN: check-in skipped.'); return; }
  const body = { status: ok ? 'ok' : 'error', monitor_config: { schedule: { type: 'interval', value: 1, unit: 'day' }, checkin_margin: 480, max_runtime: 15, failure_issue_threshold: 1, recovery_threshold: 1, timezone: 'UTC' } };
  const r = await fetch('https://' + m[2] + '/api/' + m[3] + '/cron/game-day-watcher/' + m[1] + '/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('Sentry check-in: HTTP ' + r.status);
}
const tell = result => fs.appendFileSync(process.env.GITHUB_OUTPUT || '/dev/null', 'result=' + result + '\n');
/* Wait with a sign of life every five minutes. */
async function sleep(ms) { for (const end = Date.now() + ms; Date.now() < end;) { await new Promise(r => setTimeout(r, Math.min(5 * MIN, end - Date.now()))); process.stdout.write('.'); } }
async function main() {
  const started = Date.now(), once = process.argv.includes('--once');
  for (let n = 1; ; n++) {
    console.log('\n=== round ' + n + ' · ' + new Date().toISOString());
    const shape = run(['scripts/espn-shape.js']), live = (/^live=(\d+)$/m.exec(shape.out) || [])[1];
    const page = live ? run(['scripts/watch-page.js', live]) : { ok: true };
    await checkIn(shape.ok && page.ok);
    if (!shape.ok || !page.ok) { console.log('FAILED: ' + (shape.ok ? 'the live page' : 'ESPN\'s format')); tell('failed'); process.exitCode = 1; return; }
    const next = after((await (await fetch(BOARD)).json()).events || [], Date.now(), started, once);
    console.log(next.step + (next.wait ? ' ' + Math.round(next.wait / MIN) + ' min' : ''));
    if (next.step !== 'wait') { tell(next.step); return; }
    await sleep(next.wait);
  }
}
if (require.main === module) main().catch(e => { console.log('FAILED: ' + e.message); tell('failed'); process.exitCode = 1; });
module.exports = { nextWait, after, ROUND, SOON, STAY, AFTER_KICKOFF, MIN };
