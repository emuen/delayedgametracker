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
  const sd = t => scoreDetail({ text: t }, box);
  ok('Scoring chip, full names: "C.Williams to R.Odunze, 12 yds"', sd('Caleb Williams pass short right to Rome Odunze for 12 yards, TOUCHDOWN.') === 'C.Williams to R.Odunze, 12 yds', sd('Caleb Williams pass short right to Rome Odunze for 12 yards, TOUCHDOWN.'));
  ok('Scoring chip, short names still work', sd('C.Williams pass short right to R.Odunze for 12 yards, TOUCHDOWN.') === 'C.Williams to R.Odunze, 12 yds', sd('C.Williams pass short right to R.Odunze for 12 yards, TOUCHDOWN.'));
  ok('Scoring chip, a suffix: "K.Walker III, 5 yds"', sd('Kenneth Walker III up the middle for 5 yards, TOUCHDOWN.') === 'K.Walker III, 5 yds', sd('Kenneth Walker III up the middle for 5 yards, TOUCHDOWN.'));
  return out;
}

(async () => {
  const b = await B.launch(), pg = await B.open(b);
  await pg.goto(B.pageUrl(SUB));
  let res;
  try {
    await pg.waitForFunction(() => typeof badgesFor === 'function' && typeof endOf === 'function' && typeof driveState === 'function', null, { timeout: 30000 });
    res = await pg.evaluate(checks);
  } catch (e) { res = [['Rules check ran', false, String(e.message).slice(0, 200)]]; }
  await b.close();
  process.exitCode = B.report('rules', res, pg.errors, SUB) ? 1 : 0;
})();
