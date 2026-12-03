/* Delay Booth · GameDay chat, part 2: the panel, the welcome sheet and the settings name (rules and backends: chat.js).
   The Chat button sits under the clock in the game view (pregame page too). It opens a panel over the lower part of the
   screen with a clear catcher above it, so the scoreboard stays visible and nothing else can be opened on top of it.
   Only messages that are due are ever put on the page: held ones live in memory and nothing about them shows (no count,
   no typing hint, no dot, no sound). Joins, leaves and name changes are not spoilers and show at once.
   Only ChatUI is global. */
"use strict";
var CHATUI_TICK_MS = 500;       /* the panel checks what has become due this often */
var CHATUI_NEAR_BOTTOM_PX = 48; /* closer than this to the end of the list counts as "at the bottom" */
var CHATUI_NAME_KEY = "db_name";

var ChatUI = (function () {
  var genN = 0, C = null, st = null, timer = null, panelOpen = false, welcomeShown = false, welcomeDismissed = false;
  function fresh() {
    return { id: null, connecting: false, failed: "", msgs: [], byId: {}, events: [], evById: {}, present: {}, meta: {}, shown: {}, sysK: {}, sysShown: {},
      rendered: [], unread: 0, sentAt: 0, joinedAt: 0, ended: false, swept: false, pill: false, gen: 0 };
  }
  st = fresh();
  function el(id) { return document.getElementById(id); }
  function myName() { return Chat.cleanName(load(CHATUI_NAME_KEY, "")); }
  function delayMs() { return S.delay * 1000; }
  function nowS() { return C ? C.serverNow() : Date.now(); }

  /* ---------- the game ---------- */
  function game() {
    var j = S.sum, d = j ? Date.parse(hdrComp(j).date) : NaN, k = isNaN(d) ? null : d;
    return { id: S.pick, kickoff: k, opens: Chat.opensAt(k), finished: S.state === "post", ready: !!j };
  }
  /* What the panel is in: loading, before (not open yet), open, closed, or unavailable. */
  function phase() {
    if (st.failed) return "unavailable";
    var g = game();
    if (!g.ready) return "loading";
    if (Chat.live() && !SIM) return Chat.phase(nowS(), g.opens, st.meta.endedAt);
    return "open";   /* demo: always open, so it can be tried any time */
  }

  /* ---------- connecting ---------- */
  function report(e) {
    if (typeof Monitor !== "undefined") Monitor.problem("chat-load", { step: (e && e.step) || "other", code: (e && e.code) || "x" });
  }
  function ensure() {
    if (C || st.connecting || st.failed || !st.id || !myName() || phase() !== "open") return;
    var g = game(), id = st.id, gen = st.gen;
    st.connecting = true; drawGate();
    Chat.connect(id, { name: myName() }, { demo: !!SIM, opensAt: g.opens, finished: g.finished, kickoff: g.kickoff }).then(function (c) {
      if (gen !== st.gen) { c.leave(); return; }
      C = c; st.connecting = false; st.joinedAt = c.serverNow();
      c.subscribe({
        msg: function (m) { if (m && m.id && !st.byId[m.id]) { st.byId[m.id] = 1; st.msgs.push(m); if (st.msgs.length > CHAT_KEEP_MSGS * 2) st.msgs.shift(); } },
        event: function (e) { if (e && e.id && !st.evById[e.id]) { st.evById[e.id] = 1; st.events.push(e); } },
        presence: function (p) { st.present = p || {}; drawHere(); },
        meta: function (m) { st.meta = m || {}; },
        fail: function (e) { fail(e); }
      });
      if (!timer) timer = setInterval(tick, CHATUI_TICK_MS);
      refresh(); drawGate();
    }).catch(function (e) {
      if (gen !== st.gen) return;
      st.connecting = false;
      if (e && e.closed) { st.meta = { endedAt: 0 }; drawGate(); return; }
      fail(e);
    });
  }
  function fail(e) {
    if (st.failed) return;
    st.failed = "x"; report(e); disconnect(); drawGate();
  }
  function disconnect() { if (C) { try { C.leave(); } catch (e) {} } C = null; }
  /* Leaving the game (or switching games): leave the channel and forget everything. */
  function reset() {
    disconnect(); clearInterval(timer); timer = null;
    st = fresh(); st.gen = ++genN; st.id = S.pick;
    var log = el("chatLog"); if (log) log.innerHTML = "";
    close(); dot(); drawHere();
  }

  /* ---------- the list ---------- */
  function tick() {
    if (!C) { if (panelOpen) { drawGate(); ensure(); } return; }
    if (C.tick) C.tick();
    refresh();
  }
  function atBottom(log) { return log.scrollHeight - log.scrollTop - log.clientHeight < CHATUI_NEAR_BOTTOM_PX; }
  function lineHtml(it) {
    if (it.sys) return '<div class="cs" data-id="' + esc(it.id) + '">' + esc(Chat.lineText(it.e)) + '</div>';
    var m = it.m, me = C && m.uid === C.uid, hit = !me && Chat.mentions(m.text, myName());
    var body = esc(m.text).replace(/(^|\s)(@[^\s@]{1,20})/g, '$1<span class="at">$2</span>');
    return '<div class="cm' + (me ? " me" : "") + (hit ? " hit" : "") + '" data-id="' + esc(it.id) + '"><b class="cn" style="color:var(--chat-' + Chat.colorOf(m.uid) + ')">' + esc(m.name) + '</b> ' + body + '</div>';
  }
  /* Works out what may show (only due messages, plus join/leave/rename lines), and adds the new lines. */
  function refresh() {
    var log = el("chatLog"); if (!log || !C) return;
    var ph = phase(), now = C.serverNow(), D = delayMs();
    if (ph === "closed") { if (st.rendered.length) { log.innerHTML = ""; st.rendered = []; st.msgs = []; st.events = []; } if (C.deleteChannel && !st.deleted) { st.deleted = 1; C.deleteChannel(); } drawGate(); return; }
    if (S.state === "post" && !st.ended && st.meta.endedAt == null && C.markEnded) { st.ended = true; C.markEnded(); }
    if (!st.swept && C.sweep) { st.swept = true; try { C.sweep((LS.data && LS.data.events || []).filter(function (e) { return evState(e) === "post"; }).map(function (e) { return e.id; })); } catch (e) {} }
    var items = Chat.pick(st.msgs, now, D, C.uid, st.shown).map(function (m) { return { k: Chat.keyOf(m), id: m.id, m: m }; });
    Chat.sysLines(st.events.filter(function (e) { return e.at >= st.joinedAt && e.uid !== C.uid; }), now).forEach(function (e) {
      if (!st.sysShown[e.id]) { st.sysShown[e.id] = 1; st.sysK[e.id] = Chat.stampFor(now, D); }   /* appears at the moment you are at now */
      items.push({ k: st.sysK[e.id], id: "s" + e.id, e: e, sys: 1 });
    });
    items.sort(function (a, b) { return (a.k - b.k) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    var r = st.rendered, same = r.length <= items.length && r.every(function (id, i) { return items[i].id === id; });
    if (same && r.length === items.length) return;
    var stick = atBottom(log), old = {}; r.forEach(function (id) { old[id] = 1; });
    var added = items.filter(function (it) { return !old[it.id]; });
    if (same) log.insertAdjacentHTML("beforeend", added.map(lineHtml).join(""));
    else log.innerHTML = items.map(lineHtml).join("");
    st.rendered = items.map(function (it) { return it.id; });
    var news = added.filter(function (it) { return !it.sys && it.m.uid !== C.uid; }).length, mine = added.some(function (it) { return !it.sys && it.m.uid === C.uid; });
    if (panelOpen) {
      if (stick || mine) { log.scrollTop = log.scrollHeight; st.pill = false; }
      else if (news) st.pill = true;
    } else if (news) st.unread += news;
    drawPill(); dot();
  }

  /* ---------- drawing ---------- */
  function dot() {
    var d = el("chatDot"), b = el("chatBtn"); if (!d) return;
    d.hidden = !st.unread; b.setAttribute("aria-label", st.unread ? "Chat, new messages" : "Chat");
  }
  function drawPill() { var p = el("chatNew"); if (p) p.hidden = !(panelOpen && st.pill); }
  function drawHere() {
    var ids = Object.keys(st.present), box = el("chatHere"), btn = el("chatHereBtn"); if (!box) return;
    btn.firstChild.textContent = "Here now · " + (C ? ids.length : 0);
    box.innerHTML = ids.map(function (u) {
      var n = st.present[u].name || "?";
      return '<span style="color:var(--chat-' + Chat.colorOf(u) + ')">' + esc(n) + (C && u === C.uid ? " (you)" : "") + '</span>';
    }).join("") || '<span class="help">Nobody yet</span>';
  }
  /* The gate: what stands in place of the list and the box when the chat can't be used yet. */
  function drawGate() {
    var g = el("chatGate"), ph = phase(), name = myName(), msg = "", form = false, log = el("chatLog");
    if (!g) return;
    if (st.failed) msg = "Chat unavailable";
    else if (ph === "loading") msg = "Loading the game…";
    else if (ph === "before") { var o = new Date(game().opens); msg = "Chat opens 20 min before kickoff<small>Opens " + esc(o.toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })) + "</small>"; }
    else if (ph === "closed") msg = "This chat has closed<small>GameDay chats are deleted 1 hour after the game ends.</small>";
    else if (!name) { form = true; msg = "Pick a name to join the chat"; }
    else if (!C) msg = "Joining…";
    g.innerHTML = msg;
    g.hidden = !msg;
    el("chatNameForm").hidden = !form;
    var live = !msg && !!C;
    log.hidden = !live; el("chatForm").hidden = !live; el("chatHereBtn").hidden = !live;
    el("chatDemo").hidden = (Chat.live() && !SIM) || !!st.failed;
    if (!live) { el("chatHere").hidden = true; el("chatHereBtn").setAttribute("aria-expanded", "false"); }
  }
  function open() {
    panelOpen = true; st.id = S.pick; st.unread = 0; st.pill = false;
    el("chatPanel").hidden = false; el("chatCatch").hidden = false;
    drawGate(); dot(); ensure();
    var log = el("chatLog"); log.scrollTop = log.scrollHeight; drawPill();
    var f = !myName() ? el("chatNameIn") : el("chatForm").hidden ? el("chatClose") : el("chatInput"); if (f) f.focus();
    /* The panel checks the clock too (it may open before kickoff and the chat opens while it is showing). */
    if (!timer) timer = setInterval(tick, CHATUI_TICK_MS);
  }
  function close() {
    if (!panelOpen) return;
    panelOpen = false; el("chatPanel").hidden = true; el("chatCatch").hidden = true; el("chatSug").hidden = true; el("chatSug").innerHTML = "";
    var b = el("chatBtn"); if (b && S.view === "game") b.focus();
  }

  /* ---------- names ---------- */
  function setName(raw, errEl) {
    var n = Chat.cleanName(raw);
    if (!n) { if (errEl) errEl.textContent = "Use " + CHAT_NAME_MIN + " to " + CHAT_NAME_MAX + " letters."; return false; }
    if (errEl) errEl.textContent = "";
    save(CHATUI_NAME_KEY, n);
    var sn = el("setName"); if (sn) sn.value = n;
    if (C) C.setName(n);
    return true;
  }
  function welcome(force) {
    if (el("nameSheet").hidden === false) return;
    if (!force && (myName() || welcomeDismissed)) return;
    el("nameSheet").hidden = false; el("scrim").hidden = false; welcomeShown = true;
    el("welcomeIn").value = ""; el("welcomeErr").textContent = "";
    el("welcomeIn").focus();
  }
  function welcomeClose(saved) {
    el("nameSheet").hidden = true; el("scrim").hidden = true; welcomeShown = false;
    if (!saved) welcomeDismissed = true;
  }
  /* Escape or a tap outside: the welcome sheet, then the chat panel. Returns true if it closed something. */
  function closeTop(fromScrim) {
    if (!el("nameSheet").hidden) { welcomeClose(false); return true; }
    if (!fromScrim && panelOpen) { close(); return true; }
    return false;
  }

  /* ---------- the box ---------- */
  function hint(t) { var h = el("chatHint"); h.textContent = t || ""; h.hidden = !t; }
  function submit() {
    var inp = el("chatInput"), text = Chat.cleanText(inp.value);
    if (!C || !text) return;
    var now = C.serverNow();
    if (!Chat.canSend(st.sentAt, now)) { hint("Slow mode: one message a second."); setTimeout(function () { hint(""); }, 1500); return; }
    hint(""); st.sentAt = now; inp.value = ""; sugDraw();
    C.send(text, Chat.stampFor(now, delayMs()), myName()).catch(function (e) {
      if (e && e.code === "slow") { hint("Slow mode: one message a second."); setTimeout(function () { hint(""); }, 1500); }
      else { hint("Couldn't send. Try again."); setTimeout(function () { hint(""); }, 2500); }
    });
    inp.focus(); setTimeout(refresh, 0);
  }
  /* @-suggestions: people here whose name starts with what was typed. */
  function sugDraw() {
    var inp = el("chatInput"), box = el("chatSug"), names = Object.keys(st.present).filter(function (u) { return !C || u !== C.uid; }).map(function (u) { return st.present[u].name; }).filter(Boolean);
    var s = Chat.suggest(inp.value, names);
    box.hidden = !s;
    box.innerHTML = s ? s.list.map(function (n) { return '<button type="button" class="chip" data-at="' + s.at + '" data-n="' + esc(n) + '" style="color:var(--chat-' + Chat.colorOf(Object.keys(st.present).filter(function (u) { return st.present[u].name === n; })[0]) + ')">@' + esc(n) + '</button>'; }).join("") : "";
  }

  /* ---------- wiring ---------- */
  el("chatBtn").onclick = open;
  el("chatClose").onclick = close;
  el("chatCatch").onclick = close;
  el("chatNew").onclick = function () { var log = el("chatLog"); log.scrollTop = log.scrollHeight; st.pill = false; drawPill(); };
  el("chatLog").addEventListener("scroll", function () { var log = el("chatLog"); if (atBottom(log)) { st.pill = false; drawPill(); } });
  el("chatHereBtn").onclick = function () {
    var box = el("chatHere"), b = el("chatHereBtn"); box.hidden = !box.hidden; b.setAttribute("aria-expanded", String(!box.hidden)); drawHere();
  };
  el("chatForm").onsubmit = function (e) { e.preventDefault(); submit(); };
  el("chatInput").addEventListener("input", sugDraw);
  el("chatSug").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    var inp = el("chatInput"); inp.value = inp.value.slice(0, +b.dataset.at) + "@" + b.dataset.n + " "; sugDraw(); inp.focus();
  });
  el("chatNameForm").onsubmit = function (e) { e.preventDefault(); if (setName(el("chatNameIn").value, el("chatNameErr"))) { drawGate(); ensure(); } };
  el("welcomeForm").onsubmit = function (e) { e.preventDefault(); if (setName(el("welcomeIn").value, el("welcomeErr"))) welcomeClose(true); };
  el("welcomeLater").onclick = function () { welcomeClose(false); };
  el("setNameForm").onsubmit = function (e) {
    e.preventDefault();
    var ok = setName(el("setName").value, el("setNameErr"));
    if (ok) el("setNameErr").textContent = "Saved.";
  };
  el("setName").value = myName() || "";
  /* First visit: ask for a name (a short moment after the page has settled). */
  setTimeout(function () { welcome(false); }, 400);

  return {
    open: open, close: close, reset: reset, closeTop: closeTop, welcome: welcome, refresh: refresh,
    /* for the checks */
    debug: { conn: function () { return C; }, state: function () { return { connected: !!C, rendered: st.rendered.length, unread: st.unread, phase: phase(), panel: panelOpen }; } }
  };
})();
