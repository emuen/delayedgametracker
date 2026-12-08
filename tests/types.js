/* Type check: TypeScript's checker reads the page's plain JavaScript (no build step, nothing changes in
   the published files) and flags mistakes before the page runs: a name no script declares, a function or
   property that doesn't exist on a known object (a typo, or a caller missed when something was renamed),
   the wrong kind of value passed to a function. Settings: tsconfig.json. Names from outside the page's
   scripts (three.js, Firebase): tests/types/globals.d.ts.

   Old problems are listed in tests/types-baseline.json ("known problems") and don't fail the check;
   any NEW problem fails it. Fixing a known problem is good: run with --accept to shrink the list.
   delay.js and playtext.js (the spoiler rule and play-text reading) must have no problems at all.

   node tests/types.js            check (exit code 1 on any new problem)
   node tests/types.js --accept   save today's problems as the known list (to shrink it; a new entry only
                                  when it is a false alarm, said so in the running note)
   About 3 s, no browser, no server. Needs TypeScript 6 (GitHub installs it). */
const path = require('path');
const C = require('./codebase.js');
const BASELINE = path.join(__dirname, 'types-baseline.json');
const MUST_BE_CLEAN = ['delay.js', 'playtext.js'];

const ts = C.typescript(), files = C.pageScripts(), program = C.program(ts, files);

/* noImplicitAny is on only because, in plain JavaScript, TypeScript checks property names on known objects
   only then; its own complaints (codes 7000-7999: "implicitly has an 'any' type") are left out. */
const found = ts.getPreEmitDiagnostics(program).filter(d => d.code < 7000 || d.code > 7999).map(d => {
  const file = d.file ? path.relative(C.ROOT, d.file.fileName) : '(settings)';
  const line = d.file ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : 0;
  const msg = ts.flattenDiagnosticMessageText(d.messageText, ' ').replace(/\s+/g, ' ');
  /* The key leaves out the line number (moving code isn't a new problem) and long type descriptions
     (they change whenever an object gains a property). */
  const short = msg.replace(/ on type .*$/, '').replace(/type '[^']*'/g, 'type …');
  return { key: file + ' · TS' + d.code + ' · ' + short, where: file + ':' + line, msg: msg.length > 160 ? msg.slice(0, 157) + '…' : msg, file };
});

if (process.argv.includes('--accept')) {
  const dirty = found.filter(p => MUST_BE_CLEAN.includes(p.file));
  if (dirty.length) { console.error('Not saved: ' + MUST_BE_CLEAN.join(' and ') + ' must have no problems.'); dirty.forEach(p => console.error('  ' + p.where + '  ' + p.msg)); process.exit(1); }
  C.writeKnown(BASELINE, found);
  console.log('Saved ' + found.length + ' known problems to tests/types-baseline.json');
  process.exit(0);
}

const { fresh, fixed } = C.compare(found, C.readKnown(BASELINE), MUST_BE_CLEAN);
fresh.forEach(p => console.log('FAIL ' + p.where + '  ' + p.msg));
if (fixed) console.log('Good: ' + fixed + ' known problem(s) fixed. Run node tests/types.js --accept to shrink the known list.');
console.log('\n' + files.length + ' scripts · ' + fresh.length + ' new problems · ' + (found.length - fresh.length) + ' known');
process.exitCode = fresh.length ? 1 : 0;
