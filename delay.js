/* Delay Booth · The delay rule: when anything about a game may show (spec: delay-and-spoilers).

   The rule, in one place:
     due = when it reached the page (or, for plays the page didn't see arrive, when it happened
           plus ESPN's usual feed lag)  +  the user's delay
   Something may show once it is due. Everything that holds things back asks this file:
     Delay.isDue(t, now)        received at t: may it show now?
     Delay.happenedDue(w, now)  happened at w (ESPN's wallclock), never seen arriving: may it show now?
     Delay.receivedAt(p)        when a play counts as received (playTime)
     Delay.dueAt(p)             when a play may show (live animation lands it exactly then)
     Delay.newestDue(list, now) the newest saved snapshot ({t, ...}, oldest first) that may show
     Delay.waitMs(t, now)       how long until something received at t may show
   Plays, their text, a game's early state, Final, and the feed lag are built on these below.
   Loaded after core.js (it needs S, load, save, getJSON, API) and before every other page file.
   Only Delay is global; everything else in this file is private to it. */
var Delay=(function(){
"use strict";

var FEED_LAG_DEFAULT_S=20;      /* ESPN's usual feed lag, until the page has measured it */
var FEED_LAG_MAX_S=180;         /* a play that arrives later than this is a catch-up, not the usual lag */
var FEED_LAG_SAMPLES=25;        /* the lag estimate is the middle of this many recent measurements */
var SNAP_KEEP_EXTRA_MS=60000;   /* box scores are kept this much longer than the delay, as a margin */
var EARLY_FRESH_MS=180000;      /* a game's early state is usable this long after it was read */
var EARLY_RETRY_MS=60000;       /* and read again at most this often */
var FINAL_LONG_AGO_MS=12*3600*1000;   /* a game that kicked off this long ago ended long ago */
var FINAL_RETRY_MS=60000;       /* "has it ended a delay ago?" downloads at most this often per game */

/* ---------- the rule ---------- */
function delayMs(){return S.delay*1000}
function lagMs(){return lagEst()*1000}
/* Received at t (ms): due now? */
function dueBy(t,now){return t<=now-delayMs()}
/* Happened at w (ESPN's wallclock, ms) and never seen arriving: due now? */
function happenedDue(w,now){return w+lagMs()<=now-delayMs()}
/* The newest entry of a list of {t} (oldest first) that is due now, or null. */
function newestDue(list,now){
  for(var i=list.length-1;i>=0;i--){if(dueBy(list[i].t,now))return list[i]}
  return null;
}
function waitMs(t,now){return t+delayMs()-now}

/* ---------- the feed lag ----------
   Measured on each play seen arriving live (not on catch-ups); the middle value is used. */
function lagEst(){
  var a=S.lagSamples.slice().sort(function(x,y){return x-y});
  return a.length?a[Math.floor(a.length/2)]:FEED_LAG_DEFAULT_S;
}
function noteFeedLag(p,now){
  var w=Date.parse(p.wallclock); if(isNaN(w))return;
  var lag=(now-w)/1000; if(lag<0||lag>=FEED_LAG_MAX_S)return;
  S.lagSamples.push(Math.round(lag));
  if(S.lagSamples.length>FEED_LAG_SAMPLES)S.lagSamples.shift();
  save("db_lag",S.lagSamples);
}

/* ---------- plays ----------
   A play counts as received when the page first saw it (S.seen). Plays found on opening, or after a
   long gap (S.estimated), count from when they happened plus the feed lag, if that is earlier; a play
   without an ESPN time counts from when the page got it. */
function playTime(p){
  var seen=S.seen[p.id]||Date.now();
  if(!S.estimated[p.id])return seen;
  var w=Date.parse(p.wallclock);
  return isNaN(w)?seen:Math.min(seen,w+lagMs());
}
function playDueAt(p){return playTime(p)+delayMs()}
/* Which plays may show: every play up to the newest due one (so a due play never shows ahead of an
   earlier one still held). Plays: allPlays(j), in order. Reads only; no side effects. */
function visibleOf(plays,now){
  var last=-1, ids={};
  plays.forEach(function(p,i){if(dueBy(playTime(p),now))last=i});
  for(var i=0;i<=last;i++)ids[plays[i].id]=1;
  return {ids:ids,plays:plays,last:last};
}
/* Remember when each play first showed (S.shownAt), for syncing to the stream. Plays that were
   already due on opening, or found after a gap, get 0: they never appeared live here. */
function markShown(V,now){
  for(var i=0;i<=V.last;i++){
    var id=V.plays[i].id;
    if(!S.shownAt[id])S.shownAt[id]=S.loaded&&!S.estimated[id]?now:0;
  }
}

/* ---------- held text ----------
   ESPN sometimes edits a play's text after it is shown (a review ruling, the try result added to a TD).
   Each different text of a play is kept once, with the time the page first saw it (S.texts); the newest
   one that is due is shown (the first always, as the play itself is held by playTime). A text ESPN sends
   again (a stale copy from its caches) reuses its stored version instead of adding another.
   The held text is put back into p.text, so everything that reads the play sees it; ESPN's own text
   stays in p.espnText. This changes the play objects: call it before reading their text.
   Returns a short key that changes whenever a shown text changes (usually ""), for caches. */
function holdTexts(plays,now){
  var store=S.texts||(S.texts={}), key="";
  plays.forEach(function(p){
    if(!("espnText" in p))p.espnText=p.text;
    var raw=p.espnText, v=store[p.id];
    if(!v)v=store[p.id]=[{t:0,text:raw}];
    else if(!v.some(function(x){return x.text===raw}))v.push({t:now,text:raw});
    var k=heldIndex(v,now); p.text=v[k].text;
    if(k)key+=p.id+":"+k+";";
  });
  return key;
}
/* Which stored version shows now: the newest one that is due (the first always). */
function heldIndex(versions,now){
  var show=0;
  for(var i=1;i<versions.length;i++){if(dueBy(versions[i].t,now))show=i}
  return show;
}
/* ---------- box scores (stats tabs) ---------- */
/* Drop box scores older than needed: keep the newest one that is due, plus everything after it. */
function pruneSnaps(){
  var cut=Date.now()-delayMs()-SNAP_KEEP_EXTRA_MS, s=S.snaps, i=0;
  while(i<s.length-1&&s[i+1].t<cut)i++;
  if(i>0)S.snaps=s.slice(i);
}

/* ---------- a game as it stood one delay ago ----------
   From its play-by-play: the score, quarter, clock and team with the ball after the last play that
   happened at least your delay ago (plus the feed lag). Used right after opening, before anything
   collected is your delay old (other games in the list and ticker). EARLY caches it per game. */
var EARLY={};
function delayedState(j){
  var now=Date.now(), best=/** @type {any} */(null), a=0, h=0;
  allPlays(j).forEach(function(p){
    var w=Date.parse(p.wallclock);
    if(!isNaN(w)&&happenedDue(w,now)&&p.homeScore!=null){best=p;a=Math.max(a,+p.awayScore||0);h=Math.max(h,+p.homeScore||0)}
  });
  if(!best)return null;
  /* The highest score so far, as in the header (shownScore): ESPN sometimes sends its newest play as 0-0. */
  return {a:a,h:h,period:+((best.period||{}).number)||0,
    clock:((best.clock||{}).displayValue)||"",pos:ballAfter(best)};
}
function earlyOf(id){var E=EARLY[id];return E&&!E.loading&&Date.now()-E.t<EARLY_FRESH_MS?E:null}
function fetchEarly(id,done){
  var E=EARLY[id]; if(E&&(E.loading||Date.now()-E.t<EARLY_RETRY_MS))return;
  EARLY[id]={loading:1};
  getJSON(API+"/summary?event="+id).then(function(j){
    var d=/** @type {any} */(delayedState(j)); if(!d){delete EARLY[id];return}
    d.t=Date.now(); EARLY[id]=d; if(done)done(j);
  }).catch(function(){delete EARLY[id]});
}

/* ---------- Final ----------
   "Final" is only shown once the game ended at least your delay ago. Known-safe games are kept
   (FINALOK, saved) so this is checked once per game: from the game list's saved scoreboards if they
   already show it finished that long ago, otherwise from its play-by-play (last play's time, plus
   the feed lag). Pass j (the summary already loaded) to check the open game without fetching it. */
var FINALOK=load("db_finalok",{}), FINALTRY={};
function finalSafe(id){return !!FINALOK[id]}
/* May a game from the week's scoreboard (e) show as over? The one rule for the game list, the team card and
   the pregame page: known to have ended a delay ago, or kicked off so long ago that it ended long ago. */
function finalOk(e,now){return finalSafe(e.id)||now-Date.parse(e.date)>FINAL_LONG_AGO_MS}
function checkFinal(id,done,j){
  if(FINALOK[id])return;
  var now=Date.now();
  function ok(){FINALOK[id]=1;save("db_finalok",FINALOK);if(done)done()}
  /* The saved scoreboards cost nothing, so they are checked every time; only the download waits. */
  var hist=window.LS&&LS.hist||[];
  if(hist.some(function(x){return dueBy(x.t,now)&&x.m[id]&&x.m[id].st==="post"}))return ok();
  if(!j&&FINALTRY[id]&&now-FINALTRY[id]<FINAL_RETRY_MS)return;
  if(j)return endedDue(j)&&ok();     /* the open game: its play-by-play is already here */
  FINALTRY[id]=now;
  getJSON(API+"/summary?event="+id).then(function(x){if(endedDue(x))ok()}).catch(function(){});
}
/* The game's last play happened at least one delay (plus the feed lag) ago. */
function endedDue(j){
  var last=0;
  allPlays(j).forEach(function(p){var w=Date.parse(p.wallclock);if(!isNaN(w)&&w>last)last=w});
  return !!last&&happenedDue(last,Date.now());
}

/* The API for the rest of the page. known: what has been learnt per game (for the checks to reset). */
return {
  ms:delayMs, lagMs:lagMs, isDue:dueBy, happenedDue:happenedDue, newestDue:newestDue, waitMs:waitMs,
  receivedAt:playTime, dueAt:playDueAt, visible:visibleOf, markShown:markShown, holdTexts:holdTexts,
  noteFeedLag:noteFeedLag, lagEst:lagEst, pruneSnaps:pruneSnaps,
  stateAt:delayedState, early:earlyOf, fetchEarly:fetchEarly, finalSafe:finalSafe, finalOk:finalOk, checkFinal:checkFinal,
  known:{finalOk:FINALOK, finalTry:FINALTRY, early:EARLY}
};
})();
