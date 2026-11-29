#!/usr/bin/env python3
"""Move every open craft finding from a review record into openspec/maintenance/backlog.md.
Usage: python3 scripts/backlog.py <review.md> [<source label>]
Each moved finding's outcome becomes "backlog M-NNN". Other findings are left alone.
Stops with an error (and changes nothing) if backlog.md has no "## Done" heading to add them before."""
import re, sys, os
rev = sys.argv[1]; src = sys.argv[2] if len(sys.argv) > 2 else os.path.relpath(rev)
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
bl = os.path.join(root, 'openspec', 'maintenance', 'backlog.md')
text, back = open(rev).read(), open(bl).read()
nums = [int(n) for n in re.findall(r'^### M-(\d+)', back, re.M)]
nxt = max(nums, default=0) + 1
parts = re.split(r'(?m)^(?=### )', text)

def body(p):
    """Every field of the finding except Severity and Outcome, with lines that continue a field kept."""
    out, keep = [], False
    for l in p.splitlines()[1:]:
        if l.startswith('- '):
            keep = not l.startswith(('- Outcome', '- Severity'))
        elif not l.strip() or l.startswith('#'):
            keep = keep and bool(l.strip())   # a blank line or a heading ends the field
            continue
        if keep:
            out.append(l)
    return '\n'.join(out)

items, moved = [], 0
for i, p in enumerate(parts):
    if not p.startswith('### ') or not re.search(r'^- Severity: craft', p, re.M) or not re.search(r'^- Outcome: open', p, re.M):
        continue
    title = p.splitlines()[0][4:].split('. ', 1)[-1]
    mid = 'M-%03d' % nxt; nxt += 1
    items.append('### %s %s\n%s\n- From: %s\n' % (mid, title, body(p), src))
    parts[i] = re.sub(r'(?m)^- Outcome: open', '- Outcome: backlog ' + mid, p)
    moved += 1
if moved:
    if '\n## Done' not in back: sys.exit('backlog.md has no "## Done" heading; nothing moved')
    back = back.replace('\n## Done', '\n' + '\n'.join(items) + '\n## Done', 1)
    open(bl, 'w').write(back); open(rev, 'w').write(''.join(parts))
print('%d craft finding(s) moved to the maintenance backlog' % moved)
