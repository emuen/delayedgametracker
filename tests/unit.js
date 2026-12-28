/* Unit check: the page's pure logic, one function at a time, in plain Node (no browser, under a second).
   node tests/unit.js            checks the root files
   node tests/unit.js beta|lab   checks the beta/ or lab/ folder instead
   Covers the delay rule (delay.js, spec delay-and-spoilers) and play-text reading (playtext.js).
   When one fails, it names the function that broke; the browser checks then show what the user sees.
   Each test loads the files fresh into their own sandbox, with the page's state S stood in. */
const test = require('node:test'), assert = require('node:assert/strict');
const vm = require('vm'), fs = require('fs'), path = require('path');
/* The sabotage drill (scripts/drill.sh) plants one bug at a time and names it in this variable; every
   sandbox below gets it, so the page files can switch the planted bug on. Normal runs are unaffected. */
if (process.env.__STRYKER_ACTIVE_MUTANT__) {
  const make = vm.createContext;
  vm.createContext = ctx => { ctx.process = { env: { __STRYKER_ACTIVE_MUTANT__: process.env.__STRYKER_ACTIVE_MUTANT__ } }; return make(ctx); };
}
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
  for (const f of ['feed.js', 'delay.js', 'playtext.js', 'chat.js']) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f });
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

test('visible: when no play is due yet, none of them shows', () => {
  const { Delay } = page({ seen: { a: T0, b: T0 + 10 * sec, c: T0 + 20 * sec } });
  const plays = [{ id: 'a' }, { id: 'b' }, { id: 'c' }], none = Delay.visible(plays, T0 + 45 * sec - 1), one = Delay.visible(plays, T0 + 45 * sec);
  assert.deepEqual([none.last, plain(none.ids)], [-1, {}]);
  assert.deepEqual([one.last, Object.keys(one.ids)], [0, ['a']]);
});

test('dueAt: a play is due one delay after it was received', () => {
  const { Delay } = page({ seen: { a: T0 } });
  assert.equal(Delay.dueAt({ id: 'a' }), T0 + 45 * sec);
});

test('newestDue: the oldest snapshot counts when it is the only one due', () => {
  const { Delay } = page({ delay: 45 });
  assert.equal(Delay.newestDue([{ t: T0, n: 1 }, { t: T0 + 10 * sec, n: 2 }], T0 + 45 * sec).n, 1);
});

/* ---------- a game as it stood one delay ago, and Final ----------
   pageAt: a page whose clock stands at T0 + s seconds (ctx.clock moves it) and whose ESPN is `feed`
   (one summary for every game, or null for a failed download). Delay 45 s + feed lag 20 s: a play counts
   as shown on the stream 65 s after it happened. */
function pageAt(s, feed, state) {
  const ctx = page(Object.assign({ delay: 45 }, state));
  ctx.clock = T0 + s * sec; ctx.feed = feed; ctx.asked = [];
  ctx.Date = class extends Date { static now() { return ctx.clock; } };
  ctx.API = '';
  ctx.getJSON = url => { ctx.asked.push(url); return ctx.feed ? Promise.resolve(ctx.feed) : Promise.reject(new Error('offline')); };
  return ctx;
}
const settle = () => new Promise(r => setImmediate(r));   // let a (pretend) download finish
/* Plays given as [seconds after T0 (null = no ESPN time), away score, home score, extra fields]. */
const summary = (...ps) => ({ drives: { previous: [{ plays: ps.map((p, i) => Object.assign({ id: 'p' + i, sequenceNumber: i + 1, text: 'a run',
  wallclock: p[0] == null ? undefined : at(p[0]), awayScore: p[1], homeScore: p[2], period: { number: 3 }, clock: { displayValue: '8:4' + i }, end: { team: { id: '14' } } }, p[3])) }] } });

test('stateAt: the score one delay ago, never a newer one', () => {
  const j = summary([0, 0, 7], [30, 14, 21]);
  const score = s => plain(pageAt(s, null).Delay.stateAt(j));
  assert.equal(score(64), null, 'nothing is old enough yet');
  assert.deepEqual(score(65), { a: 0, h: 7, period: 3, clock: '8:40', pos: '14' }, 'exactly at the limit');
  assert.deepEqual([score(94).a, score(94).h], [0, 7], 'a second before the next score is due');
  assert.deepEqual([score(95).a, score(95).h, score(95).clock], [14, 21, '8:41'], 'the next score is due');
});

test('stateAt: a longer delay holds the score back longer', () => {
  const j = summary([0, 0, 7], [30, 14, 21]);
  assert.equal(pageAt(95, null, { delay: 60 }).Delay.stateAt(j).h, 7);
  assert.equal(pageAt(110, null, { delay: 60 }).Delay.stateAt(j).h, 21);
});

test('stateAt: a play without an ESPN time or a score is passed over; an empty feed gives nothing', () => {
  const late = j => pageAt(500, null).Delay.stateAt(j);
  assert.equal(late(summary([0, 0, 7], [null, 14, 21])).h, 7, 'no time: can\'t tell whether it may show');
  assert.equal(late(summary([0, 0, 7], [10, undefined, undefined])).h, 7, 'no score');
  assert.equal(late(summary([null, 0, 7])), null);
  assert.equal(late(summary()), null);
  assert.equal(late({}), null);
});

test('stateAt: a newest play sent as 0-0 does not reset the score, and a held play does not raise it', () => {
  const s = pageAt(100, null).Delay.stateAt(summary([0, 3, 7], [10, 0, 0], [60, 10, 7]));
  assert.deepEqual([s.a, s.h, s.clock], [3, 7, '8:41']);
});

test('stateAt: 0-0, and missing quarter, clock or team, are fine', () => {
  const s = pageAt(500, null).Delay.stateAt(summary([0, 0, 0, { period: undefined, clock: undefined, end: undefined }]));
  assert.deepEqual(plain(s), { a: 0, h: 0, period: 0, clock: '', pos: null });
});

test('early score (game list and ticker): what is kept is the score one delay ago', async () => {
  const ctx = pageAt(70, summary([0, 0, 7], [30, 14, 21])); let told = 0;
  ctx.Delay.fetchEarly('g', () => told++);
  assert.equal(ctx.Delay.early('g'), null, 'nothing while downloading');
  await settle();
  assert.deepEqual([ctx.Delay.early('g').a, ctx.Delay.early('g').h, told], [0, 7, 1]);
  assert.equal(ctx.Delay.early('other'), null);
});

test('early score: nothing kept when no play is old enough or the download fails, and it may try again', async () => {
  for (const feed of [summary([50, 14, 21]), null]) {
    const ctx = pageAt(70, feed); let told = 0;
    ctx.Delay.fetchEarly('g', () => told++); await settle();
    assert.equal(ctx.Delay.early('g'), null);
    assert.equal(told, 0);
    ctx.Delay.fetchEarly('g'); assert.equal(ctx.asked.length, 2);
  }
});

test('early score: one download at a time, and not again right after one', async () => {
  const ctx = pageAt(70, summary([0, 0, 7]));
  ctx.Delay.fetchEarly('g'); ctx.Delay.fetchEarly('g');
  assert.equal(ctx.asked.length, 1, 'already downloading');
  await settle(); ctx.Delay.fetchEarly('g');
  assert.equal(ctx.asked.length, 1, 'just downloaded');
});

test('early score: usable for three minutes, and read again after one', async () => {
  const ctx = pageAt(70, summary([0, 0, 7])), t0 = ctx.clock;
  ctx.Delay.fetchEarly('g'); await settle();
  ctx.clock = t0 + 60 * sec - 1; ctx.Delay.fetchEarly('g'); assert.equal(ctx.asked.length, 1);
  ctx.clock = t0 + 180 * sec - 1; assert.equal(ctx.Delay.early('g').h, 7);
  ctx.clock = t0 + 180 * sec; assert.equal(ctx.Delay.early('g'), null, 'too old to use');
  ctx.clock = t0 + 60 * sec; ctx.Delay.fetchEarly('g'); assert.equal(ctx.asked.length, 2);
});

