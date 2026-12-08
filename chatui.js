/* Delay Booth · GameDay chat, part 2: the panel, the welcome sheet and the settings name (rules and backends: chat.js).
   The Chat button sits under the clock in the game view (pregame page too) and toggles the chat, which keeps the game in view:
   on a phone it is a sheet like the others, nearly full height, with the current drive card at its top (still tappable and
   swipeable) and the chat below with its box at the bottom; on a wide screen (780 px and up) the chat is a column on the
   right and the game stays fully usable. A sheet opening over the phone chat closes the chat first (no sheets on top of sheets). Messages are listed in the order they reach you.
   Only messages that are due are ever put on the page: held ones live in memory and nothing about them shows (no count,
   no typing hint, no dot, no sound). Joins, leaves and name changes are not spoilers and show at once.
   Only ChatUI is global. */
"use strict";
var CHATUI_TICK_MS = 500;       /* the panel checks what has become due this often */
var CHATUI_NEAR_BOTTOM_PX = 48; /* closer than this to the end of the list counts as "at the bottom" */
var CHATUI_SHORT_PX = 560;      /* below this visible height (keyboard up) the chat sheet's drive card shows only its chart */
var CHATUI_BANNER_MS = 4000;     /* the alert banner stays this long */
var CHATUI_NAME_KEY = "db_name";
var CHATUI_ON_PRODUCTION = false;   /* owner's choice (8 Dec 2026): the chat stays off on the production link until he launches it; true = on */


