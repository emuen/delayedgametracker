/* Upkeep: what maintenance is outstanding, and what has to be answered before the next go-live.
   run.js upkeep            lists it (session start does this)
   run.js upkeep --gate     exits with 1 if something is past its limit with no "not now"
   run.js upkeep --remind   the reminder job on GitHub: opens, repeats or closes an issue
   Three kinds: "limit" (a number is past its limit: stops a go-live), "age" (a regular job is due) and "open"
   (items waiting on the list). Age and open are only reminders. The limits are in harness.json.
   "Not now" is the owner's word, written in openspec/maintenance/not-now.md; it holds for at most limits.notNowDays. */
"use strict";
const fs = require('fs'), path = require('path'), cp = require('child_process');
const L = require('./lib.js');
const DAY = 86400000;
/* The reminder's rhythm, in days: silent until nobody has pushed for `quiet` days, so it doesn't interrupt building;
   then every `limit` days while something is past its limit, else every `calm` days. Closing the issue = not now. */
const RHYTHM = { quiet: 2, limit: 4, calm: 14, closed: 14 };
const daysSince = (date, now) => { const t = Date.parse(date); return isNaN(t) ? Infinity : Math.floor((now - t) / DAY); };

/* The state of the project's upkeep, from its files. A new project counts from the day it got the harness. */
function facts(root, c) {
  const file = f => L.read(path.join(L.MAINT, f), root), drill = file('drill.md');
  const open = (file('backlog.md').split(/^## Open/m)[1] || '').split(/^## Done/m)[0].match(/^### M-.*$/gm) || [];
  let reviews = []; try { reviews = fs.readdirSync(path.join(root, L.MAINT)).filter(f => /^review-.*\.md$/.test(f)); } catch (e) { /* none yet */ }
  let lock = {}; try { lock = JSON.parse(L.read('harness/lock.json', root)); } catch (e) { /* the self-check says so */ }
  const dates = reviews.map(f => (/^Reviewed: ([\d-]+)/m.exec(file(f)) || [])[1]).filter(Boolean).sort();
  return {
    started: lock.started || '', harness: lock.version || '', harnessDate: lock.checked || '',
    drills: !!(c.drill && c.drill.files.length), drillDate: (/^Last run: ([\d-]+)/m.exec(drill) || [])[1] || '',
    scores: [...drill.matchAll(/^\| (\S+) \| \d+ \| \d+ \| \d+ \| (\d+)% \|/gm)].map(m => ({ file: m[1], score: +m[2] })),
    reviewDate: dates.pop() || '', open: open.filter(l => !/\(on [\w-]+\)\s*$/.test(l)).map(l => l.slice(4)),
    notNow: [...file('not-now.md').matchAll(/^- ([\d-]{10}) (\S+) until ([\d-]{10})/gm)].map(m => ({ said: m[1], key: m[2], until: m[3] }))
  };
}
/* What is outstanding: [{key, kind, text}], without what the owner has put off. */
function outstanding(f, limits, now) {
  const out = [], due = (key, date, days, text) => { if (daysSince(date || f.started, now) > days) out.push({ key, kind: 'age', text }); };
  if (f.drills) f.scores.filter(s => s.score < limits.drillScore).forEach(s => out.push({ key: 'drill:' + s.file, kind: 'limit', text: 'The tests for ' + s.file + ' catch ' + s.score + '% of planted bugs; the target is ' + limits.drillScore + '%.' }));
  if (f.open.length > limits.openItems) out.push({ key: 'backlog', kind: 'limit', text: f.open.length + ' maintenance items are waiting; the limit is ' + limits.openItems + '.' });
  else if (f.open.length) out.push({ key: 'backlog', kind: 'open', text: f.open.length + ' small maintenance item' + (f.open.length > 1 ? 's are' : ' is') + ' waiting. None is urgent.' });
  if (f.drills) due('drill-age', f.drillDate, limits.drillDays, 'The sabotage drill, which tests the tests, last ran: ' + (f.drillDate || 'never') + '.');
  due('review-age', f.reviewDate, limits.reviewDays, 'The last full code review was: ' + (f.reviewDate || 'never') + '.');
  due('harness-age', f.harnessDate, limits.harnessDays, 'The harness (' + f.harness + ') was last compared with foundation on ' + f.harnessDate + '; there may be a newer version.');
  const off = key => f.notNow.some(n => n.key === key && now < Math.min(Date.parse(n.until) + DAY, Date.parse(n.said) + (limits.notNowDays + 1) * DAY));
  return out.filter(o => !off(o.key));
}
const current = () => { const c = L.config(); return outstanding(facts(L.ROOT, c), c.limits, Date.now()); };
const pastLimit = () => current().filter(i => i.kind === 'limit');
/* What the reminder job does now: "open", "repeat", "close" or "nothing" (times in ms; issue = the latest one or null). */
function decide(items, lastPush, issue, now) {
  if (!items.length) return issue && issue.open ? 'close' : 'nothing';
  if (now - lastPush < RHYTHM.quiet * DAY) return 'nothing';
  if (issue && issue.open) return now - issue.reminded >= (items.some(i => i.kind === 'limit') ? RHYTHM.limit : RHYTHM.calm) * DAY ? 'repeat' : 'nothing';
  /* Closed by the owner: not now. Closed by this job, because all was done: a new matter starts afresh. */
  return !issue || !issue.byOwner || now - issue.closed >= RHYTHM.closed * DAY ? 'open' : 'nothing';
}
function message(items, owner, repo) {
  return ['@' + owner + ' Nobody has been building for a couple of days, so this may be a good time for maintenance on ' + repo + ':', '', ...items.map(i => '- ' + (i.kind === 'limit' ? '**Needed before the next go-live:** ' : '') + i.text), '',
    'To do it, tell Claude: "Do the outstanding maintenance on ' + repo + '."', '', 'Not now? Close this issue and it stays quiet for ' + RHYTHM.closed + ' days.'].join('\n');
}

/* ---------- GitHub (the reminder job only) ---------- */
function gh(args, input) { return cp.execFileSync('gh', ['api', ...args], { encoding: 'utf8', input }); }
function remind(items) {
  const repo = process.env.GITHUB_REPOSITORY, [owner, name] = repo.split('/'), now = Date.now();
  const last = +L.git('log', '-1', '--format=%ct') * 1000;
  const found = JSON.parse(gh(['repos/' + repo + '/issues?labels=upkeep&state=all&sort=created&direction=desc&per_page=10'])).find(i => !i.pull_request);
  let issue = null;
  if (found) {
    const own = JSON.parse(gh(['repos/' + repo + '/issues/' + found.number])), said = JSON.parse(gh(['repos/' + repo + '/issues/' + found.number + '/comments?per_page=100'])).filter(c => (c.user || {}).type === 'Bot');
    issue = { number: own.number, open: own.state === 'open', reminded: Math.max(Date.parse(own.created_at), ...said.map(c => Date.parse(c.created_at))), closed: Date.parse(own.closed_at || 0), byOwner: (own.closed_by || {}).type !== 'Bot' };
  }
  const step = decide(items, last, issue, now), body = message(items, owner, name), post = (url, data, method) => gh([url, '-X', method || 'POST', '--input', '-'], JSON.stringify(data));
  if (step === 'open') post('repos/' + repo + '/issues', { title: 'Maintenance is waiting', body, labels: ['upkeep'], assignees: [owner] });
  if (step === 'repeat') post('repos/' + repo + '/issues/' + issue.number + '/comments', { body });
  if (step === 'close') { post('repos/' + repo + '/issues/' + issue.number + '/comments', { body: 'All done, nothing is waiting.' }); post('repos/' + repo + '/issues/' + issue.number, { state: 'closed' }, 'PATCH'); }
  console.log('Outstanding: ' + (items.map(i => i.key).join(', ') || 'nothing') + ' · last push ' + ((now - last) / DAY).toFixed(1) + ' days ago · ' + step);
}

function main(args) {
  const items = current();
  if (args.includes('--remind')) { remind(items); return 0; }
  if (args.includes('--gate')) { const late = pastLimit(); late.forEach(i => console.log(i.key + ': ' + i.text)); return late.length ? 1 : 0; }
  console.log(items.length ? 'Outstanding upkeep:\n' + items.map(i => '  ' + (i.kind === 'limit' ? '! before the next go-live · ' : '') + i.key + ': ' + i.text).join('\n') : 'Outstanding upkeep: nothing');
  return 0;
}
module.exports = { main, facts, outstanding, pastLimit, decide, message, RHYTHM, DAY };
