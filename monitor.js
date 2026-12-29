/* Delay Booth · Error reporting to Sentry (spec: environments-and-release, "Production problems reach the owner").
   Loaded first, so it sees errors in every later script. Off unless MON_DSN is set, and only on the real
   production and beta links (never the lab, a simulation, a copy on another address or the checks).
   Never spoils: reports carry what broke and where (file, line, game id, status codes), never play text,
   scores or names. So: no screen recordings, no record of taps or console lines, error texts cut short.
   Sentry's code (vendor-sentry.js, made by scripts/sentry-bundle.sh) is loaded a few seconds after the page
   starts; anything that goes wrong before that waits in a short queue.
   Monitor.problem(key, info, err): a quiet failure (the page keeps going but something is wrong), reported
   once per page visit and game; info holds numbers and codes only.
   Monitor.fail(key, err, info): something the page caught and carried on from. Writes it to the browser's console
   and reports it as a problem. The only way the page writes to the console: whatever is written there reaches the owner. */
"use strict";
var MON_DSN = "https://3389c347da28c6e3864e5d58500862f7@o4512534364684288.ingest.de.sentry.io/4512534432514128";   /* the Sentry project's DSN (Settings > Client Keys); empty = reporting off */
var MON_MAX_EVENTS = 10;      /* most reports one page visit sends, whatever happens (protects the free quota) */
var MON_TEXT_MAX = 160;       /* error texts are cut to this many characters */
var MON_LOAD_AFTER_MS = 4000; /* Sentry's code loads this long after startup, so it never slows the first picture */
var Monitor = (function () {
  /* Which environment this page is, from its address: "production", "beta" or null (report nothing). */
  function envOf(loc) {
    if (!loc || loc.hostname !== "emuen.github.io" || /[?&]sim=1\b/.test(loc.search || "")) return null;
    var p = loc.pathname || "";
    if (/^\/delayedgametracker\/(index\.html)?$/.test(p)) return "production";
    if (/^\/delayedgametracker\/beta\/(index\.html)?$/.test(p)) return "beta";
    return null;
  }
  /* Error texts are cut short, so a long message can't carry anything from the feed. */
  function cut(s) { s = String(s == null ? "" : s); return s.length > MON_TEXT_MAX ? s.slice(0, MON_TEXT_MAX) + "…" : s; }
  /* An error's text is only sent when it is one of the browser's own kinds of message (which name code, not the
     game) or one the page itself writes, and holds nothing shaped like a player ("K.Cousins") or ESPN's capitals
     ("TOUCHDOWN"). Anything else, such as a message built from play text, is replaced: the file and line still
     say where. One pattern per kind of message, matched from the start of the text: */
  var MON_SAFE_TEXTS = [
    /Cannot (read|set) propert/,                              /* Chrome: something is missing */
    /[\w$.\[\]'"() ]{1,60} is (not a function|not defined|not iterable|null|undefined|not an object|not a constructor)/,
    /(undefined|null) is not an object/,                      /* the same in Safari */
    /Cannot access '[\w$]+' before initialization/, /Can't find variable: [\w$]+$/, /Cannot convert undefined or null to object/,
    /Assignment to constant/, /Illegal invocation/, /Invalid (array length|time value|date|regular expression)/, /Reduce of empty array/,
    /Maximum call stack/, /Out of memory/, /too much recursion/, /Converting circular structure to JSON/,
    /Unexpected (token|end|identifier|character)/, /JSON/,    /* a broken file or feed */
    /HTTP \d{3}$/, /Failed to fetch/, /Load failed/, /NetworkError/, /The network connection was lost/, /The Internet connection appears to be offline/, /cancelled$/,
    /Failed to execute '\w+' on '\w+'/, /The object (is in an invalid state|can not be found here)/, /An attempt was made to use an object/, /InvalidStateError/,   /* a browser function refused */
    /The (operation|request) (was aborted|is not allowed|is insecure)/, /The play\(\) request was interrupted/, /Permission denied/,
    /QuotaExceeded/, /The quota has been exceeded/,           /* the phone's storage is full */
    /.{0,40}WebGL/, /3D context lost$/,                       /* the 3D chart; the last one is the page's own (chart3d.js) */
    /ResizeObserver loop/, /Script error/
  ];
  var MON_GAME_SHAPE = /\b[A-Z][a-z]?\.[A-Z][A-Za-z'\-]+|\b[A-Z]{4,}\b/;
  /* Capitals that are code, not the game: technical words, and the page's own names ("reading 'FINALOK'"). */
  var MON_CODE_WORDS = /\b(JSON|HTTP|HTML|DOCTYPE|WebGL|NaN)\b|\((reading|setting) '[A-Z_$]+'\)|^[A-Z_$]+ is not (defined|a function)$|^Can't find variable: [A-Z_$]+$/g;
  var MON_WITHHELD = "(text withheld: may hold game details)";
  function isSafe(t) { return MON_SAFE_TEXTS.some(function (re) { return t.search(re) === 0; }) && !MON_GAME_SHAPE.test(t.replace(MON_CODE_WORDS, "")); }
  /* Some messages quote what the browser choked on, which can be a piece of the feed. Quotes inside the piece make
     cutting it out unreliable, so only the browser's own words are kept: the start, and an ending from this list. */
  var MON_ENDINGS = /(Unexpected end of JSON input|is not valid JSON|is not a valid (selector|URL|enum value)|is not a child of this node|parameter \d+ is not of type '\w+'|\d+ arguments? required, but only \d+ present|The object is in an invalid state)\.?$/;
  function fixedPart(s) {
    var m = /^((?:\w*Error: )?Failed to execute '\w+' on '\w+': )([^]*)$/.exec(s);
    if (m) { var e = MON_ENDINGS.exec(m[2]); return m[1] + (e ? (e.index ? "… " : "") + e[0] : "…"); }
    m = /^((?:\w*Error: )?(?:JSON Parse error: )?(?:Unexpected|Unrecognized) (?:token|identifier|string|number))( '\S'| \S(?=[\s,]|$))?(?:( in JSON at position \d+)|[^]*)/.exec(s);
    if (m) return m[1] + (m[2] || "") + (m[3] || "");
    return s.replace(/^((?:\w*Error: )?Permission denied)[^]*$/, "$1").replace(/^((?:\w*Error: )?JSON[^'"]*)['"][^'"][^]*$/, "$1…");
  }
  function clean(s) {
    s = cut(fixedPart(String(s == null ? "" : s)));
    if (!s || /^Problem: [\w\-]+$/.test(s)) return s;
    return isSafe(s.replace(/^\w*Error: /, "")) ? s : MON_WITHHELD;
  }
  /* Only numbers, true/false and short codes (starting with a letter; letters, digits, _ . :) go into a
     report's details, so a score like "21-14" or a name with a space can never get in. */
  function safeInfo(info) {
    var out = {};
    Object.keys(info || {}).forEach(function (k) {
      var v = info[k];
      if (typeof v === "number" || typeof v === "boolean") out[k] = v;
      else if (typeof v === "string" && /^[A-Za-z][\w.:]{0,39}$/.test(v)) out[k] = v;
    });
    return out;
  }
  /* The last check before anything leaves the phone. */
  function scrub(ev) {
    ((ev.exception || {}).values || []).forEach(function (x) { x.value = clean(x.value); });
    if (ev.message) ev.message = clean(ev.message);
    delete ev.user;
    delete ev.extra;   /* Sentry puts the raw text of non-Error values here, where clean() never looks */
    if (ev.request) { delete ev.request.cookies; delete ev.request.data; }
    return ev;
  }
  /* Taps record the text of what was tapped, console lines can hold play text and a photo's address
     could hint at who is in a play: the trail before an error keeps only moving between pages and the
     requests to ESPN's feed and this site (address and status). */
  function keepCrumb(c) {
    if (!c) return null;
    if (c.category === "navigation") return c;
    var u = String((c.data || {}).url || "");
    return /^(fetch|xhr)$/.test(c.category || "") && /^(https:\/\/site\.api\.espn\.com\/|https:\/\/emuen\.github\.io\/|\.\.?\/|[\w.-]+\.json)/.test(u) ? c : null;
  }

  var env = typeof location !== "undefined" ? envOf(location) : null;
  var on = !!(MON_DSN && env), queue = [], sent = 0, once = {}, ready = false;
  function send(fn) {
    if (!on || sent >= MON_MAX_EVENTS) return;
    sent++;
    if (ready) { try { fn(window.Sentry); } catch (e) {} } else if (queue.length < MON_MAX_EVENTS) queue.push(fn);
  }
  function game() { return (window.S && window.S.eventId) || "none"; }
  /* A page file that didn't arrive (network blip, a blocker, a tab Chrome reloads in the background) breaks
     everything that relies on it. That is one problem: it is reported once, naming the file, the errors it sets
     off in the later files are not reported, and the page offers a reload instead of staying half broken. */
  var MON_CORE = { "drivecore.js": "DriveCore", "chart2d.js": "Chart2D", "core.js": "S", "teams.js": "Teams", "delay.js": "Delay", "feed.js": "PLAY_KIND",
    "render.js": "VIEW", "playtext.js": "PlayText", "chartspec.js": "BoxText", "drivecard.js": "DriveCard", "stats.js": "renderStats",
    "games.js": "LS", "teamcard.js": "TeamCard", "pregame.js": "Pregame", "players.js": "Players", "alerts.js": "DG",
    "live.js": "liveTick", "chat.js": "Chat", "chatui.js": "ChatUI", "main.js": "stopReplay" };
  var missing = null;
  function fileOf(src) { return String(src || "").split("?")[0].split("/").pop(); }
  function offerReload() {
    if (document.getElementById("reloadBar")) return;
    var b = document.createElement("button");
    b.id = "reloadBar"; b.type = "button"; b.className = "chatbanner on reloadbar";
    b.textContent = "Something didn't load · Tap to reload";
    b.addEventListener("click", function () { location.reload(); });
    document.body.appendChild(b);
  }
  function fileMissing(file) {
    if (missing) return;
    missing = file;
    /* A file cut short is only noticed once all have loaded: drop the knock-on errors already waiting to be sent. */
    var keep = queue.filter(function (fn) { return !fn.isError; });
    sent -= queue.length - keep.length; queue = keep;
    problem("core-file-missing", { file: file });
    if (document.body) offerReload(); else document.addEventListener("DOMContentLoaded", offerReload);
  }
  if (typeof window !== "undefined" && window.addEventListener) {
    /* A file that fails to download: its script tag gets an error event (seen only in the capture phase). */
    window.addEventListener("error", function (e) {
      var t = /** @type {HTMLScriptElement} */ (e.target);
      if (t && t.tagName === "SCRIPT" && Object.prototype.hasOwnProperty.call(MON_CORE, fileOf(t.src))) fileMissing(fileOf(t.src));
    }, true);
    /* A file that arrived but didn't run (cut short, an old cached copy): its main name is missing once all have loaded. */
    window.addEventListener("load", function () {
      Object.keys(MON_CORE).some(function (f) { if (typeof window[MON_CORE[f]] === "undefined") { fileMissing(f); return true; } return false; });
    });
  }
  function error(err) {
    /* Once a page file is missing, later errors are its knock-on effects, already reported as one problem. */
    if (missing) return;
    /* Errors from other sites' scripts arrive as a bare "Script error." with nothing to go on. */
    if (!err || (!err.stack && /^Script error\.?$/.test(String(err.message || err)))) return;
    /* Anything that isn't an Error becomes one, so its text goes through clean() like every error's. */
    if (!(err instanceof Error)) err = new Error(String(err.message != null ? err.message : err));
    var g = game();
    var report = /** @type {any} */ (function (Sn) { Sn.withScope(function (sc) { sc.setTag("game", g); Sn.captureException(err); }); });
    report.isError = true; send(report);
  }
  function problem(key, info, err, caught) {
    var g = game(), k = key + "|" + g;
    if (once[k]) return;
    once[k] = 1;
    var data = safeInfo(info);
    var report = /** @type {any} */ (function (Sn) {
      Sn.withScope(function (sc) {
        sc.setTag("game", g); sc.setTag("problem", key); sc.setLevel("warning");
        sc.setFingerprint(["problem", key]); sc.setContext("details", data);
        if (err) Sn.captureException(err); else Sn.captureMessage("Problem: " + key);
      });
    });
    report.isError = !!caught; send(report);
  }
  function fail(key, err, info) {
    console.warn("Problem: " + key, err || "", info || "");
    /* Once a page file is missing, this is one of its knock-on effects, already reported as one problem. */
    if (!missing) problem(key, info, err, true);
  }
  function start() {
    var sc = document.createElement("script");
    sc.src = "vendor-sentry.js?v=1";
    sc.onload = function () {
      var Sn = window.Sentry;
      if (!Sn || !Sn.init) return;
      Sn.init({
        dsn: MON_DSN, environment: env, sendDefaultPii: false,
        /* Errors are caught by this file (below), so Sentry's own catch-alls are left out to avoid doubles. */
        integrations: function (list) { return list.filter(function (i) { return !/^(GlobalHandlers|BrowserApiErrors)$/.test(i.name); }); },
        beforeBreadcrumb: keepCrumb, beforeSend: scrub, maxBreadcrumbs: 30
      });
      ready = true;
      queue.splice(0).forEach(function (fn) { try { fn(Sn); } catch (e) {} });
    };
    document.head.appendChild(sc);
  }
  if (on) {
    window.addEventListener("error", function (e) { error(e.error || { message: e.message }); });
    window.addEventListener("unhandledrejection", function (e) { if (e.reason instanceof Error) error(e.reason); });
    setTimeout(start, MON_LOAD_AFTER_MS);
  }
  return { env: env, on: on, missing: function () { return missing; }, envOf: envOf, cut: cut, safeInfo: safeInfo, clean: clean, scrub: scrub, keepCrumb: keepCrumb, problem: problem, fail: fail, error: error };
})();