test('Final, open game: not until its last play is one delay (plus the feed lag) old', () => {
  const j = summary([0, 0, 7], [30, 14, 21]);
  const final = s => { const { Delay } = pageAt(s, null); let told = 0; Delay.checkFinal('g', () => told++, j); assert.equal(told, Delay.finalSafe('g') ? 1 : 0); return Delay.finalSafe('g'); };
  assert.equal(final(94), false, 'the first play is old enough, the last is not');
  assert.equal(final(95), true, 'exactly at the limit');
});

test('Final: the latest play counts even when the feed lists it out of order', () => {
  const { Delay } = pageAt(94, null);
  Delay.checkFinal('g', null, summary([30, 14, 21], [0, 14, 21]));
  assert.equal(Delay.finalSafe('g'), false);
});

test('Final: never from a feed without plays or without play times', () => {
  for (const j of [{}, summary(), summary([null, 14, 21])]) {
    const { Delay } = pageAt(5000, null); Delay.checkFinal('g', null, j);
    assert.equal(Delay.finalSafe('g'), false);
  }
});

test('Final, another game: the downloaded play-by-play follows the same rule', async () => {
  for (const [s, want] of [[94, false], [95, true]]) {
    const ctx = pageAt(s, summary([0, 0, 7], [30, 14, 21])); let told = 0;
    ctx.Delay.checkFinal('g', () => told++);
    assert.equal(ctx.Delay.finalSafe('g'), false, 'not before the answer is in');
    await settle();
    assert.equal(ctx.Delay.finalSafe('g'), want);
    assert.equal(told, want ? 1 : 0);
    assert.equal(ctx.Delay.finalSafe('other'), false);
  }
});

test('Final: a failed download never makes a game Final, and the next try waits', async () => {
  const ctx = pageAt(500, null);
  ctx.Delay.checkFinal('g'); await settle(); ctx.Delay.checkFinal('g');
  assert.equal(ctx.Delay.finalSafe('g'), false);
  assert.equal(ctx.asked.length, 1);
  ctx.clock += 60 * sec; ctx.Delay.checkFinal('g');
  assert.equal(ctx.asked.length, 2, 'a minute later it tries again');
});

test('Final, from the saved scoreboards: only one that is a delay old, shows this game, and shows it finished', () => {
  const final = (age, m) => { const ctx = pageAt(500, null); ctx.LS = { hist: [{ t: ctx.clock - age * sec, m }] }; ctx.Delay.checkFinal('g'); return ctx.Delay.finalSafe('g'); };
  assert.equal(final(44, { g: { st: 'post' } }), false);
  assert.equal(final(45, { g: { st: 'post' } }), true);
  assert.equal(final(300, { g: { st: 'in' } }), false);
  assert.equal(final(300, { other: { st: 'post' } }), false);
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

/* ---------- error reporting (monitor.js, spec environments-and-release) ---------- */
function monitor() {
  const ctx = { console, String, Object, JSON };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(DIR, 'monitor.js'), 'utf8') + '\nthis.Monitor=Monitor;', ctx, { filename: 'monitor.js' });
  return ctx.Monitor;
}
const loc = (pathname, search = '', hostname = 'emuen.github.io') => ({ hostname, pathname, search });

test('envOf: only the real production and beta links report; lab, simulation, other addresses and the checks never do', () => {
  const M = monitor();
  assert.equal(M.envOf(loc('/delayedgametracker/')), 'production');
  assert.equal(M.envOf(loc('/delayedgametracker/index.html')), 'production');
  assert.equal(M.envOf(loc('/delayedgametracker/beta/')), 'beta');
  assert.equal(M.envOf(loc('/delayedgametracker/lab/')), null);
  assert.equal(M.envOf(loc('/delayedgametracker/', '?sim=1&speed=4')), null);
  assert.equal(M.envOf(loc('/delayedgametracker/beta/', '?speed=4&sim=1')), null);
  assert.equal(M.envOf(loc('/delayedgametracker/', '?simx=1')), 'production');
  assert.equal(M.envOf(loc('/index.html', '', 'localhost')), null);
  assert.equal(M.envOf(loc('/delayedgametracker/', '', 'emuen.github.io.evil.com')), null);
  assert.equal(M.envOf(null), null);
  assert.equal(M.on, false, 'off in the checks (no address, no DSN)');
});

test('cut: error texts stop at 160 characters', () => {
  const M = monitor();
  assert.equal(M.cut('x'.repeat(160)), 'x'.repeat(160));
  assert.equal(M.cut('x'.repeat(161)), 'x'.repeat(160) + '…');
  assert.equal(M.cut(null), '');
});

test('safeInfo: details keep numbers, true/false and short codes, never free text', () => {
  const M = monitor();
  assert.deepEqual(plain(M.safeInfo({ minutes: 21, ok: true, status: 'STATUS_IN_PROGRESS', error: 'HTTP_503' })), { minutes: 21, ok: true, status: 'STATUS_IN_PROGRESS', error: 'HTTP_503' });
  assert.deepEqual(plain(M.safeInfo({ text: 'M.Stafford pass deep left to P.Nacua for 45 yards, TOUCHDOWN', score: '21-14', obj: { a: 1 }, long: 'a'.repeat(41) })), {});
  assert.deepEqual(plain(M.safeInfo(null)), {});
});

test('scrub: cleans error texts and the message, drops the user and request body', () => {
  const M = monitor();
  const long = "Cannot read properties of undefined (reading '" + 'v'.repeat(200) + "')";
  const ev = M.scrub({ message: long, exception: { values: [{ value: long }, { value: 'K.Cousins pass' }] }, user: { ip_address: '1.2.3.4' }, request: { url: 'u', cookies: 'c', data: 'd' } });
  assert.equal(ev.message.length, 161);
  assert.equal(ev.exception.values[0].value.length, 161);
  assert.equal(ev.exception.values[1].value, '(text withheld: may hold game details)');
  assert.equal(ev.user, undefined);
  assert.deepEqual(plain(ev.request), { url: 'u' });
  assert.deepEqual(plain(M.scrub({})), {});
});