var ChatUI = (function () {
  /* Off on the production link (any address under emuen.github.io/delayedgametracker/ that is not beta/ or lab/, a simulation
     there too): no Chat button, no welcome sheet, no chat name in Settings, nothing loaded; the rest of the page calls a stand-in. */
  var loc = location, prodLink = loc.hostname === "emuen.github.io" && /^\/delayedgametracker\/(index\.html)?$/.test(loc.pathname);
  if (prodLink && !CHATUI_ON_PRODUCTION) {
    ["chatBtn", "setChatSect"].forEach(function (id) { var n = document.getElementById(id); if (n) n.style.display = "none"; });
    var no = function () { return false; };
    return { alert: no, open: no, hostsCard: no, close: no, reset: no, closeTop: no, welcome: no, refresh: no, off: true,
      debug: { conn: function () { return null; }, state: function () { return { connected: false, rendered: 0, unread: 0, phase: "off", panel: false }; } } };
  }
  var reopenLater = false, bannerTimer = null, genN = 0, C = null, st = null, timer = null, panelOpen = false, welcomeShown = false, welcomeDismissed = false;
  function fresh() {
    return { id: null, connecting: false, failed: "", msgs: [], byId: {}, events: [], evById: {}, present: {}, meta: {}, shown: {}, sysK: {}, sysShown: {},
      count: 0, unread: 0, sentAt: 0, joinedAt: 0, ended: false, swept: false, pill: false, gen: 0 };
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
    st = fresh(); st.gen = ++genN; st.id = S.pick; reopenLater = false; clearTimeout(bannerTimer); var bn = el("chatBanner"); if (bn) bn.classList.remove("on");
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
    return '<div class="cm' + (me ? " me" : "") + (hit ? " hit" : "") + '" data-id="' + esc(it.id) + '">' + (it.tag ? '<span class="ct">↩ ' + esc(it.tag) + '</span>' : '') + '<b class="cn" style="color:var(--chat-' + Chat.colorOf(m.uid) + ')">' + esc(m.name) + '</b> ' + body + '</div>';
  }
  /* The plays already on this reader's screen, [{t: live moment, p}], oldest first (no timeouts, no official stops). */
  function playsSeen(now) {
    if (!S.sum) return [];
    var ps = allPlays(S.sum), V = Delay.visible(ps, now), out = [];
    for (var i = 0; i <= V.last; i++) if (!isNonPlay(ps[i])) out.push({ t: Delay.receivedAt(ps[i]), p: ps[i] });
    return out;
  }
  /* "↩ 3rd & 7 · TEN 34": the situation the sender was reacting to, from the play on their screen at gt. */
  function tagOf(hit) {
    var s0 = (hit && hit.p.start) || {};
    return [s0.down > 0 ? s0.shortDownDistanceText : "", s0.possessionText || ""].filter(Boolean).join(" · ");
  }
  /* Adds what has become due (and new join/leave lines) at the bottom. Only due messages ever reach the page. */
  function refresh() {
    var log = el("chatLog"); if (!log || !C) return;
    var ph = phase(), now = C.serverNow(), D = delayMs();
    if (ph === "closed") { if (st.count) { log.innerHTML = ""; st.count = 0; st.msgs = []; st.events = []; } if (C.deleteChannel && !st.deleted) { st.deleted = 1; C.deleteChannel(); } drawGate(); return; }
    if (S.state === "post" && !st.ended && st.meta.endedAt == null && C.markEnded) { st.ended = true; C.markEnded(); }
    if (!st.swept && C.sweep) { st.swept = true; try { C.sweep((LS.data && LS.data.events || []).filter(function (e) { return evState(e) === "post"; }).map(function (e) { return e.id; })); } catch (e) {} }
    var fresh = Chat.pick(st.msgs, now, D, C.uid, st.shown), items = [], seen = null;
    fresh.forEach(function (m) {
      var tag = "";
      if (m.uid !== C.uid) {
        seen = seen || playsSeen(now);
        if (seen.length && Chat.needsTag(m.gt, seen[seen.length - 1].t)) tag = tagOf(Chat.playAt(seen, m.gt));
      }
      items.push({ id: m.id, m: m, tag: tag });
    });
    Chat.sysLines(st.events.filter(function (e) { return e.at >= st.joinedAt && e.uid !== C.uid; }), now).forEach(function (e) {
      if (!st.sysShown[e.id]) { st.sysShown[e.id] = 1; items.push({ id: "s" + e.id, e: e, sys: 1 }); }
    });
    if (!items.length) return;
    var stick = atBottom(log);
    log.insertAdjacentHTML("beforeend", items.map(lineHtml).join(""));
    st.count += items.length;
    while (log.children.length > CHAT_KEEP_MSGS * 2) log.removeChild(log.firstChild);
    var news = items.filter(function (it) { return !it.sys && it.m.uid !== C.uid; }).length, mine = items.some(function (it) { return !it.sys && it.m.uid === C.uid; });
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
  /* The layout is CSS (index.html): body.chatopen gives the phone sheet or the wide column. These only keep the
     visible screen size (the keyboard shrinks it) so the phone sheet fits what you can see. */
  var vv = window.visualViewport;
  function fit() {
    var r = document.documentElement.style;
    if (vv && panelOpen) { r.setProperty("--vvh", vv.height + "px"); r.setProperty("--vvt", vv.offsetTop + "px"); }
    else { r.removeProperty("--vvh"); r.removeProperty("--vvt"); }
    /* Little room (keyboard up): the card keeps only its chart (still tappable and swipeable) so the messages keep room. */
    document.body.classList.toggle("chatshort", panelOpen && (vv ? vv.height : innerHeight) < CHATUI_SHORT_PX);
  }
  if (vv) { vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }
  /* On a phone the open chat sheet holds the current drive card (render.js puts it there); opening or closing moves it. */
  var keptScroll = 0;   /* where the message list was when the chat stepped aside, for its return */
  function hostsCard() { return panelOpen && splitLayout() && S.view === "game"; }
  function moveCard() {
    if (typeof endLive === "function" && S.live && S.live.attached) endLive();
    if (S.view === "game" && typeof render === "function") { S.keys.drives = null; render(); }
  }
  if (window.matchMedia) { var mq = window.matchMedia("(min-width:780px)"); if (mq.addEventListener) mq.addEventListener("change", function () { if (panelOpen) moveCard(); }); }
  function open(keep) {
    reopenLater = false; panelOpen = true; st.id = S.pick; st.unread = 0; st.pill = false;
    el("chatPanel").hidden = false; document.body.classList.add("chatopen"); moveCard(); el("chatBtn").setAttribute("aria-expanded", "true"); fit();
    drawGate(); dot(); ensure();
    var log = el("chatLog"); log.scrollTop = keep === true ? keptScroll : log.scrollHeight; drawPill();
    /* Coming back after a sheet: the drive card is put back at the top in the same moment, and until the layout has
       settled the list can be too short to hold the old position, so it is set again once the layout has settled. */
    if (keep === true) { var back = keptScroll; requestAnimationFrame(function () { requestAnimationFrame(function () { if (panelOpen) log.scrollTop = back; }); }); }
    if (!myName()) el("chatNameIn").focus();
    /* The panel checks the clock too (it may open before kickoff and the chat opens while it is showing). */
    if (!timer) timer = setInterval(tick, CHATUI_TICK_MS);
  }
  function close() {
    if (!panelOpen) return;
    keptScroll = el("chatLog").scrollTop;
    panelOpen = false; el("chatPanel").hidden = true; document.body.classList.remove("chatopen"); moveCard(); el("chatBtn").setAttribute("aria-expanded", "false"); fit();
    el("chatSug").hidden = true; el("chatSug").innerHTML = "";
    var b = el("chatBtn"); if (b && S.view === "game") b.focus();
  }
  function splitLayout() { return !window.matchMedia("(min-width:780px)").matches; }
  /* A sheet opening (settings, team card, week, ticker view) while the chat is split under the game: the chat closes. */
  if (window.MutationObserver) {
    var mo = new MutationObserver(function () {
      var sheetUp = !!document.querySelector(".sheet:not([hidden]):not(#nameSheet):not(#chatPanel), .dongview:not([hidden])");
      if (panelOpen && splitLayout() && sheetUp) { close(); reopenLater = true; }
      else if (reopenLater && !sheetUp && S.view === "game") { reopenLater = false; open(true); }
    });
    document.querySelectorAll(".sheet, .dongview").forEach(function (n) { mo.observe(n, { attributes: true, attributeFilter: ["hidden"] }); });
  }

  /* ---------- other games' alerts ----------
     scoreShow (alerts.js) calls this at the moment the ticker would flash a score and chime: after the delay, after the
     hold for a play under way, and only for games and settings the ticker itself honours. Local, never sent. */
  /* The team colour as the header badges use it (own colour, with a light edge when it is dark): c = {bg, edge}. */
  function alertLine(gid, b, c) {
    return '<button type="button" class="ca' + (c && c.edge ? " edge" : "") + '" data-gid="' + esc(gid) + '" style="--tc:' + (c ? c.bg : "var(--text-main)") + '"><span>🏈 ' + esc(b.kind) + " " + esc(b.who) + " · " + esc(b.line) + "</span></button>";
  }
  function banner(gid, b, c) {
    var n = el("chatBanner"); if (!n) return;
    n.dataset.gid = gid; n.style.setProperty("--tc", c ? c.bg : "var(--text-main)"); n.classList.toggle("edge", !!(c && c.edge));
    n.firstChild.textContent = "🏈 " + b.kind + " " + b.who + " · " + b.line;
    n.classList.add("on"); clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { n.classList.remove("on"); }, CHATUI_BANNER_MS);
  }
  function alertNow(gid, b, c) {
    c = c || b.col;
    var log = el("chatLog"); if (!panelOpen || !C || !log || log.hidden) return;
    var stick = atBottom(log);
    log.insertAdjacentHTML("beforeend", alertLine(gid, b, c));
    if (stick) log.scrollTop = log.scrollHeight;
    if (S.dongMode === "sound") banner(gid, b, c);
  }
  /* Tapping a line or the banner does what tapping the game in the ticker does (alerts.js dockOpen). In the phone split the
     chat steps aside for that sheet and comes back when it closes (see the observer below). */
  function tapAlert(gid) { if (gid && typeof dockOpen === "function") dockOpen(gid); }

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
    if (!fromScrim && panelOpen && !document.querySelector(".sheet:not([hidden]):not(#chatPanel), .dongview:not([hidden])")) { close(); return true; }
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
  el("chatBtn").onclick = function () { if (panelOpen) close(); else open(); };
  el("chatClose").onclick = close;
  el("chatNew").onclick = function () { var log = el("chatLog"); log.scrollTop = log.scrollHeight; st.pill = false; drawPill(); };
  el("chatLog").addEventListener("scroll", function () { var log = el("chatLog"); if (atBottom(log)) { st.pill = false; drawPill(); } });
  el("chatHereBtn").onclick = function () {
    var box = el("chatHere"), b = el("chatHereBtn"); box.hidden = !box.hidden; b.setAttribute("aria-expanded", String(!box.hidden)); drawHere();
  };
  el("chatLog").addEventListener("click", function (e) { var b = e.target.closest(".ca"); if (b) tapAlert(b.dataset.gid); });
  el("chatBanner").onclick = function () { el("chatBanner").classList.remove("on"); tapAlert(el("chatBanner").dataset.gid); };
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
    alert: alertNow, open: open, hostsCard: hostsCard, close: close, reset: reset, closeTop: closeTop, welcome: welcome, refresh: refresh,
    /* for the checks */
    debug: { conn: function () { return C; }, state: function () { return { connected: !!C, rendered: st.count, unread: st.unread, phase: phase(), panel: panelOpen }; } }
  };
})();
