/* Rules check: small, exact checks of label and name rules from the specs (play-labels, player-photos, info-box).
   node tests/rules.js            checks the root files
   node tests/rules.js beta|lab   checks the beta/ or lab/ folder instead
   Needs the repo served on :8765 (python3 -m http.server 8765). No network. Exits with code 1 if any check fails or the page throws an error. */
const B = require('./browser');
const SUB = B.folder();

function checks() {
  const out = [], ok = (name, pass, detail) => out.push([name, !!pass, detail || '']);

  /* Names: short and full, in naming order; unknown or ambiguous names get nothing. */
  const P = {}, add = (k, team, jersey, id) => { (P[k] = P[k] || []).push({ team, jersey, id }); };
  add('cwilliams', 'chi', '18', '1'); add('rodunze', 'chi', '15', '2'); add('astbrown', 'det', '14', '3');
  add('jsmith', 'chi', '1', '4'); add('jsmith', 'det', '2', '5');
  add('dmoore', 'chi', '2', '6'); add('jchase', 'det', '1', '7'); add('kwalker', 'det', '9', '8'); add('clamb', 'det', '88', '9');
  const TC = { chi: { bg: '#0b162a', ink: '#fff' }, det: { bg: '#0076b6', ink: '#fff' } };
  const ids = l => badgesFor([l], P, TC).map(b => b.id).join(',');
  ok('Short names get number plates in naming order', ids('C.Williams pass short right to R.Odunze for 12 yards') === '1,2', ids('C.Williams pass short right to R.Odunze for 12 yards'));
  ok('Full names get number plates in naming order', ids('Caleb Williams pass to Rome Odunze for 12 yards, TOUCHDOWN') === '1,2', ids('Caleb Williams pass to Rome Odunze for 12 yards, TOUCHDOWN'));
  ok('A full name with "St." is found', ids('Amon-Ra St. Brown 23 Yd pass from Jared Goff') === '3', ids('Amon-Ra St. Brown 23 Yd pass from Jared Goff'));
  ok('Full names with capitals or an apostrophe: DJ Moore, Ja\'Marr Chase, CeeDee Lamb', ids("DJ Moore pass to Ja'Marr Chase, lateral to CeeDee Lamb") === '6,7,9', ids("DJ Moore pass to Ja'Marr Chase, lateral to CeeDee Lamb"));
  ok('A suffix is read whole: Kenneth Walker III', badgesFor(['Kenneth Walker III up the middle'], P, TC).map(b => b.t).join() === 'Kenneth Walker III', badgesFor(['Kenneth Walker III up the middle'], P, TC).map(b => b.t).join());
  ok('A name right after a capitalised word: TOUCHDOWN Caleb Williams', ids('12 yards TOUCHDOWN Caleb Williams kneels') === '1', ids('12 yards TOUCHDOWN Caleb Williams kneels'));
  ok('The same player named twice gets one plate', ids('C.Williams scrambles. Caleb Williams slides') === '1', ids('C.Williams scrambles. Caleb Williams slides'));
  /* Two-initial first names and suffixes: a roster name is found by every form ESPN writes (spec player-photos). */
  const keysOk = (n, want) => want.every(k => PlayText.nameKeys(n).includes(k));
  ok('Roster "J.J. McCarthy" is found as J.J. McCarthy and J.McCarthy', keysOk('J.J. McCarthy', ['jjmccarthy', 'jmccarthy']), PlayText.nameKeys('J.J. McCarthy').join(','));
  ok('Roster "K.Walker III" is found with and without the suffix', keysOk('K.Walker III', ['kwalkeriii', 'kwalker']), PlayText.nameKeys('K.Walker III').join(','));
  PlayText.nameKeys('J.J. McCarthy').forEach(k => add(k, 'min', '9', '10'));
  ok('Play text "J.McCarthy pass" gets J.J. McCarthy\'s plate', ids('J.McCarthy pass short right to J.Jefferson for 8 yards') === '10', ids('J.McCarthy pass short right to J.Jefferson for 8 yards'));
  ok('Play text "J.J. McCarthy pass" gets his plate too', ids('J.J. McCarthy pass short right for 8 yards') === '10', ids('J.J. McCarthy pass short right for 8 yards'));
  ok('An ambiguous name gets no plate', ids('J.Smith right end for 3 yards') === '', ids('J.Smith right end for 3 yards'));

  /* Fourth downs. */
  const play = (text, extra) => Object.assign({ type: { text: 'Rush' }, text, start: { down: 4, distance: 2, team: { id: '3' } }, end: { team: { id: '3' } } }, extra || {});
  ok('4th and 2, gain of 1: Downs', endOf(play('C.Williams up the middle to CHI 40 for 1 yard', { statYardage: 1 }), 'CHI') === 'Downs');
  ok('4th and 2, gain of 1, taunting by the defence after the play: still Downs',
    endOf(play('C.Williams up the middle to CHI 40 for 1 yard. PENALTY on DET-A.Hutchinson, Taunting, 15 yards, enforced at CHI 40.', { statYardage: 1 }), 'CHI') === 'Downs');
  ok('4th and 2, foul by the offence: still Downs',
    endOf(play('C.Williams up the middle to CHI 40 for 1 yard. PENALTY on CHI-B.Jones, Offensive Holding, 10 yards, enforced at CHI 39.', { statYardage: 1 }), 'CHI') === 'Downs');
  ok('4th down incomplete, defensive holding accepted: not Downs',
    endOf(play('C.Williams pass incomplete short right to R.Odunze. PENALTY on DET-K.Joseph, Defensive Holding, 5 yards, enforced at CHI 39 - No Play.', { type: { text: 'Pass Incompletion' } }), 'CHI') !== 'Downs');
  ok('4th and 1, false start written without "No Play": not Downs',
    endOf(play('PENALTY on CHI-D.Wright, False Start, 5 yards, enforced at CHI 40.', { type: { text: 'Penalty' }, statYardage: -5 }), 'CHI') !== 'Downs');
  ok('4th and 2, no yardage in the feed, text says 1 yard: Downs', endOf(play('C.Williams up the middle to CHI 40 for 1 yard'), 'CHI') === 'Downs');
  ok('Yards from text: "for no gain", "for -3 yards", sack loss', textGain('for no gain') === 0 && textGain('right end for -3 yards') === -3 && textGain('sacked at CHI 30 for a loss of 7 yards') === -7);

  /* Unknown. */
  S.state = 'post';
  const drive = { id: 'd1', team: { abbreviation: 'CHI' }, result: 'Unknown', displayResult: 'Unknown' };
  const punt = { id: 'p1', type: { text: 'Punt' }, text: 'T.Taylor punts 45 yards to DET 20' };
  const run = { id: 'r1', type: { text: 'Rush' }, text: 'C.Williams up the middle for 4 yards', start: { down: 1, distance: 10 } };
  ok('ESPN says Unknown but the drive ended in a punt: Punt', driveState(drive, [run, punt], [run, punt], null).label === 'Punt', driveState(drive, [run, punt], [run, punt], null).label);
  ok('ESPN says Unknown and nothing decides it: Unknown', driveState(drive, [run], [run], null).label === 'Unknown', driveState(drive, [run], [run], null).label);

  /* Scoring chips for other games: full names are read like short ones (spec other-games, player-photos). */
  const box = { boxscore: { players: [{ statistics: [{ athletes: [{ athlete: { shortName: 'C.Williams' } }, { athlete: { shortName: 'R.Odunze' } }, { athlete: { shortName: 'K.Walker III' } }] }] }] } };
  const sd = t => PlayText.scoreDetail({ text: t }, box);
  ok('Scoring chip, full names: "C.Williams to R.Odunze, 12 yds"', sd('Caleb Williams pass short right to Rome Odunze for 12 yards, TOUCHDOWN.') === 'C.Williams to R.Odunze, 12 yds', sd('Caleb Williams pass short right to Rome Odunze for 12 yards, TOUCHDOWN.'));
  ok('Scoring chip, short names still work', sd('C.Williams pass short right to R.Odunze for 12 yards, TOUCHDOWN.') === 'C.Williams to R.Odunze, 12 yds', sd('C.Williams pass short right to R.Odunze for 12 yards, TOUCHDOWN.'));
  ok('Scoring chip, a suffix: "K.Walker III, 5 yds"', sd('Kenneth Walker III up the middle for 5 yards, TOUCHDOWN.') === 'K.Walker III, 5 yds', sd('Kenneth Walker III up the middle for 5 yards, TOUCHDOWN.'));

  /* Scoring lines for other games, one per kind of score (spec other-games). */
  const box2 = { boxscore: { players: [{ statistics: [{ athletes: ['C.Williams', 'R.Odunze', 'D.Swift', 'C.Santos', 'A.St. Brown', 'J.Goff', 'Mi.Wilson'].map(n => ({ athlete: { shortName: n } })) }] }] } };
  [['C.Santos 44 yard field goal is GOOD, Center-S.Daly, Holder-T.Taylor.', 'C.Santos, 44 yds'],
    ['J.Goff pass short right intended for A.St. Brown INTERCEPTED by C.Williams at DET 40. C.Williams to DET 20 for 20 yards (J.Goff).', 'Intercepted by C.Williams, 20 yd return'],
    ['J.Goff pass deep left INTERCEPTED by C.Williams at CHI 2. Touchback.', 'Intercepted by C.Williams'],
    ['J.Goff pass short left to A.St. Brown to DET 30 for 5 yards (R.Odunze). FUMBLES (R.Odunze), RECOVERED by CHI-D.Swift at DET 30. D.Swift for 30 yards, TOUCHDOWN.', 'Fumble recovered by D.Swift'],
    ['(Shotgun) C.Williams pass deep middle to Mi.Wilson for 33 yards, TOUCHDOWN.', 'C.Williams to Mi.Wilson, 33 yds'],
    ['(No Huddle, Shotgun) D.Swift up the middle for 1 yard, TOUCHDOWN.', 'D.Swift, 1 yd'],
    ['A.St. Brown 23 Yd pass from J.Goff (J.Bates Kick)', 'J.Goff to A.St. Brown, 23 yds'],
    ['D.Swift 4 Yd Run (C.Santos Kick)', 'D.Swift, 4 yds'],
    ['Josh Allen run for 1 yard, TOUCHDOWN.', 'Josh Allen run for 1 yd, TOUCHDOWN.'],
  ].forEach(([t, want]) => { const got = PlayText.scoreDetail({ text: t }, box2); ok('Scoring line: "' + want + '"', got === want, got); });

  /* The scoring-drive story under a replay: outcome and top players with their drive numbers (spec other-games). */
  const hdr = { competitions: [{ competitors: [{ homeAway: 'home', team: { id: '3', abbreviation: 'CHI', name: 'Bears' } }, { homeAway: 'away', team: { id: '8', abbreviation: 'DET', name: 'Lions' } }] }] };
  let seq = 0;
  const pl = (type, text, o) => Object.assign({ id: 'q' + (++seq), sequenceNumber: String(seq), type: { text: type }, text, start: { team: { id: '3' } }, period: { number: 2 }, clock: { displayValue: '3:40' } }, o || {});
  const story = (plays, team) => { const j = Object.assign({ header: hdr, drives: { previous: [{ id: 'd' + seq, team: { id: team || '3' }, start: { text: 'CHI 25' }, timeElapsed: { displayValue: '4:12' }, plays }] } }, box2);
    return JSON.stringify(scoreStory({ j, p: plays[plays.length - 1] })); };
  const def = { start: { team: { id: '8' } }, scoringPlay: true, homeScore: 6, awayScore: 0 };
  [['Touchdown drive', story([
      pl('Rush', 'Caleb Williams up the middle to CHI 35 for 10 yards (A.Hutchinson).', { statYardage: 10, homeScore: 0, awayScore: 0 }),
      pl('Pass Reception', '(Shotgun) C.Williams pass short right to R.Odunze to DET 45 for 20 yards (K.Joseph).', { statYardage: 20 }),
      pl('Pass Incompletion', 'C.Williams pass incomplete deep left to R.Odunze.', { statYardage: 0 }),
      pl('Sack', 'C.Williams sacked at DET 50 for -5 yards (A.Hutchinson).', { statYardage: -5 }),
      pl('Rush', 'D.Swift left end for no gain (K.Joseph).', { statYardage: 0 }),
      pl('Penalty', 'D.Swift left end for 8 yards. PENALTY on CHI-B.Jones, Offensive Holding, 10 yards, enforced at DET 50 - No Play.', { statYardage: -10 }),
      pl('Pass Reception', 'C.Williams pass short middle to D.Swift for no gain.', { statYardage: 0 }),
      pl('Rush', 'D.Swift right guard to DET 30 for 20 yards. PENALTY on DET-K.Joseph, Unnecessary Roughness, 15 yards, enforced at DET 30.', { statYardage: 35 }),
      pl('Timeout', 'Timeout #1 by DET at 03:51.', {}),
      pl('Passing Touchdown', 'Caleb Williams pass short left to Rome Odunze for 15 yards, TOUCHDOWN.', { statYardage: 15, scoringPlay: true, homeScore: 6, awayScore: 0 })]),
    '{"kind":"TD","outcome":"Touchdown · 9 plays, 75 yds, 4:12 · from CHI 25","stars":[{"n":"R.Odunze","s":"2 catches, 35 yds, TD"},{"n":"C.Williams","s":"3/4, 35 yds, 1 carry, 10 yds"},{"n":"D.Swift","s":"2 carries, 20 yds, 1 catch, 0 yds"}]}'],
    ['Field goal drive', story([pl('Rush', 'D.Swift up the middle for 4 yards.', { statYardage: 4, homeScore: 6, awayScore: 0 }), pl('Field Goal Good', 'C.Santos 44 yard field goal is GOOD, Center-S.Daly, Holder-T.Taylor.', { scoringPlay: true, homeScore: 9, awayScore: 0 })]),
      '{"kind":"FG","outcome":"Field goal · 2 plays, 4 yds, 4:12 · from CHI 25","stars":[{"n":"C.Santos","s":"44 yd FG"},{"n":"D.Swift","s":"1 carry, 4 yds"}]}'],
    ['Pick-six', story([pl('Pass Interception Return', 'J.Goff pass short right intended for A.St. Brown INTERCEPTED by C.Williams at DET 40. C.Williams for 40 yards, TOUCHDOWN.', def)], '8'),
      '{"kind":"DEF TD","outcome":"Pick-six on the Lions drive","stars":[{"n":"C.Williams","s":"INT, 40 yd return, TD"}]}'],
    ['Kickoff return touchdown', story([pl('Kickoff Return Touchdown', 'J.Bates kicks 65 yards from DET 35 to CHI 0. D.Swift for 100 yards, TOUCHDOWN.', def)], '8'),
      '{"kind":"TD","outcome":"Kickoff return TD","stars":[{"n":"D.Swift","s":"100 yd return, TD"}]}'],
    ['Fumble return touchdown', story([pl('Fumble Return Touchdown', 'J.Goff pass short left to A.St. Brown to DET 30 for 5 yards (R.Odunze). FUMBLES (R.Odunze), RECOVERED by CHI-D.Swift at DET 30. D.Swift for 30 yards, TOUCHDOWN.', def)], '8'),
      '{"kind":"DEF TD","outcome":"Fumble return TD on the Lions drive","stars":[{"n":"D.Swift","s":"Fumble recovery, 30 yd return, TD"}]}'],
  ].forEach(([name, got, want]) => ok('Scoring-drive story: ' + name, got === want, got));

  /* The info box's layout (DriveCore.boxLayout): which player cards show, and how the box gives up room. */
  const DC = DriveCore, measure = (font, text) => String(text).length * 6;   /* a fixed-width stand-in: 6 px a letter */
  const qb = { t: 'C.Williams', num: '18', id: '1', bg: '#0b162a', ink: '#fff' }, wr = { t: 'R.Odunze', num: '15', id: '2', bg: '#0b162a', ink: '#fff' };
  const callout = (l1, l2, extra) => Object.assign({ head: '1st & 10 at CHI 25', l1, l2: l2 || '', note: '', hls: [], badges: [qb, wr] }, extra || {});
  const cardsOf = lay => lay.cards.map(b => b.t).join(',');
  let lay = DC.boxLayout(callout('C.Williams pass short right'), 360, measure, true);
  ok('Info box, snap text: a player named only in the result gets no card yet (spoiler rule)', cardsOf(lay) === 'C.Williams', cardsOf(lay));
  lay = DC.boxLayout(callout('C.Williams pass short right to R.Odunze for 12 yards'), 360, measure, true);
  ok('Info box, result shown: both players get cards, in naming order', cardsOf(lay) === 'C.Williams,R.Odunze', cardsOf(lay));
  lay = DC.boxLayout(callout('C.Williams pass short right to R.Odunze for 12 yards'), 360, measure, false);
  ok('Info box without photos (players.js not loaded): no cards, the text gets the whole width', lay.cards.length === 0 && lay.slots === 0, lay.slots + ' slots');
  const short = DC.boxLayout(callout('C.Williams up the middle for 3 yards'), 360, measure, true);
  const long = DC.boxLayout(callout('C.Williams pass deep left to R.Odunze to DET 20 for 45 yards. Lateral to R.Odunze to DET 10 for no gain. FUMBLES, recovered by CHI at DET 12, and then the play goes on and on with more words than three lines can hold at all'), 360, measure, true);
  ok('Info box: a short play keeps room for 2 cards and the steady height', short.slots === 2 && short.rows.length <= 3, short.slots + ' slots, ' + short.rows.length + ' lines');
  ok('Info box: a long play gives up card room before the box grows, and nothing is cut', long.slots < 2 && long.bh > short.bh && long.rows.map(r => r.t).join(' ').indexOf('hold at all') > 0, long.slots + ' slots, ' + long.rows.length + ' lines');
  const short2 = DC.boxLayout(callout('C.Williams pass short right to R.Odunze for 12 yards'), 360, measure, true);
  ok('Info box: the box keeps one size from play to play (two different short plays, same height)', short2.bh === short.bh, short.bh + ' / ' + short2.bh);
  const te = { t: 'C.Kmet', num: '85', id: '9', bg: '#0b162a', ink: '#fff' };
  lay = DC.boxLayout(callout('C.Williams pass to R.Odunze, lateral to C.Kmet for 4 yards', '', { badges: [qb, wr, te] }), 360, measure, true);
  ok('Info box: three players named get three cards, in naming order (they overlap in the two-card room)', cardsOf(lay) === 'C.Williams,R.Odunze,C.Kmet' && lay.slots === 2, cardsOf(lay) + ', ' + lay.slots + ' slots');
  lay = DC.boxLayout(callout('C.Williams pass short right', '', { note: 'Challenge by DET: upheld' }), 360, measure, true);
  ok('Info box: a note gets a line of its own', lay.rows.length === 2 && lay.rows[1].note === true && lay.rows[1].t === 'Challenge by DET: upheld', JSON.stringify(lay.rows.map(r => r.t)));
  lay = DC.boxLayout(callout('Pass to A.St. Brown', '', { badges: [{ t: 'A.St. Brown', num: '14', id: '3', bg: '#0076b6', ink: '#fff' }] }), 60, measure, true);
  ok('Info box: a name with a space never splits from its number plate', lay.rows.some(r => r.t.indexOf('A.St. Brown') >= 0), JSON.stringify(lay.rows.map(r => r.t)));

  /* What each play is drawn with (DriveCore.drawPlan). */
  const kinds = plan => plan.pieces.map(x => x.kind).join(',');
  const row = o => Object.assign({ fs: 20, fe: 30, type: 'ground', dir: 1, color: '#0b162a' }, o);
  let dp = DC.drawPlan(row());
  ok('Drawing plan: a 10-yard run is a line and an arrowhead, ending at the end spot', kinds(dp) === 'line,cone' && dp.end === 30, kinds(dp) + ' · end ' + dp.end);
  dp = DC.drawPlan(row({ fe: 22 }));
  ok('Drawing plan: a 2-yard run is just its arrowhead', kinds(dp) === 'cone', kinds(dp));
  dp = DC.drawPlan(row({ type: 'inc', fe: 29 }));
  ok('Drawing plan: an incomplete pass is a dotted arc and an X where it fell', kinds(dp) === 'dots,cross' && dp.end === 29, kinds(dp) + ' · end ' + dp.end);
  dp = DC.drawPlan(row({ type: 'air', fe: 45, intAt: 40, retColor: '#8f1d1d' }));
  ok('Drawing plan: an interception is the pass, a red X, then the return (split after the X)', kinds(dp) === 'arc,cross,line,cone' && dp.intCross === 1 && dp.split === 2 && dp.pieces[2].col === '#8f1d1d', kinds(dp));
  dp = DC.drawPlan(row({ type: 'none' }));
  ok('Drawing plan: offsetting fouls draw nothing, the ball stays at the snap', kinds(dp) === '' && dp.end === 20, kinds(dp) + ' · end ' + dp.end);
  dp = DC.drawPlan(row({ fe: 25, prePlay: { type: 'air', len: 15 } }));
  ok('Drawing plan: a penalty keeps the snap before the flag as a ghost (replay only)', !!dp.ghost && dp.ghost.pieces.length > 0 && kinds(dp) === 'line,cone', dp.ghost ? kinds(dp.ghost) : 'no ghost');
  dp = DC.drawPlan(row({ fs: 105, fe: 130 }));
  ok('Drawing plan: spots past the end line are kept on the field', dp.end === 110, 'end ' + dp.end);
  /* Sounds (spec other-games: sounds only when live and only when on). A counting stand-in for the audio. */
  const made = { n: 0 }, fakeNode = () => ({ connect() {}, start() {}, stop() {}, frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, delayTime: { value: 0 }, Q: { value: 0 }, type: '' });
  const fakeAudio = { state: 'running', currentTime: 0, sampleRate: 8000, destination: {}, resume() {},
    createOscillator() { made.n++; return fakeNode(); }, createBufferSource() { made.n++; return fakeNode(); }, createGain: fakeNode, createDelay: fakeNode, createBiquadFilter: fakeNode,
    createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }) };
  const audioKeep = DG.audio, modeKeep = S.dongMode, soundsKeep = S.sounds; DG.audio = fakeAudio;
  const count = f => { made.n = 0; f(); return made.n; };
  S.dongMode = 'sound'; const chimeOn = count(dongChime);
  S.dongMode = 'silent'; const chimeOff = count(dongChime);
  ok('Score chime plays with alert sounds on, and not with them off', chimeOn > 0 && chimeOff === 0, chimeOn + ' / ' + chimeOff);
  S.sounds = true; const doinkOn = count(doinkSound);
  S.sounds = false; const doinkOff = count(doinkSound);
  ok('Doink plays with Sounds on, and not with Sounds off', doinkOn > 0 && doinkOff === 0, doinkOn + ' / ' + doinkOff);
  DG.audio = audioKeep; S.dongMode = modeKeep; S.sounds = soundsKeep;

  return out;
}

