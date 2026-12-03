/* Delay Booth · GameDay chat, part 1: the rules (pure functions) and the two backends.
   Every message is held back so each reader sees it at the same moment of the game as its sender wrote it:
     gt  = the live moment the sender was seeing when sending = server time now − the sender's delay
     due = gt + the reader's delay        (a reader who is ahead of the sender sees it at once)
   Chat.stampFor, Chat.dueAt, Chat.isDue and Chat.pick are that rule, in one place (tests/unit.js, tests/delay.js).
   Nothing about a message that is not due may reach the page: no count, no typing hint, no sound, no unread dot.
   The screen part is chatui.js. Everything here is private to Chat (the only global besides the CHAT_ settings).
   Backends, behind the same small interface (conn = {demo, uid, serverNow, subscribe, send, setName, leave, markEnded, sweep}):
     demo      in memory, two pretend friends; used while CHAT_FIREBASE is null and in a simulation (?sim=1)
     firebase  Realtime Database + anonymous sign-in, loaded from Google's CDN only when the chat is first opened
   Data layout: /channels/{eventId}/meta {opensAt, endedAt}, /messages/{id} {uid,name,text,gt,ts}, /presence/{uid} {name,joinedAt},
   /events/{id} {type: join|leave|rename, uid, name, old?, at}, /lastSent/{uid}. Rules: firebase/database.rules.json. */
"use strict";
var CHAT_FIREBASE = null;            /* the project's web config (see firebase/SETUP.md); null = demo mode, chat not connected */
var CHAT_FB_VERSION = "10.12.2";     /* Firebase's browser files, loaded from gstatic.com */
var CHAT_MAX_LEN = 300;              /* longest message */
var CHAT_NAME_MIN = 2, CHAT_NAME_MAX = 20;
var CHAT_SLOW_MS = 1000;             /* slow mode: one message a second per person */
var CHAT_OPEN_BEFORE_MS = 20 * 60000;     /* the chat opens this long before kickoff */
var CHAT_KEEP_AFTER_MS = 60 * 60000;      /* and is deleted this long after the game ends */
var CHAT_FLAP_MS = 30000;            /* a leave followed by a join within this long shows nothing */
var CHAT_KEEP_MSGS = 300;            /* messages kept per channel on a phone */
var CHAT_PALETTE = 8;                /* name colours: --chat-0 .. --chat-7 in index.html */
var CHAT_FRESH_FINAL_MS = 5 * 3600000;    /* a finished game kicked off less than this ago may still have its last hour of chat */