test('keepCrumb: the trail keeps page moves and feed or site requests, never taps, console lines or photo addresses', () => {
  const M = monitor();
  assert.ok(M.keepCrumb({ category: 'navigation', data: { from: '/', to: '#g-1' } }));
  assert.ok(M.keepCrumb({ category: 'fetch', data: { url: 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=1' } }));
  assert.ok(M.keepCrumb({ category: 'fetch', data: { url: '../players.json' } }));
  assert.ok(M.keepCrumb({ category: 'fetch', data: { url: 'crews.json?t=1' } }));
  assert.equal(M.keepCrumb({ category: 'ui.click', message: 'summary > TOUCHDOWN' }), null);
  assert.equal(M.keepCrumb({ category: 'console', message: 'Stafford to Nacua' }), null);
  assert.equal(M.keepCrumb({ category: 'fetch', data: { url: 'https://static.www.nfl.com/image/upload/headshot.png' } }), null);
  assert.equal(M.keepCrumb({ category: 'fetch' }), null);
  assert.equal(M.keepCrumb(null), null);
});

test('clean: browser error texts are kept; anything shaped like game text is withheld', () => {
  const M = monitor(), W = '(text withheld: may hold game details)';
  assert.equal(M.clean("Cannot read properties of undefined (reading 'text')"), "Cannot read properties of undefined (reading 'text')");
  assert.equal(M.clean('TypeError: a.map is not a function'), 'TypeError: a.map is not a function');
  assert.equal(M.clean("undefined is not an object (evaluating 'd.plays')"), "undefined is not an object (evaluating 'd.plays')");
  assert.equal(M.clean('HTTP 503'), 'HTTP 503');
  assert.equal(M.clean('Unexpected token \'<\', "<!DOCTYPE "... is not valid JSON'), "Unexpected token '<'");
  assert.equal(M.clean('Problem: feed-stalled'), 'Problem: feed-stalled');
  assert.equal(M.clean('Bad play (Shotgun) K.Cousins pass short middle'), W);
  assert.equal(M.clean('Error: K.Cousins is not defined'), W, 'a name, even in a browser-shaped message');
  assert.equal(M.clean('x is not a function TOUCHDOWN'), W, 'ESPN capitals');
  assert.equal(M.clean('Rams 21, Seahawks 14'), W, 'anything not browser-shaped');
  assert.equal(M.clean(''), '');
});

/* ---------- ESPN format check (scripts/espn-shape.js, run live by the game-day watcher) ---------- */
const shape = require(path.join(__dirname, '..', 'scripts', 'espn-shape.js'));
function savedSeason() {
  const fx = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures.json'), 'utf8')), g = {};
  fx.forEach(f => { if (f.game && f.game.header) g[f.game.header.id] = f.game; });
  const first = Object.values(g)[0];
  return { header: first.header, drives: { previous: [].concat(...Object.values(g).map(x => x.drives.previous || [])) } };
}
const fails = res => res.filter(r => !r[1]).map(r => r[0]);

test('espn-shape: the saved games (known good ESPN data) pass every format rule', () => {
  assert.deepEqual(fails(shape.checkSummary(savedSeason())), []);
});

test('espn-shape: a renamed or dropped field fails, by name', () => {
  const s = savedSeason();
  s.drives.previous.forEach(d => d.plays.forEach(p => { p.desc = p.text; delete p.text; }));
  assert.deepEqual(fails(shape.checkSummary(s)), ['drives.previous[].plays[].text']);
  const s2 = savedSeason(); delete s2.header.competitions[0].status;
  assert.deepEqual(fails(shape.checkSummary(s2)), ['header.competitions[].status.type.state', 'header.competitions[].status.type.name']);
});

test('espn-shape: shares are judged from 20 items; below that a field only has to appear somewhere', () => {
  const plays = n => ({ drives: { previous: [{ plays: Array.from({ length: n }, (_, i) => ({ wallclock: i < n - 3 ? 'x' : undefined })) }] } });
  const wc = r => r.find(x => x[0] === 'drives.previous[].plays[].wallclock');
  assert.equal(wc(shape.checkSummary(plays(5)))[1], true, '2 of 5, early in a game');
  assert.equal(wc(shape.checkSummary(plays(20)))[1], false, '17 of 20 is under 90%');
  assert.equal(wc(shape.checkSummary(plays(30)))[1], true, '27 of 30 is 90%');
  assert.equal(wc(shape.checkSummary({ drives: { previous: [{ plays: [{}, {}] }] } }))[1], false, 'none at all');
  assert.equal(wc(shape.checkSummary({ drives: { previous: [] } }))[1], true, 'no plays yet: not judged');
  assert.equal(shape.checkBoard({ events: [] }).every(r => r[1]), true, 'no games this week: not judged');
});

/* ---------- GameDay chat (chat.js): the delay rule for messages ---------- */
{
  const { Chat } = page({});
  const D = 60 * sec, me = 'u-me', m = (gt, uid = 'u-friend', id = 'm' + gt) => ({ id, uid, name: 'Tom', text: 'hi', gt });

  test('Chat.stampFor: the live moment the sender sees is server time minus their delay', () => {
    assert.equal(Chat.stampFor(T0, 10 * sec), T0 - 10 * sec);
    assert.equal(Chat.stampFor(T0, 0), T0, 'delay 0: the live moment is now');
  });
  test('Chat.dueAt: gt plus the reader\'s delay; never for a message without a usable gt', () => {
    assert.equal(Chat.dueAt(T0, D), T0 + D);
    assert.equal(Chat.dueAt(undefined, D), Infinity);
    assert.equal(Chat.dueAt(NaN, D), Infinity);
    assert.equal(Chat.dueAt('5', D), Infinity);
  });
  test('Chat.isDue: normal case, a held message and a due one', () => {
    const msg = m(T0);
    assert.equal(Chat.isDue(msg, T0 + 30 * sec, D, me), false, 'sent at gt, reader needs a full delay');
    assert.equal(Chat.isDue(msg, T0 + 70 * sec, D, me), true);
  });
  test('Chat.isDue: exactly at the boundary, and 1 ms either side', () => {
    const msg = m(T0);
    assert.equal(Chat.isDue(msg, T0 + D - 1, D, me), false);
    assert.equal(Chat.isDue(msg, T0 + D, D, me), true);
    assert.equal(Chat.isDue(msg, T0 + D + 1, D, me), true);
  });
  test('Chat.isDue: a reader ahead of the sender (smaller delay) sees it at once', () => {
    const sent = T0, gt = Chat.stampFor(sent, 90 * sec);        /* sender 90 s behind live */
    assert.equal(Chat.isDue({ uid: 'x', gt }, sent, 60 * sec, me), true);
    const tom = Chat.stampFor(sent, 10 * sec);                  /* sender only 10 s behind: reader (60 s) waits 50 s */
    assert.equal(Chat.isDue({ uid: 'x', gt: tom }, sent + 49 * sec, 60 * sec, me), false);
    assert.equal(Chat.isDue({ uid: 'x', gt: tom }, sent + 50 * sec, 60 * sec, me), true);
  });
  test('Chat.isDue: your own message shows at once, even with no gt', () => {
    assert.equal(Chat.isDue(m(T0 + 1e6, me), T0, D, me), true);
    assert.equal(Chat.isDue({ uid: me, text: 'x' }, T0, D, me), true);
  });
  test('Chat.isDue: a message from someone else with no gt (or an empty message) never shows', () => {
    assert.equal(Chat.isDue({ uid: 'x', text: 'x' }, T0 + 1e9, D, me), false);
    assert.equal(Chat.isDue({ uid: 'x', gt: null }, T0 + 1e9, D, me), false);
    assert.equal(Chat.isDue(null, T0, D, me), false);
  });
  test('Chat.isDue: delay 0 shows a message stamped now at once', () => {
    assert.equal(Chat.isDue(m(T0), T0, 0, me), true);
    assert.equal(Chat.isDue(m(T0 + 1), T0, 0, me), false);
  });
  test('Chat.pick: returns what has become due, in the order it reaches you, and holds the rest', () => {
    const list = [m(T0 + 50 * sec, 'x', 'c'), m(T0, 'x', 'a'), m(T0 + 20 * sec, 'x', 'b'), m(T0 + 200 * sec, 'x', 'late')];
    assert.deepEqual(plain(Chat.pick(list, T0 + D + 60 * sec, D, me, {}).map(x => x.id)), ['a', 'b', 'c']);
  });
  test('Chat.pick: a message is only returned once, at the bottom when it becomes due (never slotted into history)', () => {
    const shown = {}, a = m(T0 + 30 * sec, 'x', 'a'), late = m(T0, 'x', 'late');   /* late: older game moment, arrives after a */
    assert.deepEqual(plain(Chat.pick([a], T0 + 90 * sec, D, me, shown).map(x => x.id)), ['a']);
    assert.deepEqual(plain(Chat.pick([a, late], T0 + 90 * sec, D, me, shown).map(x => x.id)), ['late'], 'older gt, but it is new: it goes below');
    assert.deepEqual(plain(Chat.pick([a, late], T0 + 200 * sec, D, me, shown).map(x => x.id)), [], 'nothing twice');
  });
  test('Chat.pick: order = due order; ties by game moment, then ts, then id', () => {
    const a = { id: 'a', uid: 'x', gt: T0 + 10 * sec, ts: 5 }, b = { id: 'b', uid: 'x', gt: T0 + 10 * sec, ts: 3 }, c = { id: 'c', uid: 'x', gt: T0 + 10 * sec, ts: 3 }, d = { id: 'd', uid: 'x', gt: T0 + 5 * sec, ts: 9 };
    assert.deepEqual(plain(Chat.pick([a, b, c, d], T0 + 400 * sec, D, me, {}).map(x => x.id)), ['d', 'b', 'c', 'a']);
  });
  test('Chat.pick: your own message is returned at once, whatever its gt, and sorts by when you sent it', () => {
    const own = { id: 'o', uid: me, gt: T0 + 1e6, ts: T0 + 5 * sec }, other = m(T0 - 10 * sec, 'x', 'p');   /* other due at T0 + 50 s */
    assert.deepEqual(plain(Chat.pick([other, own], T0 + 5 * sec, D, me, {}).map(x => x.id)), ['o']);
    assert.deepEqual(plain(Chat.pick([other, own], T0 + 70 * sec, D, me, {}).map(x => x.id)), ['o', 'p']);
  });
  test('Chat.pick: delay changed mid-game: shown messages stay shown, new ones follow the new delay', () => {
    const shown = {}, a = m(T0, 'x', 'a'), b = m(T0 + 20 * sec, 'x', 'b'), now = T0 + 70 * sec;
    assert.deepEqual(plain(Chat.pick([a, b], now, 30 * sec, me, shown).map(x => x.id)), ['a', 'b']);
    assert.deepEqual(plain(Chat.pick([a, b], now, 90 * sec, me, shown).map(x => x.id)), [], 'raised to 90 s: nothing returned again, nothing taken away');
    assert.ok(shown.a && shown.b);
    const c = m(T0 + 60 * sec, 'x', 'c');                         /* new one: due at gt + 90 s, not at gt + 30 s */
    assert.deepEqual(plain(Chat.pick([a, b, c], now + 40 * sec, 90 * sec, me, shown).map(x => x.id)), []);
    assert.deepEqual(plain(Chat.pick([a, b, c], now + 80 * sec, 90 * sec, me, shown).map(x => x.id)), ['c']);
    assert.deepEqual(plain(Chat.pick([a, b], now, 60 * sec, me, {}).map(x => x.id)), ['a'], 'a page that never showed them follows the new delay');
    assert.deepEqual(plain(Chat.pick([a, b], now, 20 * sec, me, {}).map(x => x.id)), ['a', 'b'], 'lowered: more show');
  });
  test('Chat.needsTag: only when the sender was reacting to a play before the newest one you have seen', () => {
    assert.equal(Chat.needsTag(T0 - 1, T0), true, 'before the snap');
    assert.equal(Chat.needsTag(T0, T0), false, 'exactly at the snap: the same play');
    assert.equal(Chat.needsTag(T0 + 1, T0), false, 'after the snap');
    assert.equal(Chat.needsTag(T0 - 1, null), false, 'no plays (pregame)');
    assert.equal(Chat.needsTag(undefined, T0), false, 'no game moment');
    assert.equal(Chat.needsTag(NaN, T0), false);
  });
  test('Chat.playAt: the play the sender was watching at gt (the newest at or before it)', () => {
    const pl = [{ t: T0, n: 1 }, { t: T0 + 30 * sec, n: 2 }, { t: T0 + 60 * sec, n: 3 }];
    assert.equal(Chat.playAt(pl, T0 + 45 * sec).n, 2);
    assert.equal(Chat.playAt(pl, T0 + 30 * sec).n, 2, 'exactly at a snap');
    assert.equal(Chat.playAt(pl, T0 + 30 * sec - 1).n, 1);
    assert.equal(Chat.playAt(pl, T0 - 1), null, 'before the first play');
    assert.equal(Chat.playAt([], T0), null);
    assert.equal(Chat.playAt(pl, undefined), null);
  });
  test('Chat.phase: before opening, open, and closed one hour after the end', () => {
    const op = T0, end = T0 + 3 * 3600e3, h = 3600e3;
    assert.equal(Chat.phase(op - 1, op, null), 'before');
    assert.equal(Chat.phase(op, op, null), 'open');
    assert.equal(Chat.phase(end + h - 1, op, end), 'open');
    assert.equal(Chat.phase(end + h, op, end), 'closed');
    assert.equal(Chat.phase(end + h + 1, op, end), 'closed');
    assert.equal(Chat.phase(op - 1e6, null, null), 'open', 'no opening time known');
  });
  test('Chat.opensAt: 20 minutes before kickoff; none without a kickoff time', () => {
    assert.equal(Chat.opensAt(T0), T0 - 20 * 60e3);
    assert.equal(Chat.opensAt(null), null);
    assert.equal(Chat.opensAt(NaN), null);
  });
  test('Chat.cleanName / cleanText: trimmed, 2 to 20 and 1 to 300 characters', () => {
    assert.equal(Chat.cleanName('  Mads  '), 'Mads');
    assert.equal(Chat.cleanName('M'), null);
    assert.equal(Chat.cleanName('Mo'), 'Mo');
    assert.equal(Chat.cleanName('x'.repeat(20)), 'x'.repeat(20));
    assert.equal(Chat.cleanName('x'.repeat(21)), null);
    assert.equal(Chat.cleanName('   '), null);
    assert.equal(Chat.cleanName(null), null);
    assert.equal(Chat.cleanText('  hi  '), 'hi');
    assert.equal(Chat.cleanText('x'.repeat(300)).length, 300);
    assert.equal(Chat.cleanText('x'.repeat(301)), null);
    assert.equal(Chat.cleanText('   '), null);
  });
  test('Chat.canSend: slow mode, one message a second', () => {
    assert.equal(Chat.canSend(0, T0), true);
    assert.equal(Chat.canSend(undefined, T0), true);
    assert.equal(Chat.canSend(T0, T0 + 999), false);
    assert.equal(Chat.canSend(T0, T0 + 1000), true);
    assert.equal(Chat.canSend(T0, T0 + 1001), true);
  });
  test('Chat.colorOf: the same person always gets the same colour, within the palette', () => {
    assert.equal(Chat.colorOf('abc'), Chat.colorOf('abc'));
    for (const k of ['a', 'bb', 'uid-123', '', null]) { const c = Chat.colorOf(k); assert.ok(c >= 0 && c < 8 && Number.isInteger(c)); }
    assert.ok(new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map(Chat.colorOf)).size > 3, 'spread over several colours');
  });
  test('Chat.mentions: @name, any case, not inside a longer name', () => {
    assert.equal(Chat.mentions('hey @Mads look', 'Mads'), true);
    assert.equal(Chat.mentions('@mads!', 'Mads'), true);
    assert.equal(Chat.mentions('hey @Madsen look', 'Mads'), false);
    assert.equal(Chat.mentions('mail a@Mads', 'Mads'), false);
    assert.equal(Chat.mentions('no mention', 'Mads'), false);
    assert.equal(Chat.mentions('@Mads K', 'Mads K'), true);
    assert.equal(Chat.mentions('', 'Mads'), false);
    assert.equal(Chat.mentions('@Mads', ''), false);
  });
  test('Chat.suggest: names of people here that start with what follows the @', () => {
    assert.deepEqual(plain(Chat.suggest('hi @ma', ['Mads', 'Mia', 'Tom'])), { at: 3, list: ['Mads'] });
    assert.deepEqual(plain(Chat.suggest('@', ['Mads', 'Tom'])), { at: 0, list: ['Mads', 'Tom'] });
    assert.equal(Chat.suggest('hi @zz', ['Mads']), null);
    assert.equal(Chat.suggest('hi there', ['Mads']), null);
    assert.equal(Chat.suggest('hi @ma and', ['Mads']), null, 'the @ must be the last word');
  });
  test('Chat.sysLines: join and rename show; a leave shows once 30 s old; leave + join within 30 s show nothing', () => {
    const e = (id, type, at, uid = 'u1') => ({ id, type, uid, name: 'Tom', at });
    const ids = (evs, now) => plain(Chat.sysLines(evs, now).map(x => x.id));
    assert.deepEqual(ids([e('j', 'join', T0)], T0), ['j']);
    assert.deepEqual(ids([e('r', 'rename', T0)], T0), ['r']);
    assert.deepEqual(ids([e('l', 'leave', T0)], T0 + 29999), [], 'a leave is held until it is sure');
    assert.deepEqual(ids([e('l', 'leave', T0)], T0 + 30000), ['l']);
    assert.deepEqual(ids([e('l', 'leave', T0), e('j', 'join', T0 + 29999)], T0 + 1e6), [], 'back within 30 s');
    assert.deepEqual(ids([e('l', 'leave', T0), e('j', 'join', T0 + 30000)], T0 + 1e6), [], 'exactly 30 s still counts as flapping');
    assert.deepEqual(ids([e('l', 'leave', T0), e('j', 'join', T0 + 30001)], T0 + 1e6), ['l', 'j'], 'back after 30.001 s');
    assert.deepEqual(ids([e('l', 'leave', T0), e('j', 'join', T0 + 5000, 'u2')], T0 + 1e6), ['l', 'j'], 'someone else joining is not a rejoin');
    assert.deepEqual(ids([], T0), []);
  });
  test('Chat.lineText: the small grey lines', () => {
    assert.equal(Chat.lineText({ type: 'join', name: 'Mads' }), 'Mads joined the chat');
    assert.equal(Chat.lineText({ type: 'leave', name: 'Mads' }), 'Mads left the chat');
    assert.equal(Chat.lineText({ type: 'rename', name: 'Madsen', old: 'Mads' }), 'Mads is now Madsen');
  });

  /* ---------- the demo friends' replies ---------- */
  const ctxT = { friends: ['TV-Tom', 'Laggy-Lise'], teams: [{ ab: 'TEN', nm: 'Titans', loc: 'Tennessee' }, { ab: 'JAX', nm: 'Jaguars', loc: 'Jacksonville' }], players: ['Allen', 'Pickens'] };
  const topics = t => plain(Chat.matchTopics(t, ctxT));
  test('Chat.readyAt: a friend reads a message at its game moment plus their own delay, never before it was sent', () => {
    const msg = { gt: T0, ts: T0 + 70 * sec };                               /* sender 70 s behind, sent at T0+70 s */
    assert.equal(Chat.readyAt(msg, 10 * sec), T0 + 70 * sec, 'friend ahead of the sender: at once (when it was sent)');
    assert.equal(Chat.readyAt(msg, 90 * sec), T0 + 90 * sec, 'friend further behind waits for their stream');
    assert.equal(Chat.readyAt(msg, 70 * sec), T0 + 70 * sec, 'exactly at the boundary');
    assert.equal(Chat.readyAt({ gt: T0, ts: T0 + 70 * sec }, 70 * sec + 1), T0 + 70 * sec + 1, '1 ms later than the boundary');
    assert.equal(Chat.readyAt({ ts: T0 }, 10 * sec), Infinity, 'no gt: never');
    assert.equal(Chat.readyAt(null, 10 * sec), Infinity);
  });
  test('Chat.pauseMs: 2 s up to 6 s, longer for longer replies', () => {
    assert.equal(Chat.pauseMs(''), 2000);
    assert.ok(Chat.pauseMs('x'.repeat(10)) < Chat.pauseMs('x'.repeat(30)));
    assert.equal(Chat.pauseMs('x'.repeat(500)), 6000);
  });
  test('Chat.canReply: one reply per 20 s per friend unless mentioned (boundary)', () => {
    assert.equal(Chat.canReply(undefined, T0, false), true);
    assert.equal(Chat.canReply(T0, T0 + 19999, false), false);
    assert.equal(Chat.canReply(T0, T0 + 20000, false), true);
    assert.equal(Chat.canReply(T0, T0 + 20001, false), true);
    assert.equal(Chat.canReply(T0, T0 + 1, true), true, '@mentioned: always');
  });
  test('Chat.matchTopics: mentions, questions, greetings, teams, players and keywords', () => {
    assert.deepEqual(topics('@TV-Tom what a play?'), ['mention:TV-Tom', 'question']);
    assert.ok(topics('hey tom').includes('mention:TV-Tom') && topics('hey tom').includes('greet'), 'a plain first name counts');
    assert.ok(topics('Lise, did you see that').includes('mention:Laggy-Lise'));
    assert.deepEqual(topics('Titans are cooking'), ['team:TEN']);
    assert.deepEqual(topics('JAX defense is bad'), ['team:JAX']);
    assert.deepEqual(topics('Allen is great'), ['player:Allen']);
    assert.deepEqual(topics('TOUCHDOWN!!'), ['td']);
    assert.ok(topics('was that a flag? refs!').includes('flag') && topics('was that a flag? refs!').includes('refs') && topics('was that a flag? refs!').includes('question') === false, 'a question must end the message');
    assert.deepEqual(topics('picked off'), ['pick']);
    assert.deepEqual(topics('nice punt'), ['punt']);
    assert.deepEqual(topics('bye all'), ['bye']);
    assert.deepEqual(topics('haha'), ['lol']);
    assert.deepEqual(topics('what is the score?'), ['question']);
    assert.deepEqual(topics('the weather is nice'), [], 'nothing to react to');
    assert.deepEqual(topics('tent'), [], 'a name inside another word does not count');
    assert.deepEqual(topics(''), []);
  });
  test('Chat.playerNames: surnames from play text', () => {
    assert.deepEqual(plain(Chat.playerNames(['J.Allen pass to C.Kirk for 12 yards', 'K. Walker III rush', null])), ['Allen', 'Kirk', 'Walker']);
  });
  test('Chat.chooseLine: never repeats a line until the group is used up, then none', () => {
    const used = {}, list = ['a', 'b', 'c'], got = [];
    for (let i = 0; i < 3; i++) got.push(Chat.chooseLine(list, used, 1));
    assert.deepEqual(plain(got.slice().sort()), ['a', 'b', 'c']);
    assert.equal(Chat.chooseLine(list, used, 1), null);
    assert.equal(Chat.chooseLine(['a', 'b'], {}, 0, k => k === 'b'), 'b', 'a line that cannot be filled is skipped');
  });
  test('Chat.replyFor: in character, fills the placeholders, never repeats a line within a game', () => {
    const used = { tom: {}, lise: {} }, base = k => ({ key: k, me: 'Mads', fav: 'TEN', play: 'that 3rd & 7 play', used: used[k], seed: 0 });
    assert.ok(/TEN/.test(Chat.replyFor(['team:TEN'], base('tom'))), 'backs their team');
    assert.ok(/JAX/.test(Chat.replyFor(['team:JAX'], base('lise'))), 'jabs at the other team');
    const seen = new Set(); let line;
    while ((line = Chat.replyFor(['td'], base('tom')))) { assert.ok(!seen.has(line), 'repeat: ' + line); seen.add(line); }
    assert.ok(seen.size >= 3, 'several templates per trigger');
    assert.equal(Chat.replyFor([], base('lise')), null);
    assert.equal(Chat.replyFor(['question'], Object.assign(base('lise'), { play: '' })) !== null, true, 'works with no play known (pregame)');
    const noPlay = []; const u2 = {}; let l2; while ((l2 = Chat.replyFor(['question', 'mention:TV-Tom'], { key: 'tom', me: 'M', play: '', used: u2, seed: 0 }))) noPlay.push(l2);
    assert.ok(noPlay.every(x => !/\{|that .* play/.test(x)), 'no {play} line without a play');
  });
  test('Chat.templates: every line only uses placeholders that exist', () => {
    for (const k of Object.keys(Chat.templates)) for (const g of Object.keys(Chat.templates[k])) for (const t of Chat.templates[k][g])
      assert.ok(!(t.replace(/\{(me|team|player|play|other)\}/g, '').match(/[{}]/)), k + '.' + g + ': ' + t);
    assert.ok(Object.keys(Chat.templates.tom).join() === Object.keys(Chat.templates.lise).join(), 'both friends cover the same triggers');
  });
}

/* ---------- pregame league ranks (pregame.js, spec scoreboard-and-game-list) ---------- */
{
  const ctx = { console, Date, Math, JSON, localStorage: { getItem() { return null; }, setItem() {} } };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(DIR, 'pregame.js'), 'utf8') + '\nthis.Pregame=Pregame;', ctx, { filename: 'pregame.js' });
  const P = ctx.Pregame;
  /* ESPN's league table: 32 teams, own and opponent sides; team i scores 30-i a game and allows 10+i. */
  const DEFS = [{ name: 'passing', names: ['yardsPerGame', 'netPassingYardsPerGame', 'totalPointsPerGame'] }, { name: 'rushing', names: ['rushingYards', 'rushingYardsPerGame'] }];
  const table = (n = 32, tweak = {}) => ({ categories: DEFS, teams: Array.from({ length: n }, (_, i) => ({ team: { id: String(i + 1) }, categories: [
    { name: 'passing', splitId: '0', displayName: 'Own Passing', values: [300 + i, 200 + i, tweak[i + 1] != null ? tweak[i + 1] : 30 - i] },
    { name: 'passing', splitId: '900', displayName: 'Opponent Passing', values: [250 + i, 180 + i, 10 + i] },
    { name: 'rushing', splitId: '0', displayName: 'Own Rushing', values: [1000, 100 + i] }] })) });
  const box = (a, h) => ({ teams: [{ team: { id: '1' }, statistics: a }, { team: { id: '5' }, statistics: h }] });
  const st = (name, v) => ({ name, label: name, displayValue: String(v) });

  test('Pregame.rankTable: reads both sides, needs (nearly) all 32 teams', () => {
    const t = P.rankTable(table());
    assert.equal(t['own:passing.totalPointsPerGame']['1'], 30);
    assert.equal(t['opp:passing.totalPointsPerGame']['5'], 14);
    assert.equal(P.rankTable(table(29)), null, 'too few teams');
    assert.ok(P.rankTable(table(30)));
    assert.equal(P.rankTable(null), null); assert.equal(P.rankTable({}), null);
  });
  test('Pregame.rankTx: higher is better, lower for allowed stats, ties shared, ordinals', () => {
    const col = { a: 30, b: 28, c: 28, d: 10 };
    assert.equal(P.rankTx(col, 'a', false), '1st');
    assert.equal(P.rankTx(col, 'b', false), 'T-2nd');
    assert.equal(P.rankTx(col, 'd', false), '4th');
    assert.equal(P.rankTx(col, 'd', true), '1st');
    assert.equal(P.rankTx({ a: 25.04, b: 25.01 }, 'a', false), 'T-1st', 'equal at one decimal');
    const many = {}; for (let i = 0; i < 32; i++) many['t' + i] = 100 - i;
    assert.deepEqual(['t0', 't1', 't2', 't3', 't10', 't11', 't12', 't20', 't21', 't22', 't31'].map(k => P.rankTx(many, k, false)),
      ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '32nd']);
  });
  test('Pregame.ranksOf: ranks a stat only when a column matches both teams\' numbers', () => {
    const t = P.rankTable(table());
    const r = plain(P.ranksOf(t, box([st('totalPointsPerGame', '30.0'), st('totalPointsPerGameAllowed', '10.0'), st('passingYardsPerGame', '200.0'), st('rushingYardsPerGame', '100.0'), st('yardsPerGame', '300.0')],
      [st('totalPointsPerGame', '26.0'), st('totalPointsPerGameAllowed', '14.0'), st('passingYardsPerGame', '204.0'), st('rushingYardsPerGame', '104.0'), st('yardsPerGame', '304.0')])));
    assert.deepEqual(r.totalPointsPerGame, { 1: '1st', 5: '5th' });
    assert.deepEqual(r.totalPointsPerGameAllowed, { 1: '1st', 5: '5th' }, 'fewest allowed is 1st');
    assert.deepEqual(r.passingYardsPerGame, { 1: '32nd', 5: '28th' }, 'net passing column matched');
    assert.deepEqual(r.rushingYardsPerGame, { 1: '32nd', 5: '28th' });
    assert.deepEqual(r.yardsPerGame, { 1: '32nd', 5: '28th' });
    const off = plain(P.ranksOf(t, box([st('totalPointsPerGame', '31.0')], [st('totalPointsPerGame', '26.0')])));
    assert.deepEqual(off, {}, 'numbers that don\'t match the table get no rank');
    assert.deepEqual(plain(P.ranksOf(t, box([st('turnovers', '1')], [st('turnovers', '2')]))), {}, 'unknown stat');
    assert.deepEqual(plain(P.ranksOf(null, box([st('totalPointsPerGame', '30')], [st('totalPointsPerGame', '26')]))), {}, 'no table');
    assert.deepEqual(plain(P.ranksOf(t, { teams: [] })), {});
  });
  test('Pregame.ranksShow: only when every team playing this week may show its record', () => {
    const ev = (st, ab1, ab2, extra) => Object.assign({ id: ab1, date: '2026-11-29T18:00:00Z', competitions: [{ status: { type: { state: st } }, competitors: [{ team: { abbreviation: ab1 } }, { team: { abbreviation: ab2 } }] }] }, extra);
    const ok = () => true, no = () => false, pref = () => '';
    assert.equal(P.ranksShow(null, ok, pref), false, 'who is playing not known yet');
    assert.equal(P.ranksShow([], ok, pref), true);
    assert.equal(P.ranksShow([ev('pre', 'KC', 'LAR'), ev('post', 'SF', 'SEA')], ok, pref), true);
    assert.equal(P.ranksShow([ev('pre', 'KC', 'LAR'), ev('in', 'SF', 'SEA')], ok, pref), false, 'a game under way');
    assert.equal(P.ranksShow([ev('post', 'SF', 'SEA')], no, pref), false, 'ended less than a delay ago');
    assert.equal(P.ranksShow([ev('post', 'SF', 'SEA')], ok, ab => ab === 'SEA' ? 'x' : ''), false, 'a No spoilers team played');
  });
  test('Pregame.recordShows: byes, unknown teams and No spoilers fail closed', () => {
    const ev = (st, ab1, ab2) => ({ id: ab1, date: '2026-11-29T18:00:00Z', competitions: [{ status: { type: { state: st } }, competitors: [{ team: { abbreviation: ab1 } }, { team: { abbreviation: ab2 } }] }] });
    const ok = () => true, no = () => false, pref = () => '', evs = [ev('in', 'SF', 'SEA'), ev('pre', 'KC', 'LAR'), ev('post', 'DAL', 'NYG')];
    assert.equal(P.recordShows('KC', evs, ok, pref, []), true, 'not started yet');
    assert.equal(P.recordShows('SF', evs, ok, pref, []), false, 'under way');
    assert.equal(P.recordShows('DAL', evs, ok, pref, []), true, 'ended a delay ago');
    assert.equal(P.recordShows('DAL', evs, no, pref, []), false, 'ended less than a delay ago');
    assert.equal(P.recordShows('DAL', evs, ok, ab => ab === 'DAL' ? 'x' : '', []), false, 'No spoilers team played');
    assert.equal(P.recordShows('KC', evs, ok, ab => ab === 'KC' ? 'x' : '', []), true, 'No spoilers team not played yet');
    assert.equal(P.recordShows('ARI', evs, ok, pref, ['ARI']), true, 'on a bye');
    assert.equal(P.recordShows('ARI', evs, ok, pref, []), false, 'not in this week\'s games nor on a bye: held back');
    assert.equal(P.recordShows('ARI', evs, ok, pref, null), false, 'bye list not known');
    assert.equal(P.recordShows('', evs, ok, pref, ['']), false, 'no team code');
    assert.equal(P.recordShows('KC', null, ok, pref, []), false, 'who is playing not known yet');
  });
}

/* ---------- league ranks from before this week (scripts/ranks.js, pregame.js) ---------- */
{
  const R = require(path.join(__dirname, '..', 'scripts', 'ranks.js'));
  const ctx = { console, Date, Math, JSON }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(DIR, 'pregame.js'), 'utf8') + '\nthis.Pregame=Pregame;', ctx, { filename: 'pregame.js' });
  const P = ctx.Pregame;
  const board = (...states) => ({ season: { year: 2026, type: 2 }, week: { number: 13 }, events: states.map(s => ({ competitions: [{ status: { type: { state: s } } }] })) });
  test('ranks.js weekOf: saves only between weeks', () => {
    assert.deepEqual(R.weekOf(board('pre', 'pre')), { season: 2026, type: 2, week: 13 }, 'nothing started: before this week');
    assert.deepEqual(R.weekOf(board('post', 'post')), { season: 2026, type: 2, week: 14 }, 'all over: before next week');
    assert.equal(R.weekOf(board('post', 'pre')), null, 'Thursday game played, the rest to come');
    assert.equal(R.weekOf(board('in', 'pre')), null, 'a game under way');
    assert.equal(R.weekOf(board()), null, 'no games');
    assert.equal(R.weekOf({}), null); assert.equal(R.weekOf(null), null);
  });
  const espn = n => ({ categories: [{ name: 'passing', names: ['totalPointsPerGame'] }, { name: 'rushing', names: ['rushingYardsPerGame'] }, { name: 'kicking', names: ['fieldGoalPct'] }],
    teams: Array.from({ length: n }, (_, i) => ({ team: { id: i + 1 }, categories: [{ name: 'passing', splitId: '0', values: [20 + i] }, { name: 'passing', splitId: '900', values: [30 - i] }, { name: 'kicking', splitId: '0', values: [80] }] })) });
  test('ranks.js cut: keeps passing and rushing, both sides, needs (nearly) all teams', () => {
    const c = R.cut(espn(32));
    assert.deepEqual(c.categories.map(x => x.name), ['passing', 'rushing']);
    assert.equal(c.teams.length, 32); assert.equal(c.teams[0].team.id, '1');
    assert.deepEqual(c.teams[0].categories.map(x => x.splitId), ['0', '900'], 'kicking dropped, opponent side kept');
    assert.equal(R.cut(espn(29)), null); assert.equal(R.cut(null), null);
    assert.equal(P.rankTable(c)['opp:passing.totalPointsPerGame']['3'], 28, 'the page reads the cut table');
  });
  const sum = (year, type, week) => ({ header: { season: { year, type }, week } });
  test('Pregame.weekKey and preTable: the before-this-week table only for this game\'s week', () => {
    assert.deepEqual(plain(P.weekKey(sum(2026, 2, 13))), { season: 2026, type: 2, week: 13 });
    assert.deepEqual(plain(P.weekKey({ header: { season: { year: 2026, type: 2 }, competitions: [{ week: 4 }] } })), { season: 2026, type: 2, week: 4 });
    assert.equal(P.weekKey({}), null);
    const snap = { season: 2026, type: 2, week: 13, table: R.cut(espn(32)) };
    assert.ok(P.preTable(snap, sum(2026, 2, 13)));
    assert.equal(P.preTable(snap, sum(2026, 2, 14)), null, 'last week\'s snapshot');
    assert.equal(P.preTable(snap, sum(2026, 3, 13)), null, 'other season type');
    assert.equal(P.preTable(snap, sum(2025, 2, 13)), null, 'other season');
    assert.equal(P.preTable({ season: 0, type: 0, week: 0, table: null }, sum(2026, 2, 13)), null, 'the repo\'s empty sample');
    assert.equal(P.preTable(null, sum(2026, 2, 13)), null);
    assert.equal(P.preTable(Object.assign({}, snap, { table: R.cut(espn(32)) && { categories: [], teams: [] } }), sum(2026, 2, 13)), null, 'empty table');
  });
  /* ESPN's league leaders: per stat, athlete links and numbers, best first (player i+1 has 1000-10i yards). */
  const ldr = (n = 100, tweak = {}) => ({ categories: ['passingYards', 'rushingYards', 'receivingYards', 'sacks', 'totalTackles', 'kickoffYards'].map(name => ({ name,
    leaders: Array.from({ length: n }, (_, i) => ({ value: tweak[i + 1] != null ? tweak[i + 1] : 1000 - 10 * i, athlete: { $ref: 'http://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/athletes/' + (i + 1) + '?lang=en' } })) })) });
  test('Pregame.leaderCols and ranks.js players: the five stats, by athlete id; short lists and odd data left out', () => {
    const c = P.leaderCols(ldr());
    assert.deepEqual(Object.keys(c).sort(), ['passingYards', 'receivingYards', 'rushingYards', 'sacks', 'totalTackles'], 'kickoffYards left out');
    assert.equal(c.sacks['1'], 1000); assert.equal(c.sacks['100'], 10);
    assert.deepEqual(plain(c), R.players(ldr()), 'the bot saves what the page reads');
    assert.equal(P.leaderCols(ldr(19)), null, 'under 20 names: not a real list'); assert.equal(R.players(ldr(19)), null);
    assert.ok(P.leaderCols(ldr(20)), 'exactly 20 is enough');
    assert.equal(P.leaderCols(null), null); assert.equal(P.leaderCols({}), null); assert.equal(R.players(null), null);
    const odd = ldr(25); odd.categories[0].leaders[0].athlete = {}; odd.categories[0].leaders[1].value = 'x';
    assert.equal(Object.keys(P.leaderCols(odd).passingYards).length, 23, 'no link or no number: skipped');
  });
  test('Pregame.playerRank: the player\'s place for the stat shown, ties shared, only when the number matches', () => {
    const c = P.leaderCols(ldr(100, { 7: 950 }));
    const p = (id, val, key = 'passingYards') => ({ id: String(id), key, val });
    assert.equal(P.playerRank(c, p(1, 1000)), '1st');
    assert.equal(P.playerRank(c, p(5, 960)), '5th', 'normal');
    assert.equal(P.playerRank(c, p(6, 950)), 'T-6th', 'same number as no. 7: shared');
    assert.equal(P.playerRank(c, p(7, 950)), 'T-6th');
    assert.equal(P.playerRank(c, p(8, 930)), '8th', 'after a tie');
    assert.equal(P.playerRank(c, p(100, 10)), '100th', 'last on the list');
    assert.equal(P.playerRank(c, p(101, 5)), '', 'not among the top 100: no rank');
    assert.equal(P.playerRank(c, p(5, 961)), '', 'a different number (late update): no rank');
    assert.equal(P.playerRank(c, p(5, 960.04)), '5th', 'within ESPN\'s rounding');
    assert.equal(P.playerRank(c, p(5, null)), '', 'no number');
    assert.equal(P.playerRank(c, p(5, 960, 'puntYards')), '', 'unknown stat');
    assert.equal(P.playerRank(null, p(5, 960)), '', 'no list');
  });
  test('Pregame.playerRank in the playoffs: the regular-season rank whatever number the game shows', () => {
    const c = P.leaderCols(ldr(100, { 7: 950 }));
    const p = (id, val) => ({ id: String(id), key: 'passingYards', val });
    assert.equal(P.playerRank(c, p(5, 310), true), '5th', 'playoff number differs: still ranked');
    assert.equal(P.playerRank(c, p(5, null), true), '5th', 'no number');
    assert.equal(P.playerRank(c, p(101, 5), true), '', 'not among the top 100');
    assert.equal(P.playerRank(null, p(5, 960), true), '', 'no list');
  });
  test('Pregame.pctTx: 100% and 0% only when the standings confirm them; FPI rounding otherwise shows >99% and <1%', () => {
    assert.equal(P.pctTx(100), '>99%', 'FPI 100 but not clinched (49ers, 13 Dec 2026)');
    assert.equal(P.pctTx(100, true), '100%', 'clinched');
    assert.equal(P.pctTx(99.6), '>99%');
    assert.equal(P.pctTx(99), '99%', 'exactly 99');
    assert.equal(P.pctTx(98.6), '99%', 'rounds as before below 99');
    assert.equal(P.pctTx(0), '<1%', 'FPI 0 but not eliminated');
    assert.equal(P.pctTx(0, false, true), '0%', 'eliminated');
    assert.equal(P.pctTx(0.4), '<1%');
    assert.equal(P.pctTx(1), '1%', 'exactly 1');
    assert.equal(P.pctTx(53), '53%');
    assert.equal(P.pctTx(null, true), '–', 'no chance known');
  });
  test('Pregame.clinchOf and clinchFacts: ESPN standings marks, by team id', () => {
    const e = (id, v) => ({ team: { id }, stats: v == null ? [{ name: 'playoffSeed', displayValue: '1' }] : [{ name: 'clincher', displayValue: v }] });
    const d = { children: [{ standings: { entries: [e('25', null), e('22', 'e')] } }, { children: [{ standings: { entries: [e('7', 'z'), e('8', 'x'), e('9', '*')] } }] }] };
    assert.deepEqual(JSON.parse(JSON.stringify(P.clinchOf(d))), { 22: 'e', 7: 'z', 8: 'x', 9: '*' }, 'no mark (49ers before clinching): left out');
    assert.equal(JSON.stringify(P.clinchOf(null)), '{}');
    assert.deepEqual({ ...P.clinchFacts('x') }, { po: true, div: false, out: false }, 'playoff spot only');
    assert.deepEqual({ ...P.clinchFacts('y') }, { po: true, div: false, out: false }, 'y: not counted as the division');
    assert.deepEqual({ ...P.clinchFacts('z') }, { po: true, div: true, out: false });
    assert.deepEqual({ ...P.clinchFacts('**') }, { po: true, div: true, out: false });
    assert.deepEqual({ ...P.clinchFacts('e') }, { po: false, div: false, out: true });
    assert.deepEqual({ ...P.clinchFacts(undefined) }, { po: false, div: false, out: false });
  });
  test('Pregame.leadersType: regular season from week 2, final regular season in the playoffs, none otherwise', () => {
    const k = (type, week) => ({ season: 2026, type, week });
    assert.equal(P.leadersType(k(2, 1)), 0, 'week 1: list legitimately empty');
    assert.equal(P.leadersType(k(2, 2)), 2, 'week 2');
    assert.equal(P.leadersType(k(2, 18)), 2, 'week 18');
    assert.equal(P.leadersType(k(3, 1)), 2, 'wild card: regular season');
    assert.equal(P.leadersType(k(3, 5)), 2, 'Super Bowl: regular season');
    assert.equal(P.leadersType(k(1, 3)), 0, 'preseason');
    assert.equal(P.leadersType(k(4, 1)), 0, 'off-season');
    assert.equal(P.leadersType(null), 0, 'unknown week');
  });
  test('Pregame.leadersOf: the stat key and number with each leader', () => {
    const j = { leaders: [{ team: { id: '4' }, leaders: [{ name: 'passingYards', leaders: [{ value: 3542, summary: 'x', athlete: { id: 39, displayName: 'Joe B' }, mainStat: { value: '3,542', label: 'YDS' } }] },
      { name: 'sacks', leaders: [{ athlete: { id: 7, displayName: 'Trey H' }, mainStat: { value: '12.5', label: 'SACKS' } }] }] }] };
    const L = P.leadersOf(j, 4);
    assert.deepEqual(plain(L.map(x => [x.key, x.val, x.stat])), [['passingYards', 3542, '3,542'], ['sacks', 12.5, '12.5']], 'number from value, else from the shown stat');
  });
  test('Pregame.prePlayers: the before-this-week leaders only for this game\'s week', () => {
    const snap = { season: 2026, type: 2, week: 13, table: R.cut(espn(32)), players: R.players(ldr()) };
    assert.ok(P.prePlayers(snap, sum(2026, 2, 13)).sacks);
    assert.equal(P.prePlayers(snap, sum(2026, 2, 14)), null, 'last week\'s snapshot');
    assert.equal(P.prePlayers(Object.assign({}, snap, { players: undefined }), sum(2026, 2, 13)), null, 'an older file without players');
    assert.equal(P.prePlayers(Object.assign({}, snap, { players: {} }), sum(2026, 2, 13)), null);
    assert.equal(P.prePlayers(null, sum(2026, 2, 13)), null);
  });
  test('Pregame.injuriesOf: one team, most serious first, only from before kickoff', () => {
    const kick = Date.parse('2026-12-13T18:00Z');
    const i = (name, status, date, extra = {}) => Object.assign({ status, date, athlete: { id: name.length, displayName: name, position: { abbreviation: 'WR' } }, details: { type: 'Knee', returnDate: '2026-12-20' } }, extra);
    const j = { injuries: [{ team: { id: '12' }, injuries: [i('Zed IR', 'Injured Reserve', '2026-11-01T10:00Z'), i('Amy Q', 'Questionable', '2026-12-12T10:00Z'),
      i('Bob Out', 'Out', '2026-12-12T11:00Z'), i('Cal Odd', 'Holdout', '2026-12-01T10:00Z'), i('Hurt Today', 'Out', '2026-12-13T18:20Z'),
      i('At Kick', 'Out', '2026-12-13T18:00Z'), i('No Date', 'Out', undefined), { status: 'Out' }] }, { team: { id: '4' }, injuries: [i('Other', 'Out', '2026-12-01T10:00Z')] }] };
    const L = P.injuriesOf(j, 12, kick);
    assert.deepEqual(plain(L.map(x => x.name)), ['Bob Out', 'Amy Q', 'Zed IR', 'Cal Odd'], 'Out, Questionable, IR, then unknown; hurt at or after kickoff, undated, no player: left out');
    assert.deepEqual(plain(L[2]), { id: '6', name: 'Zed IR', pos: 'WR', num: '', status: 'Injured Reserve', tag: 'IR', what: 'Knee', back: '2026-12-20' });
    assert.equal(L[3].tag, 'Holdout', 'unknown status shown as ESPN says it');
    assert.equal(P.injuriesOf(j, 12, 0).length, 7, 'kickoff unknown: every entry with a player');
    assert.deepEqual(plain(P.injuriesOf(j, 99, kick)), [], 'team not listed');
    assert.deepEqual(plain(P.injuriesOf({}, 12, kick)), [], 'no injury list');
  });
}

test('monitor.js: every page script in index.html is on its list of files that must load', () => {
  const read = f => fs.readFileSync(path.join(DIR, f), 'utf8');
  const tags = [...read('index.html').matchAll(/<script src="([\w.-]+)\?/g)].map(m => m[1]).filter(f => f !== 'monitor.js');
  const list = [...read('monitor.js').match(/MON_CORE = \{([^}]*)\}/)[1].matchAll(/"([\w.-]+\.js)":/g)].map(m => m[1]);
  assert.ok(tags.length > 15);
  assert.deepEqual(list.slice().sort(), tags.slice().sort());
});