/* Player photos (spec player-photos): silhouettes, the open roster data, preload order, kept on the phone. */
async function photoChecks() {
  const out = [], ok = (name, pass, detail) => out.push([name, !!pass, detail || '']);
  const got = [], fetch0 = window.fetch;
  window.fetch = function (u, o) { if (/static\.www\.nfl\.com/.test(String(u))) got.push(String(u)); return fetch0.apply(this, arguments); };
  await new Promise(r => Players.ready(r));
  const roster = await (await fetch0('players.json')).json(), P = roster.players;
  ok('Photos come from the open nflverse roster data', roster.source === 'nflverse' && Object.keys(P).length > 1000, roster.source + ', ' + Object.keys(P).length + ' players');
  const sil = Players.face(null), noImg = Players.face({ name: 'Test Player', num: '7' });
  ok('No photo: a silhouette with the number plate', /pf-none/.test(sil) && /pf-sil/.test(sil) && /pf-none/.test(noImg) && />7</.test(noImg));
  const id = Object.keys(P).find(k => P[k].img && P[k].st === 'ACT'), f = Players.face(Players.byId(id));
  const host = (f.match(/(?:src|data-pf)="(https?:\/\/[^/"]+)/) || [])[1] || '';
  ok('Photos load from the NFL image server named in the roster data, at one size', host === 'https://static.www.nfl.com' && /w_160,h_160/.test(f), host);
  const RANK = { QB: 0, RB: 0, WR: 0, TE: 0, FB: 0, K: 1, DL: 2, LB: 2, DB: 2, OL: 3, P: 4, LS: 4 }, posOf = {};
  Object.keys(P).forEach(k => { const m = String(P[k].img || '').split('/').pop(); if (m) posOf[m] = P[k].pos; });
  got.length = 0; Players.warm(['LAR']); await new Promise(r => setTimeout(r, 1500));
  const ranks = got.map(u => { const r = RANK[posOf[u.split('/').pop()]]; return r == null ? 5 : r; });
  const sorted = ranks.every((r, i) => !i || r >= ranks[i - 1]);
  ok('Preloading fetches skill players first, then kickers, defence, line, punters and snappers', got.length >= 8 && sorted, got.length + ' fetched, ranks ' + ranks.slice(0, 20).join(''));
  const c = window.caches && await caches.open('db-players-v1'), hit = c && await c.match('players.json');
  ok('The roster is kept on the phone (Cache Storage)', !!hit);
  window.fetch = fetch0;
  return out;
}

