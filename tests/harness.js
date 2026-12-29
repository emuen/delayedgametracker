/* Harness check: the way of working itself (reminders, the upkeep gate, the game-day watcher, the guide's size).
   node tests/harness.js     (under 1 s, no browser) */
"use strict";
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), U = require('../scripts/upkeep.js'), W = require('../scripts/watch-loop.js');
const { DAY } = U, NOW = Date.parse('2027-01-20T12:00:00Z'), ago = d => NOW - d * DAY;
const fine = { drillDate: '2027-01-10', scores: [{ file: 'a.js', score: 80 }], reviewDate: '2026-12-20', open: [], notNow: [] };
const due = more => U.outstanding(Object.assign({}, fine, more), NOW).map(i => i.kind + ' ' + i.key);

test('upkeep: nothing outstanding when all is within its limits', () => assert.deepEqual(due({}), []));
test('upkeep: a drill score under the target stops a go-live; exactly at it does not', () => {
  assert.deepEqual(due({ scores: [{ file: 'a.js', score: 79 }, { file: 'b.js', score: 80 }] }), ['limit drill:a.js']);
});
test('upkeep: waiting items remind; more than ten stop a go-live', () => {
  assert.deepEqual(due({ open: Array(1).fill('x') }), ['open backlog']);
  assert.deepEqual(due({ open: Array(10).fill('x') }), ['open backlog']);
  assert.deepEqual(due({ open: Array(11).fill('x') }), ['limit backlog']);
});
test('upkeep: the regular jobs come due by age, also when never done', () => {
  assert.deepEqual(due({ drillDate: '2026-12-21' }), []); assert.deepEqual(due({ drillDate: '2026-12-20' }), ['age drill-age']);
  assert.deepEqual(due({ drillDate: '', reviewDate: '' }), ['age drill-age', 'age review-age']);
});
test('upkeep: "not now" holds through its date, for that matter only, and at most 31 days', () => {
  const put = (said, until, key) => due({ scores: [{ file: 'a.js', score: 10 }], open: ['x'], notNow: [{ said, until, key: key || 'drill:a.js' }] });
  assert.deepEqual(put('2027-01-15', '2027-01-20'), ['open backlog']);
  assert.deepEqual(put('2027-01-15', '2027-01-19'), ['limit drill:a.js', 'open backlog']);
  assert.deepEqual(put('2026-12-01', '2028-01-01'), ['limit drill:a.js', 'open backlog'], 'too long ago, whatever date was written');
  assert.deepEqual(put('2027-01-15', '2027-02-01', 'backlog'), ['limit drill:a.js']);
});
test('upkeep: reads the project\'s own files', () => {
  const f = U.facts(ROOT);
  assert.match(f.drillDate, /^\d{4}-\d\d-\d\d$/); assert.match(f.reviewDate, /^\d{4}-\d\d-\d\d$/);
  assert.ok(f.scores.length >= 2 && f.scores.every(s => s.score > 0));
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'upkeep-')); fs.mkdirSync(path.join(t, 'openspec/maintenance'), { recursive: true });
  fs.writeFileSync(path.join(t, 'openspec/maintenance/backlog.md'), '## Open\n\n### M-001 One\n\n### M-002 Two (on beta)\n\n## Done\n\n### M-000 Old\n');
  fs.writeFileSync(path.join(t, 'openspec/maintenance/not-now.md'), '`- <date said> <key> until <date>`\n\n- 2027-01-15 backlog until 2027-02-01: busy with the playoffs\n');
  assert.deepEqual(U.facts(t).open, ['M-001 One']); assert.deepEqual(U.facts(t).notNow, [{ said: '2027-01-15', key: 'backlog', until: '2027-02-01' }]);
  assert.deepEqual(U.facts(path.join(t, 'none')).open, [], 'a new project without any of the files');
});

