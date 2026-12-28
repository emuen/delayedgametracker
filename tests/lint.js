/* Lint check: house rules for how the code is written and wired together. Two parts:

   1. ESLint (a spell-checker for code) with a short list of rules: leftovers (unused names, unreachable
      code), likely mistakes (a key or case written twice, a name redeclared), anything written to the console
      outside monitor.js (use Monitor.fail, which writes it there and tells the owner through Sentry), and size limits:
      a file over 600 lines, a function over 80 lines, too many branches in one function, deep nesting.
   2. Wiring: which page script uses names from which other one. The scripts share one global scope, so
      any file can reach into any other; this keeps the wiring from growing by accident. Every link is
      listed in tests/lint/wiring.json. A NEW link fails until it has earned its place: then run
      --accept and say in the running note why the link is needed.

   3. Pure logic: delay.js, playtext.js, teams.js and feed.js decide and read; they never touch the page (no
      document, localStorage, alerts). That keeps them testable on their own (tests/unit.js).
   4. Outside addresses: the page and its scripts may only load from the hosts in OUTSIDE below. A new
      outside service (a library, a font, an API) has to earn its place: add it there with a word on why,
      and say so in the running note.

   Old problems are listed in tests/lint/known.json and don't fail the check; any NEW problem fails it.
   delay.js and playtext.js must have no ESLint problems at all.

   node tests/lint.js            check (exit code 1 on any new problem or new link)
   node tests/lint.js --accept   save today's problems and links as the known lists
   About 5 s, no browser, no server. Needs ESLint 10 and TypeScript 6 (GitHub installs them). */
const fs = require('fs'), path = require('path');
const C = require('./codebase.js');
const KNOWN = path.join(__dirname, 'lint', 'known.json');
const WIRING = path.join(__dirname, 'lint', 'wiring.json');
const MUST_BE_CLEAN = ['delay.js', 'playtext.js'];
const PURE = ['delay.js', 'playtext.js', 'feed.js', 'teams.js'];
const OUTSIDE = {
  'site.api.espn.com': 'ESPN feed (scoreboard, game summaries)',
  'site.web.api.espn.com': 'ESPN feed (pregame, standings, league stats)',
  'sports.core.api.espn.com': 'ESPN league leaders (pregame: key players\' rank in the league)',
  'a.espncdn.com': 'ESPN team logos',
  'static.www.nfl.com': 'player photos',
  'cdnjs.cloudflare.com': 'three.js for the 3D chart',
  'www.gstatic.com': 'Firebase for the GameDay chat',
  'fonts.googleapis.com': 'the two page fonts',
  'fonts.gstatic.com': 'the two page fonts (files)',
  'ingest.de.sentry.io': 'error reports (Sentry)'
};
const PURE_RULES = {
  'no-restricted-globals': ['error', ...['document', 'localStorage', 'sessionStorage', 'alert', 'confirm', 'prompt', 'navigator', 'location', 'history'].map(name => ({ name, message: 'pure logic never touches the page; pass the value in instead' }))],
  'no-restricted-properties': ['error', ...['document', 'localStorage', 'location', 'navigator'].map(property => ({ object: 'window', property, message: 'pure logic never touches the page; pass the value in instead' }))]
};

const RULES = {
  /* leftovers and likely mistakes */
  'no-unused-vars': ['error', { vars: 'local', args: 'none', caughtErrors: 'none' }],   /* top-level names are used by other files */
  'no-unreachable': 'error', 'no-dupe-keys': 'error', 'no-duplicate-case': 'error', 'no-dupe-else-if': 'error',
  'no-redeclare': 'error', 'no-self-assign': 'error', 'no-func-assign': 'error', 'no-fallthrough': 'error',
  'no-unsafe-finally': 'error', 'no-unsafe-negation': 'error', 'no-sparse-arrays': 'error', 'use-isnan': 'error',
  'valid-typeof': 'error', 'no-constant-condition': ['error', { checkLoops: false }], 'no-empty': ['error', { allowEmptyCatch: true }],
  'no-debugger': 'error', 'no-console': 'error',
  /* size: code that is hard for the next agent to read whole */
  'max-lines': ['error', { max: 600, skipBlankLines: true, skipComments: true }],
  'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
  complexity: ['error', 30],
  'max-depth': ['error', 5]
};

/* Which other page scripts each file uses, by name: { file: { otherFile: [names] } }. Only real top-level
   declarations count (var, let, const, function, class), not properties set on window. */