/* The score header, the feed banner and red drive results (spec scoreboard-and-game-list, drive-card). */
function headerChecks() {
  const out = [], ok = (name, pass, detail) => out.push([name, !!pass, detail == null ? '' : String(detail)]);
  const P = (a, h) => ({ awayScore: a, homeScore: h }), sc = (plays, last) => JSON.stringify(shownScore(plays, last));
  ok('Score: a newest play sent as 0-0 or without a score never resets it', sc([P(3, 0), P(3, 7), P(0, 0)], 2) === '{"a":3,"h":7}' && sc([P(3, 7), {}], 1) === '{"a":3,"h":7}', sc([P(3, 7), {}], 1));
  ok('Score: plays not shown yet do not count', sc([P(3, 0), P(3, 7)], 0) === '{"a":3,"h":0}' && sc([P(3, 0)], -1) === 'null', sc([P(3, 0), P(3, 7)], 0));
  const lose = () => ['away', 'home'].filter(k => document.getElementById(k + 'Box').classList.contains('lose')).join();
  const at = (a, h, over) => { finalPlates({ a, h }, over); return lose(); };
  ok('Final: only the losing plate steps back, not in a tie and not before the end shows', at(14, 21, true) === 'away' && at(21, 14, true) === 'home' && at(20, 20, true) === '' && at(14, 21, false) === '');
  finalPlates(null, false);
  const tl = Date.prototype.toLocaleTimeString; Date.prototype.toLocaleTimeString = function (l, o) { return tl.call(this, 'en-US', o); };
  const kick = kickText(new Date(2026, 11, 27, 19, 25).toISOString()); Date.prototype.toLocaleTimeString = tl;
  ok('Ticker kickoff times are in 24 h, also on a phone set to 12 h', kick === '19:25', kick);
  const red = l => TURNOVER_RES.test(l);
  ok('Red drive results: only when the ball changed hands', ['Interception', 'Fumble', 'Downs', 'Missed FG', 'Blocked FG', 'Blocked punt'].every(red) && !['Punt', 'Touchdown', 'Field goal', 'End of half', 'End of game', 'Safety', 'Pick-six', 'Fumble return TD', ''].some(red));
  const keep = [S.err, S.state, S.lastOk, STALE_BACK_AT], st = document.createElement('p'), now = Date.now();
  const stale = (age, back, o) => { o = o || {}; S.err = o.err || ''; S.state = o.state || 'in'; S.lastOk = now - age * 1000; STALE_BACK_AT = now - back * 1000; st.textContent = ''; return staleBanner(st, !!o.over, now); };
  ok('Feed banner: after more than 90 s without data in a live game', stale(120, 999) && st.textContent === 'No answer from ESPN for 2 min' && !stale(90, 999) && stale(91, 999), st.textContent);
  ok('Feed banner: not right after the phone is unlocked, before kickoff, after the end, or on top of an error', !stale(600, 10) && !stale(600, 999, { state: 'pre' }) && !stale(600, 999, { over: true }) && !stale(600, 999, { err: 'x' }));
  const was = [S.view, S.sum], row = document.getElementById('statusrow'); S.err = ''; S.view = 'game'; S.sum = null; row.classList.add('stale'); render();
  ok('Feed banner: gone while another game is loading', !row.classList.contains('stale')); [S.view, S.sum] = was;
  [S.err, S.state, S.lastOk, STALE_BACK_AT] = keep; document.getElementById('statusrow').classList.remove('stale');
  return out;
}

(async () => {
  const b = await B.launch(), pg = await B.open(b);
  await pg.goto(B.pageUrl(SUB));
  let res;
  try {
    await pg.waitForFunction(() => typeof badgesFor === 'function' && typeof endOf === 'function' && typeof driveState === 'function' && !!window.DriveCore, null, { timeout: 30000 });
    res = (await pg.evaluate(checks)).concat(await pg.evaluate(headerChecks)).concat(await pg.evaluate(photoChecks));
  } catch (e) { res = [['Rules check ran', false, String(e.message).slice(0, 200)]]; }
  await b.close();
  process.exitCode = B.report('rules', res, pg.errors, SUB) ? 1 : 0;
})();