const LIMIT = [{ kind: 'limit' }], CALM = [{ kind: 'open' }];
const open = d => ({ open: true, reminded: ago(d) }), closed = (d, byOwner) => ({ open: false, closed: ago(d), byOwner });
test('reminder: silent while someone is building, then speaks up', () => {
  assert.equal(U.decide(LIMIT, ago(1.9), null, NOW), 'nothing'); assert.equal(U.decide(LIMIT, ago(1), open(30), NOW), 'nothing');
  assert.equal(U.decide(CALM, ago(2), null, NOW), 'open');
});
test('reminder: repeats every 4 days past a limit, every 14 otherwise', () => {
  assert.equal(U.decide(LIMIT, ago(9), open(3.9), NOW), 'nothing'); assert.equal(U.decide(LIMIT, ago(9), open(4), NOW), 'repeat');
  assert.equal(U.decide(CALM, ago(30), open(13), NOW), 'nothing'); assert.equal(U.decide(CALM, ago(30), open(14), NOW), 'repeat');
});
test('reminder: closed by the owner means quiet for 14 days; closed when done, a new matter comes at once', () => {
  assert.equal(U.decide(LIMIT, ago(30), closed(13, true), NOW), 'nothing'); assert.equal(U.decide(LIMIT, ago(30), closed(14, true), NOW), 'open');
  assert.equal(U.decide(LIMIT, ago(30), closed(1, false), NOW), 'open');
});
test('reminder: closes itself when nothing is left, even while building', () => {
  assert.equal(U.decide([], ago(0), open(1), NOW), 'close'); assert.equal(U.decide([], ago(9), closed(1, true), NOW), 'nothing'); assert.equal(U.decide([], ago(9), null, NOW), 'nothing');
});

const M = W.MIN, game = (state, min) => ({ status: { type: { state } }, date: new Date(NOW + min * M).toISOString() });
test('watcher: hourly while a game is on; until just after kickoff when one is near; else done', () => {
  assert.equal(W.nextWait([game('in', -60), game('pre', 30)], NOW), 60 * M);
  assert.equal(W.nextWait([game('pre', 90), game('pre', 200)], NOW), 100 * M);
  assert.equal(W.nextWait([game('pre', 240)], NOW), 250 * M); assert.equal(W.nextWait([game('pre', 241)], NOW), null);
  assert.equal(W.nextWait([game('pre', -5)], NOW), 10 * M, 'kickoff is late');
  assert.equal(W.nextWait([game('pre', -300)], NOW), null, 'postponed'); assert.equal(W.nextWait([game('post', -300)], NOW), null); assert.equal(W.nextWait([], NOW), null);
});
test('watcher: hands over before its time is up, and does one round when asked', () => {
  const on = [game('in', -60)], step = (min, once) => W.after(on, NOW, NOW - min * M, once).step;
  assert.equal(step(260), 'wait'); assert.equal(step(261), 'successor'); assert.equal(step(0, true), 'done'); assert.equal(W.after([], NOW, NOW, false).step, 'done');
});

test('watcher: a lost machine is replaced, a run stopped by hand is not', () => {
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/watch.yml'), 'utf8'), l = fs.readFileSync(path.join(ROOT, 'scripts/watch-loop.js'), 'utf8');
  assert.match(y, /result == '' && /); assert.match(y, /needs\.watch\.result != 'cancelled'/);
  assert.equal((l.match(/tell\('failed'\)/g) || []).length, 2, 'every way to fail says so');
});

test('watcher: one hiccup is tried again; three in a row is a failure', async () => {
  let n = 0; const fails = times => () => { if (n++ < times) throw new Error('503'); return 'ok'; };
  assert.equal(await W.patient(fails(2), 0), 'ok'); assert.equal(n, 3);
  n = 0; assert.equal(await W.patient(fails(3), 0), null); assert.equal(n, 3);
});

test('the guide stays short enough to read in every session, and every part it points to exists', () => {
  const g = fs.readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8'), words = g.split(/\s+/).length;
  assert.ok(words <= 1200, words + ' words: move detail to guide/ instead of raising this');
  const parts = [...new Set(g.match(/guide\/[\w-]+\.md/g) || [])];
  assert.deepEqual(parts.sort(), fs.readdirSync(path.join(ROOT, 'guide')).map(f => 'guide/' + f).sort());
});
test('the go-live scripts ask the upkeep gate', () => ['golive.sh', 'finish.sh'].forEach(f => assert.match(fs.readFileSync(path.join(ROOT, 'scripts', f), 'utf8'), /upkeep\.js --gate/, f)));
