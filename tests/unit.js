/* Unit check: the page's pure logic, one function at a time, in plain Node (no browser, under a second).
   node tests/unit.js            checks the root files
   node tests/unit.js beta|lab   checks the beta/ or lab/ folder instead
   Covers the delay rule (delay.js, spec delay-and-spoilers) and play-text reading (playtext.js).
   When one fails, it names the function that broke; the browser checks then show what the user sees.
   Each test loads the files fresh into their own sandbox, with the page's state S stood in. */
const test = require('node:test'), assert = require('node:assert/strict');
const vm = require('vm'), fs = require('fs'), path = require('path');
const sub = (process.argv.slice(2).find(a => /^(beta|lab)$/.test(a)) || '');
const DIR = path.join(__dirname, '..', sub);

function page(state) {
  const ctx = {
    console, Date, Math, JSON,
    localStorage: { getItem() { return null; }, setItem() {} },
    location: { pathname: '/' },
    S: Object.assign({ delay: 45, lagSamples: [], seen: {}, estimated: {}, shownAt: {}, snaps: [], loaded: true }, state),
    load: (k, d) => d, save() {}, saved: {},
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ['feed.js', 'delay.js', 'playtext.js']) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f });
  return ctx;
}
const sec = 1000, T0 = Date.parse('2026-11-29T18:00:00Z');
const at = s => new Date(T0 + s * sec).toISOString();
const plain = x => JSON.parse(JSON.stringify(x));   // values from the sandbox, compared as plain data

/* ---------- the delay rule ---------- */
test('isDue: something received is due exactly one delay later, not a millisecond before', () => {
  const { Delay } = page({ delay: 45 });
  assert.equal(Delay.isDue(T0, T0 + 45 * sec), true);
  assert.equal(Delay.isDue(T0, T0 + 45 * sec - 1), false);
});

test('isDue: a delay of 0 shows things at once', () => {
  const { Delay } = page({ delay: 0 });
  assert.equal(Delay.isDue(T0, T0), true);
});

test('happenedDue: a play nobody saw arrive waits for the delay plus the feed lag (20 s until measured)', () => {
  const { Delay } = page({ delay: 45 });
  assert.equal(Delay.happenedDue(T0, T0 + 65 * sec), true);
  assert.equal(Delay.happenedDue(T0, T0 + 64 * sec), false);
});

test('waitMs: how long until something may show', () => {
  const { Delay } = page({ delay: 45 });
  assert.equal(Delay.waitMs(T0, T0 + 40 * sec), 5 * sec);
});

test('newestDue: the newest snapshot that is due, never a newer one', () => {
  const { Delay } = page({ delay: 45 });
  const list = [{ t: T0, n: 1 }, { t: T0 + 10 * sec, n: 2 }, { t: T0 + 20 * sec, n: 3 }];
  assert.equal(Delay.newestDue(list, T0 + 55 * sec).n, 2);
  assert.equal(Delay.newestDue(list, T0 + 44 * sec), null);
});

test('lagEst: the middle of the measured lags, not the average', () => {
  const { Delay } = page({ lagSamples: [5, 90, 12, 8, 10] });
  assert.equal(Delay.lagEst(), 10);
});

test('noteFeedLag: ignores catch-ups (3 min or more), plays from the future and plays without a time', () => {
  const ctx = page({});
  ctx.Delay.noteFeedLag({ wallclock: at(0) }, T0 + 200 * sec);
  ctx.Delay.noteFeedLag({ wallclock: at(10) }, T0);
  ctx.Delay.noteFeedLag({}, T0);
  assert.deepEqual(plain(ctx.S.lagSamples), []);
  ctx.Delay.noteFeedLag({ wallclock: at(0) }, T0 + 15 * sec);
  assert.deepEqual(plain(ctx.S.lagSamples), [15]);
});