var Chat = (function () {

  /* ---------- the delay rule ---------- */
  function isNum(x) { return typeof x === "number" && isFinite(x); }
  /* The live moment a sender sees when sending at server time nowServer with a delay of delayMs. */
  function stampFor(nowServer, delayMs) { return nowServer - delayMs; }
  /* When a message stamped gt may show to a reader with delayMs. A message without a usable gt never does. */
  function dueAt(gt, delayMs) { return isNum(gt) ? gt + delayMs : Infinity; }
  /* May this message show now? Your own always do; others once the reader's delayed moment has reached gt. */
  function isDue(msg, nowServer, delayMs, myUid) {
    if (!msg) return false;
    if (myUid && msg.uid === myUid) return true;
    return isNum(msg.gt) && nowServer - delayMs >= msg.gt;
  }
  /* When a message reaches this reader: your own when it was sent, others at gt plus the reader's delay. */
  function dueTime(m, delayMs, myUid) {
    if (myUid && m.uid === myUid) return isNum(m.ts) ? m.ts : isNum(m.gt) ? m.gt + delayMs : 0;
    return dueAt(m.gt, delayMs);
  }
  function num0(x) { return isNum(x) ? x : 0; }
  /* The list is in the order messages reach you: a message goes at the bottom at the moment it becomes due, never
     slotted into what is already shown. Messages becoming due together: by game moment (gt), then by ts, then id. */
  function pick(msgs, nowServer, delayMs, myUid, shown) {
    var out = [];
    msgs.forEach(function (m) {
      if (shown[m.id] || !isDue(m, nowServer, delayMs, myUid)) return;
      shown[m.id] = 1; out.push(m);
    });
    out.sort(function (a, b) {
      return (dueTime(a, delayMs, myUid) - dueTime(b, delayMs, myUid)) || (num0(a.gt) - num0(b.gt)) || (num0(a.ts) - num0(b.ts)) ||
        (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0);
    });
    return out;
  }
  /* The message's sender was watching an earlier play than the newest one you have already seen: gt (live moment)
     is before the live moment of your latest shown play (latestT). Same play, a later one, or no plays: no tag. */
  function needsTag(gt, latestT) { return isNum(gt) && isNum(latestT) && gt < latestT; }
  /* The play the sender was watching at gt: the newest of plays [{t, ...}] (oldest first, live moments) at or before gt. */
  function playAt(plays, gt) {
    var hit = null;
    if (!isNum(gt)) return null;
    for (var i = 0; i < plays.length; i++) { if (plays[i].t <= gt) hit = plays[i]; else break; }
    return hit;
  }

  /* ---------- when the chat is open ---------- */
  function opensAt(kickoffMs) { return isNum(kickoffMs) ? kickoffMs - CHAT_OPEN_BEFORE_MS : null; }
  /* "before" until opensAt, "open", then "closed" one hour after the game ended (endedAt). */
  function phase(nowServer, opens, endedAt) {
    if (isNum(endedAt) && nowServer >= endedAt + CHAT_KEEP_AFTER_MS) return "closed";
    if (isNum(opens) && nowServer < opens) return "before";
    return "open";
  }

  /* ---------- names, text, slow mode, colours, mentions ---------- */
  function cleanName(s) {
    s = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
    return s.length >= CHAT_NAME_MIN && s.length <= CHAT_NAME_MAX ? s : null;
  }
  function cleanText(s) {
    s = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
    return s && s.length <= CHAT_MAX_LEN ? s : null;
  }
  /* Slow mode: may a message be sent now, given when this person's last one was sent? */
  function canSend(lastSentAt, nowServer) { return !isNum(lastSentAt) || lastSentAt <= 0 || nowServer - lastSentAt >= CHAT_SLOW_MS; }
  /* A person's colour: the same every time (from their id), one of CHAT_PALETTE. */
  function colorOf(key) {
    var s = String(key == null ? "" : key), h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h % CHAT_PALETTE;
  }
  /* Does the text mention this name ("@Mads")? */
  function mentions(text, name) {
    if (!text || !name) return false;
    var t = String(text).toLowerCase(), n = "@" + String(name).toLowerCase(), i = -1;
    while ((i = t.indexOf(n, i + 1)) >= 0) {
      var before = i === 0 ? " " : t.charAt(i - 1), after = t.charAt(i + n.length);
      if (/[\s(\[]/.test(before) && !/[\p{L}\p{N}_]/u.test(after)) return true;
    }
    return false;
  }
  /* Typing "@ma" at the end of the box: the names (of people here) it could be, and where the "@" is. Or null. */
  function suggest(value, names) {
    var m = /(^|\s)@([^\s@]{0,20})$/.exec(String(value || ""));
    if (!m) return null;
    var p = m[2].toLowerCase(), list = names.filter(function (n) { return n.toLowerCase().indexOf(p) === 0; });
    return list.length ? { at: value.length - m[2].length - 1, list: list } : null;
  }

  /* ---------- join, leave and name-change lines ----------
     events: [{id, type, uid, name, old?, at}] (at: server time). A leave and a join by the same person within
     CHAT_FLAP_MS of each other (a flapping connection, a reload) show nothing; so a leave only shows once it is
     that old and still has no join after it. */
  function sysLines(events, nowServer) {
    var ev = events.slice().sort(function (a, b) {
      return (a.at - b.at) || (a.type === "leave" ? -1 : 0) - (b.type === "leave" ? -1 : 0) || (String(a.id) < String(b.id) ? -1 : 1);
    }), out = [], gone = {};
    ev.forEach(function (e, i) {
      if (gone[e.id]) return;
      if (e.type === "leave") {
        for (var j = i + 1; j < ev.length; j++) {
          var f = ev[j];
          if (f.type === "join" && f.uid === e.uid && !gone[f.id] && f.at - e.at <= CHAT_FLAP_MS) { gone[f.id] = 1; return; }
        }
        if (nowServer - e.at >= CHAT_FLAP_MS) out.push(e);
      } else if (e.type === "join" || e.type === "rename") out.push(e);
    });
    return out;
  }
  function lineText(e) {
    return e.type === "join" ? e.name + " joined the chat" : e.type === "leave" ? e.name + " left the chat" : (e.old || "Someone") + " is now " + e.name;
  }

  /* ---------- the demo backend ----------
     Two pretend friends: TV-Tom (10 s behind live) and Laggy-Lise (18 s behind). They join, react to the plays the
     page receives (scoring, turnovers, sacks, flags, big gains) at the moment they would see them, chat now and then,
     and Lise leaves and comes back. Their messages are stamped with the same stampFor as everybody's, so they arrive
     in sync with your own delay. The page's clock (Date.now) is the server clock. */
  var FRIENDS = [{ uid: "demo-tom", name: "TV-Tom", delay: 10000 }, { uid: "demo-lise", name: "Laggy-Lise", delay: 18000 }];
  var DEMO_TALK = ["This game is something else", "Snacks are ready", "Anyone else's stream buffering?", "Our kicker is on fire tonight",
    "Pizza arrived, great timing", "I can't watch this defence", "That's a proper football game"];
  var DEMO_REACT_MAX_MS = 150000;   /* plays older than this when the page found them get no reaction */
  function demoReaction(p) {
    var t = String(p.text || ""), ty = String((p.type || {}).text || "");
    if (p.scoringPlay) return /touchdown/i.test(t + " " + ty) ? "TOUCHDOWN!!" : "Field goal is good";
    if (/intercept/i.test(t + " " + ty)) return "Picked off! What a turnover";
    if (/fumble/i.test(t) && /recovered by|recovery/i.test(t + " " + ty)) return "Fumble! Loose ball";
    if (/\bsacked\b/i.test(t)) return "Sack!";
    if (/PENALTY/.test(t)) return "Flag on the play";
    if ((+p.statYardage || 0) >= 25) return "Big gain, did you see that?";
    return "";
  }
  function demoConnect(eventId, me) {
    var t0 = Date.now(), n = 0, hs = null, msgs = [], events = [], present = {}, meta = {}, plan = [], reacted = {}, lastSent = 0, myName = me.name, talk = 0;
    var uid = "demo-me";
    function at(ms, fn) { plan.push({ at: t0 + ms, fn: fn }); }
    function ev(type, u, name, old) { var e = { id: "e" + (++n), type: type, uid: u, name: name, at: Date.now() }; if (old) e.old = old; events.push(e); if (hs) hs.event(e); }
    function pres() { if (hs) hs.presence(JSON.parse(JSON.stringify(present))); }
    function say(f, text) { var now = Date.now(), m = { id: "m" + (++n), uid: f.uid, name: f.name, text: text, gt: stampFor(now, f.delay), ts: now }; msgs.push(m); if (hs) hs.msg(m); }
    function join(f) { present[f.uid] = { name: f.name }; ev("join", f.uid, f.name); pres(); }
    function leave(f) { delete present[f.uid]; ev("leave", f.uid, f.name); pres(); }
    present[uid] = { name: myName };
    at(2000, function () { join(FRIENDS[0]); });
    at(5000, function () { join(FRIENDS[1]); });
    at(14000, function () { say(FRIENDS[0], "Ready for this one"); });
    at(30000, function () { say(FRIENDS[1], "Hi, my stream is a bit laggy"); });
    at(300000, function () { leave(FRIENDS[1]); });
    at(420000, function () { join(FRIENDS[1]); });
    var nextTalk = t0 + 50000;
    /* A friend reacts to a play when they would see it: the play's live moment plus their delay, stamped with that live moment. */
    function react(now) {
      var plays = typeof allPlays === "function" && typeof S !== "undefined" && S.sum ? allPlays(S.sum) : [];
      plays.forEach(function (p) {
        if (!p.id || reacted[p.id] || !S.seen[p.id]) return;
        reacted[p.id] = 1;
        var live = Delay.receivedAt(p), txt = demoReaction(p);
        if (!txt || now - live > DEMO_REACT_MAX_MS) return;
        FRIENDS.forEach(function (f, i) {
          plan.push({ at: Math.max(now, live + f.delay + i * 700), fn: function () { if (present[f.uid]) say(f, i ? txt.replace("!!", "!") : txt); } });
        });
      });
    }
    var c = {
      demo: true, uid: uid,
      serverNow: function () { return Date.now(); },
      subscribe: function (h) {
        hs = h; meta = { opensAt: null };
        events.forEach(h.event); msgs.forEach(h.msg); pres(); h.meta(meta);
        return function () { hs = null; };
      },
      send: function (text, gt, name) {
        var now = Date.now();
        if (!canSend(lastSent, now)) return Promise.reject({ code: "slow" });
        lastSent = now;
        var m = { id: "m" + (++n), uid: uid, name: name, text: text, gt: gt, ts: now };
        msgs.push(m); if (hs) hs.msg(m);
        return Promise.resolve();
      },
      setName: function (name) { var old = myName; myName = name; present[uid] = { name: name }; if (old !== name) ev("rename", uid, name, old); pres(); },
      leave: function () { plan = []; hs = null; },
      markEnded: function () {}, sweep: function () {},
      /* Called every half second by the screen: the friends act when their time comes. */
      tick: function () {
        var now = Date.now(); react(now);
        plan.sort(function (a, b) { return a.at - b.at; });
        while (plan.length && plan[0].at <= now) plan.shift().fn();
        if (now >= nextTalk && present[FRIENDS[talk % 2].uid]) {
          var f = FRIENDS[talk % 2], line = talk % 3 === 2 ? "@" + myName + " did you see that?" : DEMO_TALK[talk % DEMO_TALK.length];
          talk++; nextTalk = now + 55000; say(f, line);
        }
      },
      /* For the checks: a pretend friend (0 or 1) says something with a chosen game moment. */
      say: function (i, text, gt) { var f = FRIENDS[i], now = Date.now(), m = { id: "m" + (++n), uid: f.uid, name: f.name, text: text, gt: gt, ts: now }; msgs.push(m); if (hs) hs.msg(m); }
    };
    return Promise.resolve(c);
  }

  /* ---------- the Firebase backend ---------- */
  var fb = null;   /* the loading promise, once started */
  function code(e) { return String((e && (e.code || e.message)) || "other").replace(/[^\w.:]/g, "_").replace(/^[^A-Za-z]+/, "x").slice(0, 39); }
  function loadScript(u) {
    return new Promise(function (ok, no) {
      var s = document.createElement("script"); s.src = u; s.onload = ok;
      s.onerror = function () { no({ step: "script", code: "load" }); };
      document.head.appendChild(s);
    });
  }
  function fbLoad() {
    if (fb) return fb;
    var base = "https://www.gstatic.com/firebasejs/" + CHAT_FB_VERSION + "/firebase-";
    fb = loadScript(base + "app-compat.js").then(function () { return loadScript(base + "auth-compat.js"); })
      .then(function () { return loadScript(base + "database-compat.js"); })
      .then(function () {
        if (!window.firebase) throw { step: "script", code: "missing" };
        if (!firebase.apps.length) firebase.initializeApp(CHAT_FIREBASE);
        return firebase.auth().signInAnonymously().catch(function (e) { throw { step: "auth", code: code(e) }; });
      }).then(function () { return firebase.auth().currentUser.uid; });
    fb.catch(function () { fb = null; });   /* the next try starts again */
    return fb;
  }
  /* o: {opensAt, finished (ESPN says the game is over), kickoff}. Rejects {closed:true} when the channel is gone. */
  function fbConnect(eventId, me, o) {
    return fbLoad().then(function (uid) {
      var db = firebase.database(), SV = firebase.database.ServerValue, root = db.ref("channels/" + eventId), off = 0, hs = null, left = false, name = me.name, leaveRef = null, subs = [];
      function dbErr(e) { return e && e.step ? e : { step: "db", code: code(e) }; }
      function now() { return Date.now() + off; }
      function expired(m) { return m && isNum(m.endedAt) && now() >= m.endedAt + CHAT_KEEP_AFTER_MS; }
      return db.ref(".info/serverTimeOffset").once("value").then(function (s) { off = +s.val() || 0; return root.child("meta").once("value"); }).then(function (s) {
        var m = s.val();
        if (expired(m)) { return root.set(null).catch(function () {}).then(function () { throw { closed: true }; }); }
        if (m && isNum(m.opensAt)) return m;
        if (o.finished && !(isNum(o.kickoff) && now() - o.kickoff < CHAT_FRESH_FINAL_MS)) throw { closed: true };   /* game long over, no channel was ever made */
        return root.child("meta/opensAt").set(o.opensAt).catch(function () {}).then(function () { return root.child("meta").once("value").then(function (x) { return x.val() || {}; }); });
      }).then(function () {
        var c = {
          demo: false, uid: uid,
          serverNow: now,
          subscribe: function (h) {
            hs = h;
            var q = root.child("messages").limitToLast(CHAT_KEEP_MSGS), q2 = root.child("events").limitToLast(100);
            function msg(sn) { var v = sn.val() || {}; v.id = sn.key; h.msg(v); }
            function evn(sn) { var v = sn.val() || {}; v.id = sn.key; h.event(v); }
            function pr(sn) { var v = sn.val() || {}, out = {}; Object.keys(v).forEach(function (k) { out[k] = { name: (v[k] || {}).name || "" }; }); h.presence(out); }
            function mt(sn) { h.meta(sn.val() || {}); }
            var fail = function (e) { if (hs && hs.fail) hs.fail(dbErr(e)); };
            q.on("child_added", msg, fail); q2.on("child_added", evn, fail);
            root.child("presence").on("value", pr, fail); root.child("meta").on("value", mt, fail);
            subs = [[q, "child_added", msg], [q2, "child_added", evn], [root.child("presence"), "value", pr], [root.child("meta"), "value", mt]];
            db.ref(".info/connected").on("value", reg);
            return function () { hs = null; };
          },
          send: function (text, gt, nm) {
            var key = root.child("messages").push().key, up = {};
            up["messages/" + key] = { uid: uid, name: nm, text: text, gt: gt, ts: SV.TIMESTAMP };
            up["lastSent/" + uid] = SV.TIMESTAMP;
            return root.update(up).catch(function (e) { throw { code: code(e) }; });
          },
          setName: function (nm) {
            var old = name; name = nm;
            root.child("presence/" + uid + "/name").set(nm).catch(function () {});
            if (old !== nm) root.child("events").push({ type: "rename", uid: uid, name: nm, old: old, at: SV.TIMESTAMP }).catch(function () {});
            if (leaveRef) leaveRef.onDisconnect().set({ type: "leave", uid: uid, name: nm, at: SV.TIMESTAMP }).catch(function () {});
          },
          leave: function () {
            if (left) return; left = true;
            db.ref(".info/connected").off("value", reg);
            subs.forEach(function (s) { s[0].off(s[1], s[2]); });
            try { root.child("presence/" + uid).onDisconnect().cancel(); } catch (e) {}
            if (leaveRef) { leaveRef.onDisconnect().cancel().catch(function () {}); leaveRef.set({ type: "leave", uid: uid, name: name, at: SV.TIMESTAMP }).catch(function () {}); }
            root.child("presence/" + uid).remove().catch(function () {});
          },
          /* The first phone that sees the game is over notes it; the chat is deleted an hour later. */
          markEnded: function () { root.child("meta/endedAt").set(SV.TIMESTAMP).catch(function () {}); },
          /* Recent finished games' channels that are past their hour are deleted (nobody else would). */
          sweep: function (ids) {
            ids.slice(0, 16).forEach(function (id) {
              if (String(id) === String(eventId)) return;
              var r = db.ref("channels/" + id);
              r.child("meta").once("value").then(function (s) { if (expired(s.val())) r.set(null); }).catch(function () {});
            });
          },
          deleteChannel: function () { root.set(null).catch(function () {}); }
        };
        /* On every (re)connection: the presence entry goes when the phone goes, a leave line is written for it by the
           server, and a join line now. A dropped connection shows as leave + join; sysLines hides quick ones. */
        function reg(s) {
          if (left || s.val() !== true) return;
          leaveRef = root.child("events").push();
          Promise.all([root.child("presence/" + uid).onDisconnect().remove(), leaveRef.onDisconnect().set({ type: "leave", uid: uid, name: name, at: SV.TIMESTAMP })])
            .then(function () { return root.child("presence/" + uid).set({ name: name, joinedAt: SV.TIMESTAMP }); })
            .then(function () { return root.child("events").push({ type: "join", uid: uid, name: name, at: SV.TIMESTAMP }); })
            .catch(function (e) { if (hs && hs.fail) hs.fail(dbErr(e)); });
        }
        return c;
      }).catch(function (e) { throw e && (e.closed || e.step) ? e : dbErr(e); });
    });
  }

  /* o: {demo, opensAt, finished, kickoff}. Resolves to a conn. */
  function connect(eventId, me, o) { return o.demo || !CHAT_FIREBASE ? demoConnect(eventId, me) : fbConnect(eventId, me, o); }
  function live() { return !!CHAT_FIREBASE; }

  return { stampFor: stampFor, dueAt: dueAt, isDue: isDue, pick: pick, needsTag: needsTag, playAt: playAt, dueTime: dueTime, opensAt: opensAt, phase: phase,
    cleanName: cleanName, cleanText: cleanText, canSend: canSend, colorOf: colorOf, mentions: mentions, suggest: suggest,
    sysLines: sysLines, lineText: lineText, connect: connect, live: live, friends: FRIENDS };
})();
