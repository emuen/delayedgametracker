/* Game-day watcher, page part (spec: environments-and-release): opens the production page on a game that is
   under way, at phone size, and checks it starts and runs without errors.
   ESPN turns away browsers on GitHub's machines (403, seen Dec 2026), so this can't check that the page keeps up
   with the feed. That is reported from the phones themselves (monitor.js: "feed-failing", "feed-stalled"), and
   the feed's format is checked by scripts/espn-shape.js. Being turned away here is noted, not counted as a failure.
   node scripts/watch-page.js <event id> [address]     (address: default production)
   Run by .github/workflows/watch.yml only while a game is live. Needs playwright with chromium.
   Exits with code 1 if the page doesn't open the game or has a page error. */
"use strict";
const { chromium } = require('playwright');
const id = process.argv[2], base = process.argv[3] || 'https://emuen.github.io/delayedgametracker/';
const WATCH_MS = 20000;   /* long enough to start up and try the feed a few times */

(async () => {
  if (!id) { console.log('usage: watch-page.js <event id> [address]'); process.exit(2); }
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 390, height: 800 }, hasTouch: true });
  /* The watcher is a check, and checks never report (spec: Production problems reach the owner): its own run's
     errors are counted here, so Sentry's code and its reports are turned away. */
  await pg.route(/vendor-sentry\.js|ingest\.([a-z]+\.)?sentry\.io/, r => r.abort());
  const errors = [], failed = [];
  pg.on('pageerror', e => errors.push(String(e.message).split('\n')[0]));
  pg.on('requestfailed', r => { if (/espn\.com/.test(r.url())) failed.push(r.failure().errorText); });
  await pg.goto(base + '#g-' + id, { waitUntil: 'load' });
  await pg.waitForTimeout(WATCH_MS);
  const s = await pg.evaluate(() => ({ view: S.view, err: S.err, received: Object.keys(S.seen).length, title: document.title }));
  await b.close();
  const res = [
    ['The game view opened', s.view === 'game', s.view],
    ['No page errors', !errors.length, errors.slice(0, 3).join(' | ')],
  ];
  let fail = 0;
  res.forEach(([n, ok, d]) => { if (!ok) fail++; console.log((ok ? '  ok    ' : '  FAIL  ') + n + (ok ? '' : '  (' + d + ')')); });
  console.log('  info  feed in this browser: ' + (s.err || 'ok') + (failed.length ? ' (' + [...new Set(failed)].join(', ') + ')' : '') + ' · ' + s.received + ' plays received');
  console.log('\n' + res.length + ' live page checks · ' + fail + ' failed · game ' + id + ' · ' + s.title);
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.log('  FAIL  the watcher could not run: ' + e.message); process.exitCode = 1; });
