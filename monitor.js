/* Delay Booth · Error reporting to Sentry (spec: environments-and-release, "Production problems reach the owner").
   Loaded first, so it sees errors in every later script. Off unless MON_DSN is set, and only on the real
   production and beta links (never the lab, a simulation, a copy on another address or the checks).
   Never spoils: reports carry what broke and where (file, line, game id, status codes), never play text,
   scores or names. So: no screen recordings, no record of taps or console lines, error texts cut short.
   Sentry's code (vendor-sentry.js, made by scripts/sentry-bundle.sh) is loaded a few seconds after the page
   starts; anything that goes wrong before that waits in a short queue.
   Monitor.problem(key, info, err): a quiet failure (the page keeps going but something is wrong), reported
   once per page visit and game; info holds numbers and codes only. */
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
  /* An error's text is only sent when it is one of the browser's own kinds of message (which name code,
     not the game) and holds nothing shaped like a player ("K.Cousins") or ESPN's capitals ("TOUCHDOWN").
     Anything else, such as a message built from play text, is replaced: the file and line still say where. */
  var MON_SAFE_TEXT = /^(Cannot (read|set) propert|[\w$.\[\]'"() ]{1,60} is (not a function|not defined|not iterable|null|undefined|not an object|not a constructor)|(undefined|null) is not an object|Unexpected (token|end|identifier|character)|JSON|HTTP \d{3}$|Failed to fetch|Load failed|NetworkError|Maximum call stack|Invalid (array length|time value|date|regular expression)|Assignment to constant|Illegal invocation|Out of memory|.{0,40}WebGL|Script error|The (operation|request) (was aborted|is not allowed)|QuotaExceeded|The quota has been exceeded)/;
  var MON_GAME_SHAPE = /\b[A-Z][a-z]?\.[A-Z][A-Za-z'\-]+|\b[A-Z]{4,}\b/;
  var MON_WITHHELD = "(text withheld: may hold game details)";
  function clean(s) {
    s = cut(String(s == null ? "" : s).replace(/(Unexpected token [^,]*), ".*$/, "$1"));   /* newer browsers quote the bad JSON */
    if (!s || /^Problem: [\w\-]+$/.test(s)) return s;
    var t = s.replace(/^(TypeError|ReferenceError|SyntaxError|RangeError|Error): /, "");
    return MON_SAFE_TEXT.test(t) && !MON_GAME_SHAPE.test(t.replace(/\b(JSON|HTTP|WebGL|NaN)\b/g, "")) ? s : MON_WITHHELD;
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
  var MON_CORE = { "drivecore.js": "DriveCore", "chart2d.js": "Chart2D", "core.js": "S", "delay.js": "Delay", "feed.js": "COLORS",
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
  function problem(key, info, err) {
    var g = game(), k = key + "|" + g;
    if (once[k]) return;
    once[k] = 1;
    var data = safeInfo(info);
    send(function (Sn) {
      Sn.withScope(function (sc) {
        sc.setTag("game", g); sc.setTag("problem", key); sc.setLevel("warning");
        sc.setFingerprint(["problem", key]); sc.setContext("details", data);
        if (err) Sn.captureException(err); else Sn.captureMessage("Problem: " + key);
      });
    });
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
  return { env: env, on: on, missing: function () { return missing; }, envOf: envOf, cut: cut, safeInfo: safeInfo, clean: clean, scrub: scrub, keepCrumb: keepCrumb, problem: problem, error: error };
})();
