/* The harness checks itself, first in every run: the shared files are untouched, the settings make sense, the guide
   is short and points at things that exist, and every rule in an open spec change was thought through. Returns a list of problems in words. */
"use strict";
const fs = require('fs'), path = require('path');
const L = require('./lib.js'), T = require('./thinking.js');
const words = t => t.split(/\s+/).filter(Boolean).length;

function problems(root) {
  root = root || L.ROOT;
  const out = [];
  let c; try { c = L.config(root); } catch (e) { return [e.message]; }
  out.push(...L.configProblems(c));
  let lock; try { lock = JSON.parse(L.read('harness/lock.json', root)); } catch (e) { return out.concat('harness/lock.json is missing: install the harness again from foundation'); }
  Object.entries(lock.files).forEach(([f, sum]) => {
    const t = L.read(f, root);
    if (!t) out.push(f + ' is missing: it belongs to the harness');
    else if (L.hash(t) !== sum) out.push(f + ' was changed here. Shared files are changed in foundation, then brought in with an update');
  });
  const guide = L.read('CLAUDE.md', root);
  if (!guide) out.push('CLAUDE.md is missing');
  if (words(guide) > c.limits.guideWords) out.push('CLAUDE.md has ' + words(guide) + ' words, the limit is ' + c.limits.guideWords + ': move detail to guide/');
  const extra = L.read('guide/review.md', root);
  if (!extra) out.push('guide/review.md is missing: what the reviewer must know about this project');
  if (words(extra) > c.limits.reviewerWords) out.push('guide/review.md has ' + words(extra) + ' words, the limit is ' + c.limits.reviewerWords);
  const named = new Set(guide.match(/(?:harness\/)?guide\/[\w-]+\.md/g) || []);
  named.forEach(f => { if (!fs.existsSync(path.join(root, f))) out.push('CLAUDE.md points to ' + f + ', which does not exist'); });
  let own = []; try { own = fs.readdirSync(path.join(root, 'guide')).filter(f => f.endsWith('.md')); } catch (e) { /* said above */ }
  own.forEach(f => { if (!named.has('guide/' + f)) out.push('guide/' + f + ' is not mentioned in CLAUDE.md, so nobody will read it'); });
  if (/FILL-IN/.test(guide + extra + JSON.stringify(c))) out.push('there is still a FILL-IN in CLAUDE.md, guide/review.md or harness.json');
  out.push(...T.problems(root));
  return out;
}
module.exports = { problems };
