/* Files check: every script loads (syntax), and the shared data files are readable. (under 3 s, no browser)
   players.json and crews.json here are the checks' fixed sample; ranks.json stays the empty one (season 0), because the
   live ones are on the data branch. */
"use strict";
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), bad = [];
const scripts = ['', 'tests', 'scripts', 'harness'].flatMap(d => fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.js')).map(f => path.join(d, f)));
scripts.forEach(f => { const r = cp.spawnSync(process.execPath, ['--check', path.join(ROOT, f)], { encoding: 'utf8' }); if (r.status) bad.push(f + ' does not load: ' + r.stderr); });
const data = (f, ok, why) => { try { if (!ok(JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')))) bad.push(f + ' ' + why); } catch (e) { bad.push(f + ' is not readable: ' + e.message); } };
data('players.json', d => Object.keys(d.players).length >= 1700, 'looks incomplete');
data('crews.json', () => true, '');
data('ranks.json', d => d.season === 0, 'must stay the empty sample (season 0)');
bad.forEach(b => console.log('FAIL ' + b));
console.log(scripts.length + ' scripts and 3 data files · ' + bad.length + ' failed');
process.exitCode = bad.length ? 1 : 0;
