/* Every rule in an open spec change must have been thought through first (harness/guide/new-behaviour.md): an entry in the
   change's thinking.md that names it, lists its edge cases and says when the owner approved it. Runs with the harness
   check after every push, and again in finish. */
"use strict";
const fs = require('fs'), path = require('path');
const L = require('./lib.js');
const same = t => t.replace(/[`"]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

/* The rules a spec delta adds, changes or removes. */
function rulesIn(delta) {
  return delta.split(/^(?=## (?!#))/m).filter(p => /^## (ADDED|MODIFIED|REMOVED) /.test(p))
    .flatMap(p => [...p.matchAll(/^### Requirement: *(.+)$/gm)].map(m => m[1].trim()));
}
/* The entries of a thinking.md: [{title, rules, edges, approved}]. A field runs until the next "- Word:" line. */
function entries(text) {
  return text.split(/^(?=### )/m).filter(p => p.startsWith('### ')).map(p => {
    const body = p.split(/^## (?!#)/m)[0], field = k => ((new RegExp('^- ' + k + ':([\\s\\S]*?)(?=^- [A-Z][\\w ]*:|(?![\\s\\S]))', 'm').exec(body) || [])[1] || '').trim();
    return { title: p.split('\n')[0].slice(4).trim(), rules: field('Rules').split(/;|\n/).map(r => same(r.replace(/^\s*- /, ''))).filter(Boolean), edges: field('Edge cases'), approved: field('Approved') };
  });
}
/* What is missing, in words. Pure: the rules and the text of thinking.md in, a list out. */
function missing(rules, text) {
  const list = entries(text), out = [];
  [...new Set(rules)].filter(r => !list.some(e => e.rules.includes(same(r)))).forEach(r => out.push('the rule "' + r + '" has not been thought through'));
  list.forEach(e => {
    if (!/\w/.test(e.edges)) out.push('"' + e.title + '" lists no edge cases');
    if (!/\d{4}-\d\d-\d\d/.test(e.approved)) out.push('"' + e.title + '" does not say when the owner approved it');
  });
  return out;
}
function problems(root) {
  const home = path.join(root || L.ROOT, 'openspec/changes'); let names = [];
  try { names = fs.readdirSync(home).filter(n => n !== 'archive' && fs.statSync(path.join(home, n)).isDirectory()); } catch (e) { /* no changes yet */ }
  return names.flatMap(n => {
    let areas = []; try { areas = fs.readdirSync(path.join(home, n, 'specs')); } catch (e) { /* no spec in it yet */ }
    const rules = areas.flatMap(a => rulesIn(L.read(path.join(n, 'specs', a, 'spec.md'), home)));
    return missing(rules, L.read(path.join(n, 'thinking.md'), home)).map(t => 'openspec/changes/' + n + ': ' + t + ' (harness/guide/new-behaviour.md)');
  });
}
module.exports = { rulesIn, entries, missing, problems };