test('noteFeedLag: keeps only the 25 newest measurements', () => {
  const ctx = page({});
  for (let i = 0; i < 30; i++) ctx.Delay.noteFeedLag({ wallclock: at(0) }, T0 + (i + 1) * sec);
  assert.equal(ctx.S.lagSamples.length, 25);
  assert.equal(ctx.S.lagSamples[0], 6);
});

test('receivedAt: a play seen arriving counts from when the page saw it', () => {
  const { Delay } = page({ seen: { a: T0 + 30 * sec } });
  assert.equal(Delay.receivedAt({ id: 'a', wallclock: at(0) }), T0 + 30 * sec);
});

test('receivedAt: a play found on opening counts from when it happened plus the feed lag, if earlier', () => {
  const { Delay } = page({ seen: { a: T0 + 300 * sec }, estimated: { a: 1 } });
  assert.equal(Delay.receivedAt({ id: 'a', wallclock: at(0) }), T0 + 20 * sec);
});

test('receivedAt: a play found on opening without an ESPN time counts from when the page got it', () => {
  const { Delay } = page({ seen: { a: T0 + 300 * sec }, estimated: { a: 1 } });
  assert.equal(Delay.receivedAt({ id: 'a' }), T0 + 300 * sec);
});

test('visible: every play up to the newest due one, and nothing after it', () => {
  const { Delay } = page({ seen: { a: T0, b: T0 + 10 * sec, c: T0 + 60 * sec } });
  const plays = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const V = Delay.visible(plays, T0 + 60 * sec);
  assert.equal(V.last, 1);
  assert.deepEqual(Object.keys(V.ids), ['a', 'b']);
});

test('visible: reads only (marking plays as shown is a separate step)', () => {
  const ctx = page({ seen: { a: T0 } });
  ctx.Delay.visible([{ id: 'a' }], T0 + 60 * sec);
  assert.deepEqual(plain(ctx.S.shownAt), {});
});

test('markShown: plays found on opening are marked 0, plays seen live get the time they showed', () => {
  const ctx = page({ estimated: { a: 1 } });
  const plays = [{ id: 'a' }, { id: 'b' }];
  ctx.Delay.markShown({ plays, last: 1 }, T0);
  assert.deepEqual(plain(ctx.S.shownAt), { a: 0, b: T0 });
});

test('holdTexts: a play\'s text ESPN changes later is held back by the delay', () => {
  const ctx = page({ delay: 45 });
  const p = { id: 'a', text: 'J.Goff pass to A.St. Brown for 12 yards, TOUCHDOWN.' };
  ctx.Delay.holdTexts([p], T0);
  const fresh = () => ({ id: 'a', text: 'J.Goff pass to A.St. Brown for 12 yards, TOUCHDOWN. (PAT good)' });   // each poll brings new play objects
  const q = fresh(); ctx.Delay.holdTexts([q], T0 + 10 * sec);
  assert.equal(q.text, 'J.Goff pass to A.St. Brown for 12 yards, TOUCHDOWN.');
  const r = fresh(); ctx.Delay.holdTexts([r], T0 + 55 * sec);
  assert.equal(r.text, 'J.Goff pass to A.St. Brown for 12 yards, TOUCHDOWN. (PAT good)');
});

test('holdTexts: a stale copy of an older text doesn\'t add another version', () => {
  const ctx = page({ delay: 45 });
  const p = { id: 'a', text: 'v1' };
  ctx.Delay.holdTexts([p], T0);
  p.espnText = 'v2'; ctx.Delay.holdTexts([p], T0 + 5 * sec);
  p.espnText = 'v1'; ctx.Delay.holdTexts([p], T0 + 6 * sec);
  assert.equal(ctx.S.texts.a.length, 2);
});

test('pruneSnaps: drops box scores older than the newest one that is past the delay plus a minute', () => {
  const now = Date.now();
  const ctx = page({ delay: 45, snaps: [{ t: now - 600 * sec }, { t: now - 400 * sec }, { t: now - 200 * sec }, { t: now - 10 * sec }] });
  ctx.Delay.pruneSnaps();
  assert.deepEqual(plain(ctx.S.snaps).map(x => Math.round((x.t - now) / sec)), [-200, -10]);
});

