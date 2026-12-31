/* Watcher check: the game-day watcher's timing and how it recovers (scripts/watch-loop.js, watch.yml).
   node tests/watcher.js     (under 1 s, no browser) */
"use strict";
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), W = require('../scripts/watch-loop.js'), NOW = Date.parse('2027-01-20T12:00:00Z');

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
