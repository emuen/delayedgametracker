/* The harness: one way in for sessions, GitHub and the owner's agents. Everything about this project is in
   harness.json; everything in this folder comes from the foundation repo and is never edited here.

   node harness/run.js start                  session start: tools, branch, what's pending
   node harness/run.js check [name ...]       the project's checks (all, or the ones named)
   node harness/run.js golive                 every check, strictly, and what the owner has to confirm
   node harness/run.js finish <change>        last step of going live: refuses if anything is missing, then opens the pull request
   node harness/run.js undo [--dry]           take the last release back out of production
   node harness/run.js upkeep [--gate|--remind]
   node harness/run.js drill [file ...]       plant small bugs and see whether the tests notice */
"use strict";
const COMMANDS = { start: './start.js', check: './check.js', golive: './golive.js', finish: './finish.js', undo: './undo.js', upkeep: './upkeep.js', drill: './drill.js', 'build-site': './build-site.js' };
if (!require('fs').existsSync(__dirname + '/build-site.js')) delete COMMANDS['build-site'];   // only with the "pages" option
const [name, ...args] = process.argv.slice(2);
if (!Object.hasOwn(COMMANDS, name || '')) { console.log('Usage: node harness/run.js ' + Object.keys(COMMANDS).join(' | ')); process.exit(name ? 1 : 0); }
Promise.resolve().then(() => require(COMMANDS[name]).main(args)).then(code => { process.exitCode = code || 0; })
  .catch(e => { console.error(e.stop ? 'Stopped: ' + e.message : e); process.exitCode = 1; });