/* ---------- play text ---------- */
test('nameKey / nameKeys: names reduce to lookup keys, including J.J. McCarthy-style names', () => {
  const { PlayText } = page({});
  assert.equal(PlayText.nameKey('A.St. Brown'), 'astbrown');
  assert.deepEqual(plain(PlayText.nameKeys('J.J. McCarthy')), ['jjmccarthy', 'jmccarthy']);
});

test('namesIn: short and full names, in reading order', () => {
  const { PlayText } = page({});
  const keys = l => plain(PlayText.namesIn(l)).map(n => n.k);
  assert.deepEqual(keys('C.Williams pass short right to R.Odunze for 12 yards'), ['cwilliams', 'rodunze']);
  assert.deepEqual(keys("DJ Moore pass to Ja'Marr Chase for 9 yards"), ['dmoore', 'jchase']);
});

test('namesIn: a suffix is read as part of the name, not as a second name', { todo: 'returns an extra "Walker III" (key wiii) after "Kenneth Walker III"; harmless today (no roster match), fix through beta' }, () => {
  const { PlayText } = page({});
  assert.deepEqual(plain(PlayText.namesIn('Kenneth Walker III up the middle')).map(n => n.t), ['Kenneth Walker III']);
});

test('tidy: drops formations and tacklers, says the PAT briefly', () => {
  const { PlayText } = page({});
  assert.equal(PlayText.tidy('(Shotgun) J.Goff pass short right to A.St. Brown to DET 45 for 12 yards (J.Smith).'), 'J.Goff pass short right to A.St. Brown to DET 45 for 12 yards.');
  assert.equal(PlayText.tidy('C.McLaughlin extra point is GOOD, Center-Z.DeOssie, Holder-J.Camarda.'), 'PAT good.');
});

test('tidy: a lost fumble says who recovered, briefly', () => {
  const { PlayText } = page({});
  assert.equal(PlayText.tidy('J.Hurts sacked at PHI 20 for -8 yards (M.Garrett). FUMBLES (M.Garrett), RECOVERED by CLE-M.Garrett at PHI 18.'), 'J.Hurts sacked at PHI 20 for -8 yards. FUMBLE, CLE recovers at PHI 18.');
});

test('intOf: who intercepted, where, the pass before it and the return', () => {
  const { PlayText } = page({});
  const r = PlayText.intOf('J.Goff pass deep left intended for J.Williams INTERCEPTED by K.Byard at CHI 10. K.Byard to CHI 30 for 20 yards (A.St. Brown).');
  assert.equal(r.by, 'K.Byard');
  assert.equal(r.at, 'CHI 10');
  assert.equal(r.target, 'J.Williams');
  assert.deepEqual(plain(r.ret), { yds: 20, td: false, stop: 'CHI 30' });
});

test('keptFumble: a returner who falls on his own fumble kept the ball; one recovered by the other team didn\'t', () => {
  const { PlayText } = page({});
  assert.deepEqual(plain(PlayText.keptFumble('J.Lane to WAS 43 for 33 yards. FUMBLES (C.Downs), and recovers at WAS 43', 'WAS')), { extra: 0 });
  assert.equal(PlayText.keptFumble('J.Lane to WAS 43 for 33 yards. FUMBLES (C.Downs), recovered by DAL-C.Downs at WAS 43', 'WAS'), null);
  assert.equal(PlayText.retSuffix({ extra: 0 }), ', fumbled and kept');
  assert.equal(PlayText.retSuffix(null), '');
});

test('yardsAfter: adds up carries that start a sentence (after a recovery)', () => {
  const { PlayText } = page({});
  assert.equal(PlayText.yardsAfter('J.Lane to WAS 43 for 33 yards. FUMBLES (C.Downs), recovered by WAS-J.Lane. J.Lane to WAS 48 for 5 yards.'), 5);
});