function wiring(files) {
  const ts = C.typescript(), program = C.program(ts, files), checker = program.getTypeChecker();
  const topLevel = d => (ts.isVariableDeclaration(d) && ts.isSourceFile(d.parent.parent.parent)) || (ts.isFunctionDeclaration(d) && ts.isSourceFile(d.parent)) || (ts.isClassDeclaration(d) && ts.isSourceFile(d.parent));
  const out = {};
  files.forEach(f => {
    const uses = {};
    (function walk(n) {
      if (ts.isIdentifier(n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) {
        const s = checker.getSymbolAtLocation(n);
        (s && s.declarations || []).forEach(d => {
          const df = path.relative(C.ROOT, d.getSourceFile().fileName);
          if (df !== f && files.includes(df) && topLevel(d)) (uses[df] = uses[df] || new Set()).add(n.text);
        });
      }
      ts.forEachChild(n, walk);
    })(program.getSourceFile(path.join(C.ROOT, f)));
    out[f] = {}; Object.keys(uses).sort().forEach(k => { out[f][k] = [...uses[k]].sort(); });
  });
  return out;
}

(async () => {
  const files = C.pageScripts();
  const { ESLint } = C.eslint();
  const lint = new ESLint({ cwd: C.ROOT, overrideConfigFile: true, overrideConfig: [{ files: ['**/*.js'], languageOptions: { ecmaVersion: 2022, sourceType: 'script' }, rules: RULES }, { files: PURE, rules: PURE_RULES }, { files: ['monitor.js'], rules: { 'no-console': 'off' } }] });
  const found = [];
  (await lint.lintFiles(files)).forEach(r => r.messages.forEach(m => {
    const file = path.relative(C.ROOT, r.filePath);
    /* The key leaves out line numbers and sizes, so moving code or a file growing a little isn't new. */
    found.push({ key: file + ' · ' + (m.ruleId || 'syntax') + ' · ' + m.message.replace(/\d+/g, '#'), where: file + ':' + m.line, msg: m.message + ' (' + (m.ruleId || 'syntax') + ')', file });
  }));
  const links = wiring(files);
  /* Outside addresses in the page scripts and index.html (Sentry's own bundle is left out). */
  files.concat('index.html').forEach(f => fs.readFileSync(path.join(C.ROOT, f), 'utf8').split('\n').forEach((l, i) => {
    for (const m of l.matchAll(/https?:\/\/(?:[^\/@\s"'`]+@)?([a-z0-9.-]+)/gi)) {
      const host = m[1].toLowerCase(), ok = Object.keys(OUTSIDE).some(h => host === h || host.endsWith('.' + h));
      if (!ok && !/^(localhost|127\.0\.0\.1)$/.test(host)) found.push({ key: f + ' · outside · ' + host, where: f + ':' + (i + 1), msg: 'outside address not in the allowed list: ' + host + ' (add it to OUTSIDE in tests/lint.js with a reason, if it has earned its place)', file: f });
    }
  }));

  if (process.argv.includes('--accept')) {
    const dirty = found.filter(p => MUST_BE_CLEAN.includes(p.file));
    if (dirty.length) { console.error('Not saved: ' + MUST_BE_CLEAN.join(' and ') + ' must have no problems.'); dirty.forEach(p => console.error('  ' + p.where + '  ' + p.msg)); process.exit(1); }
    fs.mkdirSync(path.dirname(KNOWN), { recursive: true });
    C.writeKnown(KNOWN, found);
    const list = {}; Object.keys(links).sort().forEach(f => { list[f] = Object.keys(links[f]); });
    fs.writeFileSync(WIRING, JSON.stringify(list, null, 1) + '\n');
    console.log('Saved ' + found.length + ' known problems and ' + Object.values(list).reduce((n, l) => n + l.length, 0) + ' links between files');
    process.exit(0);
  }

  const { fresh, fixed } = C.compare(found, C.readKnown(KNOWN), MUST_BE_CLEAN);
  fresh.forEach(p => console.log('FAIL ' + p.where + '  ' + p.msg));
  const allowed = fs.existsSync(WIRING) ? JSON.parse(fs.readFileSync(WIRING, 'utf8')) : {};
  let newLinks = 0, gone = 0;
  Object.keys(links).forEach(f => Object.keys(links[f]).forEach(g => {
    if ((allowed[f] || []).includes(g)) return;
    newLinks++;
    console.log('FAIL new link: ' + f + ' now uses ' + g + ' (' + links[f][g].join(', ') + '). If it has earned its place, run --accept and say why in the running note.');
  }));
  Object.keys(allowed).forEach(f => (allowed[f] || []).forEach(g => { if (!links[f] || !links[f][g]) gone++; }));
  if (fixed || gone) console.log('Good: ' + fixed + ' known problem(s) fixed, ' + gone + ' link(s) gone. Run node tests/lint.js --accept to shrink the known lists.');
  const total = Object.values(links).reduce((n, l) => n + Object.keys(l).length, 0);
  console.log('\n' + files.length + ' scripts · ' + fresh.length + ' new problems · ' + (found.length - fresh.length) + ' known · ' + newLinks + ' new links · ' + total + ' links');
  process.exitCode = fresh.length || newLinks ? 1 : 0;
})();
