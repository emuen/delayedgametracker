#!/bin/sh
# Lists every bug, risk or tidy finding still marked "Outcome: open" in the full reviews of existing code
# (openspec/maintenance/review-*.md). Craft findings don't count: they live in the maintenance backlog.
# Exit code 1 if any is open. Used by golive.sh (listed) and finish.sh (refuses to go live).
cd "$(dirname "$0")/.."
awk '
  FNR==1 { t=""; s="" }
  /^### /         { t=$0 }
  /^- Severity: / { s=$3 }
  /^- Outcome: open/ && s!="craft" { print FILENAME ": " t " (" s ")"; n++ }
  END { exit n>0 }
' openspec/maintenance/review-*.md
