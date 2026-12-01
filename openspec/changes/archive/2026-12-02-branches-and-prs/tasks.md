# Tasks

Each slice leaves the live page, beta and lab working, so the work can stop after any slice.

- [x] 1. Write this plan (30 Nov)
- [x] 2. Create the `beta` branch from main (beta/ folder content = root content today, so nothing is lost). Nothing published changes yet.
- [x] 3. Add `.github/workflows/pages.yml` (build main + beta + lab branches into one site; root URLs for shared files) with only `workflow_dispatch`, test it as a dry run that uploads an artifact, not a deploy. Live site still from main as today.
- [x] 4. (Already true: `rootUrl` picks "../" by path; titles are stamped by `scripts/build-site.sh`, checked locally 30 Nov: delay and rules checks pass on the built /beta/.) Make the code load shared files the same way from every environment (`rootUrl` in core.js) and the tab title come from the environment the workflow stamps in, not from copy scripts.
- [x] 5. Checks workflow already runs on every branch push and on pull requests; the folder-based beta/lab steps go at the switch-over (step 6), since the folders still exist until then. Publish dry run passed on GitHub 30 Nov.
- [x] 6. (Done 1 Dec: owner switched Pages to GitHub Actions; folders and copy scripts removed; publish from branches verified.) Switch-over (one session, owner present): first reset the beta branch to main plus anything still in the beta/ folder (beta work keeps using the folders until now); owner switches Pages source to GitHub Actions; deploy; check the three links on the phone; then delete beta/, lab/ and the copy scripts (beta.sh, from-beta.sh, lab.sh); golive.sh / finish.sh work on the beta branch and open the pull request.
- [x] 6b. (1 Dec) Rosters and crews moved to a `data` branch only the bots write; publishing reads them from there, so nothing writes to main except pull requests.
- [x] 7. (2 Dec) Owner protected main with a ruleset; a direct push was refused (GH013); first pull requests (#2, #3) merged. Owner protects main (rule above). Test with a harmless pull request.
- [x] 8. (Done 1 Dec, except archiving: archive after step 7.) Rewrite CLAUDE.md (environments, workflow, hotfix) and the environments-and-release spec delta; validate; archive this change.
