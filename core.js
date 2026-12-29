/* Delay Booth · State, settings, simulation, polling and broadcast crews. */
"use strict";
/* A content blocker can stop monitor.js: the page then runs without error reports instead of breaking on them. */
if(typeof Monitor==="undefined")window.Monitor=/** @type {any} */({problem:function(){},fail:function(){}});
var API="https://site.api.espn.com/apis/site/v2/sports/football/nfl";
/* Simulation: add ?sim=1 (optionally &speed=1|2|4|16 and &from=1..4) to replay a finished game as if
   it were live. Plays are released one by one, spaced like the real game (breaks capped at 40 s),
   so the delay, heads-up and live animation behave as in a real game. Stats are hidden (final). */
var SIM=/[?&]sim=1\b/.test(location.search)?{speed:+((location.search.match(/[?&]speed=(\d+)/)||[])[1]||2),from:+((location.search.match(/[?&]from=(\d)/)||[])[1]||1)}:null;
var SIM_GAP_MIN_MS=2500;    /* plays are released at least this far apart */
var SIM_GAP_MAX_MS=40000;   /* breaks between plays (timeouts, quarters) are shortened to this */
var SIM_LEAD_IN_MS=6000;    /* a jump to a quarter starts this long (game time) before its first play */
function simView(full){
  if(full){
    var plays=[];
    drivesOf(full).forEach(function(d){(d.plays||[]).forEach(function(p){plays.push(p)})});
    plays.sort(function(a,b){return (+a.sequenceNumber||0)-(+b.sequenceNumber||0)});
    var t=0,pw=null,at={};
    plays.forEach(function(p){
      var w=Date.parse(p.wallclock);
      if(pw!=null&&!isNaN(w))t+=Math.max(SIM_GAP_MIN_MS,Math.min(SIM_GAP_MAX_MS,w-pw));
      if(!isNaN(w))pw=w;
      at[p.id]=t;
    });
    /* Game clock: SIM.at = each play's time in the real game (ms); first[q] = the first play of quarter q. */
    SIM.at=at; SIM.first={};
    [1,2,3,4,5].forEach(function(q){var s0=plays.filter(function(p){return ((p.period||{}).number||0)>=q})[0];if(s0)SIM.first[q]=at[s0.id]});
    SIM.total=plays.length; SIM.src=full;
    if(SIM.base==null)simStartAt(SIM.from);
  }
  var el=simNow(), src=SIM.src, out=[], n=0;
  drivesOf(src).forEach(function(d){
    var ps=(d.plays||[]).filter(function(p){return SIM.at[p.id]<=el});
    if(ps.length){n+=ps.length;out.push(Object.assign({},d,{plays:ps}))}
  });
  var done=n>=SIM.total, j=Object.assign({},src);
  j.drives={previous:done?out:out.slice(0,-1),current:done?null:out[out.length-1]||null};
  j.header=JSON.parse(JSON.stringify(src.header||{}));
  var c=((j.header.competitions||[])[0]||{});c.status=c.status||{};c.status.type=Object.assign({},c.status.type||{},{state:done?"post":"in"});
  j.boxscore=null;
  return j;
}
/* The simulation's clock runs in game time: base (game ms) at anchor (wall time), times the speed.
   Changing the speed keeps the clock where it is; jumping to a quarter restarts the game view there.
   Both update the address (so a reload keeps them) without reloading the page. */
function simNow(){return SIM.base+(Date.now()-SIM.anchor)*SIM.speed}
function simStartAt(q){var f=SIM.first&&(SIM.first[q]!=null?SIM.first[q]:SIM.first[1]);SIM.base=(f||0)-SIM_LEAD_IN_MS*SIM.speed;SIM.anchor=Date.now()}
function simUrl(){try{history.replaceState(null,"",location.pathname+"?sim=1&speed="+SIM.speed+"&from="+SIM.from+(/[?&]chart=2d\b/.test(location.search)?"&chart=2d":"")+location.hash)}catch(e){}}
function simSetSpeed(v){if(!SIM||v===SIM.speed)return;if(SIM.base!=null){SIM.base=simNow();SIM.anchor=Date.now()}SIM.speed=v;simUrl();simBar()}
function simJump(q){
  if(!SIM)return; SIM.from=q; simUrl(); simBar();
  if(!SIM.src){SIM.base=null;return}
  simStartAt(q);
  if(S.live)endLive(); if(S.replay&&typeof stopReplay==="function")stopReplay();
  S.sum=null;S.seen={};S.estimated={};S.shownAt={};S.texts={};S.synced={};S.loaded=false;S.snaps=[];S.keys={};S.liveDone={};S.lastOk=0;
  if(typeof dongSimJump==="function")dongSimJump();
  poll();
}
/* The 3D drive chart is the default; ?chart=2d forces the flat chart. If 3D can't load, the
   flat chart is used automatically. (The name TEST3D is kept from the test-page days.) */
var TEST3D=!/[?&]chart=2d\b/.test(location.search);
function load(k,d){try{var v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch(e){return d}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
var S={
  delay:load("db_delay",45), dongMode:load("db_dong","sound"), sounds:load("db_sounds",true), teams:load("db_teams",{}), linger:load("db_linger",1), lead:load("db_lead",5), liveDone:{}, live:null, view:"list", favs:(function(){var v=load("db_favs",null);if(Array.isArray(v))return v;var f=load("db_fav",load("db_team","LAR")||"");return f?[f]:[]})(),
  lagSamples:load("db_lag",[]), statTab:"team", wantWake:load("db_wake",false),
  pick:"", eventId:null, sum:null, sumVer:0, state:"pre",
  seen:{}, estimated:{}, shownAt:{}, texts:{}, synced:{}, loaded:false, lastOk:0, nextPollAt:0, snaps:[], err:"", schedule:[],
  tab:"drives", keys:{}, crews:null,
  V:null,            /* which plays show now (Delay.visible), kept by render() */
  chartDrive:null,   /* the earlier drive being looked at, null = the newest */
  engine:null,       /* the page's chart: "3d", "2d" or null before the first one (DriveCore.still) */
  spec3d:null,       /* what the shown chart was drawn from */
  replay:null,       /* the drive card playing or stepping, null = still picture */
  pfHook:0,          /* set once the page redraws when photos arrive */
  no3d:false         /* 3D failed: flat charts from now on */
};
var $=function(id){return document.getElementById(id)};
/* A file kept only in the site root (crews.json, players.json, the sounds; list: scripts/shared.sh):
   the beta/ and lab/ copies load it from "../". */
function rootUrl(n){return (/\/(beta|lab)\/[^\/]*$/.test(location.pathname)?"../":"")+n}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function getJSON(url){return fetch(url,{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json()})}

/* ---------- polling ----------
   Every play is held back for the full delay from the moment this page first
   receives it, so ESPN's quick corrections land before the play is shown (delay.js). */
var GAME_CATCHUP_GAP_MS=30000;   /* after a gap this long between good polls (phone asleep, offline), new plays
                               are timed from when they happened, like plays found on opening */
var GAME_POLL_MS={live:6000,simLive:2500,post:120000,simPost:5000,other:60000,error:15000};   /* time to the next poll */
var timer=null;
/* Reported to the owner (monitor.js) when the feed keeps failing or a live game stops getting new plays. */
var FEED_FAILS_REPORT=3;              /* this many failed polls in a row (not counting being offline) */
var FEED_STALL_REPORT_MS=20*60000;    /* a game in play with no new play for this long (not before kickoff, at halftime or in a delay) */
var feedFails=0, lastNewPlayAt=0;
function feedHealth(ok,j,err,newPlays,now,e){
  if(SIM||typeof Monitor==="undefined")return;
  if(!ok){
    if(err==="Offline"){feedFails=0;return}
    /* Only a short code goes in the details; a page bug ("other") sends its error, for the file and line. */
    var m=/^HTTP (\d{3})$/.exec(err||""), code=m?"HTTP_"+m[1]:"other";
    if(++feedFails===FEED_FAILS_REPORT)Monitor.problem("feed-failing",{fails:feedFails,error:code},m?null:e);
    return;
  }
  feedFails=0;
  /* The stall clock only runs while the game is in play: before kickoff, at halftime and in a delay it restarts. */
  var st=(hdrComp(j).status||{}).type||{}, playing=st.state==="in"&&!/HALFTIME|DELAY/.test(st.name||"");
  if(newPlays||!lastNewPlayAt||!playing)lastNewPlayAt=now;
  if(playing&&now-lastNewPlayAt>FEED_STALL_REPORT_MS)
    Monitor.problem("feed-stalled",{minutes:Math.round((now-lastNewPlayAt)/60000),status:st.name||""});
}
function poll(){
  clearTimeout(timer);
  if(S.view!=="game"||!S.pick)return;
  var id=S.pick;
  Promise.resolve().then(function(){
    if(id!==S.eventId){lastNewPlayAt=0;feedFails=0;S.eventId=id;S.sum=null;S.seen={};S.estimated={};S.shownAt={};S.texts={};S.synced={};S.loaded=false;S.snaps=[];S.keys={};S.chartDrive=null}
    if(SIM&&SIM.src&&SIM.id===id){if(!DG.sim)dongSimSetup(SIM.src);return simView()}
    return getJSON(API+"/summary?event="+id).then(function(j){if(!SIM)return j;SIM.src=null;SIM.id=id;SIM.base=null;return simView(j)});
  }).then(function(j){
    if(id!==S.pick)return;
    var now=Date.now();
    var catchUp=!S.loaded||(S.lastOk&&now-S.lastOk>GAME_CATCHUP_GAP_MS), fresh=0;
    allPlays(j).forEach(function(p){
      if(!p.id||S.seen[p.id])return;
      S.seen[p.id]=now; fresh++;
      if(catchUp)S.estimated[p.id]=1;
      else Delay.noteFeedLag(p,now);
    });
    S.loaded=true; S.sum=j; S.sumVer++; S.err=""; S.lastOk=now;
    S.state=(((hdrComp(j).status||{}).type||{}).state)||"pre";
    /* Box scores for the stats tabs, kept with when they arrived; a box score that didn't change since
       the last one isn't kept again (the stats tab shows the same numbers either way). */
    /* Before kickoff ESPN's box score holds season averages, not this game's stats: not kept (the stats tab shows them as season averages). */
    if(j.boxscore&&S.state!=="pre"){
      var bk=JSON.stringify(j.boxscore), lastSnap=S.snaps[S.snaps.length-1];
      if(!lastSnap||lastSnap.key!==bk)S.snaps.push({t:now,box:j.boxscore,key:bk});
    }
    Delay.pruneSnaps();
    feedHealth(true,j,"",fresh,now);
  }).catch(function(e){
    S.err=(e&&/fetch|network|load/i.test(e.message||""))?"Offline":(e.message||"Feed error");
    if(id===S.pick)feedHealth(false,null,S.err,0,Date.now(),e);
  }).then(function(){
    if(S.view!=="game"||S.pick!==id)return;
    var wait=pollWait();
    S.nextPollAt=Date.now()+wait;
    timer=setTimeout(poll,wait);
    render();
  });
}
function pollWait(){
  if(S.err)return GAME_POLL_MS.error;
  if(S.state==="in")return SIM?GAME_POLL_MS.simLive:GAME_POLL_MS.live;
  if(S.state==="post")return SIM?GAME_POLL_MS.simPost:GAME_POLL_MS.post;
  return GAME_POLL_MS.other;
}
/* Broadcast crews, refreshed every few hours by a GitHub job from 506sports.com. */
function loadCrews(){
  fetch(rootUrl("crews.json")+"?t="+Date.now(),{cache:"no-store"}).then(function(r){return r.ok?r.json():null})
    .then(function(c){if(c){S.crews=c;S.keys.info=null;render()}}).catch(function(){});
}
function crewFor(j,T){
  if(!S.crews||!T.away||!T.home)return null;
  var h=j.header||{}, wk=(h.week!=null?+h.week:null), yr=((h.season||{}).year!=null?+h.season.year:null);
  var m=(S.crews.games||[]).filter(function(g){
    var teams=(g.away===T.away.ab&&g.home===T.home.ab)||(g.away===T.home.ab&&g.home===T.away.ab);
    return teams&&(wk==null||!g.week||g.week===wk)&&(yr==null||!g.season||g.season===yr);
  });
  return m[0]||null;
}

/* ---------- sheets: one component ----------
   Every .sheet (and the ticker view, .dongview) gets the same grab handle and swipe-down-to-close, whatever its content.
   Its header is .sheethead (✕ top left, title, actions top right); the sheet's own ✕ does the closing (the ticker view
   closes whole, even from a drawing). A drag starts only on the handle or the header, never on the content, so lists keep
   scrolling. Past 30% of its height, or a fast flick, it closes with the usual slide; otherwise it snaps back. */
var SHEET_DRAG_FRACTION=0.3, SHEET_FLICK_PX_PER_MS=0.6;
document.querySelectorAll(".sheet,.dongview").forEach(function(sh){
  var host=sh.classList.contains("dongview")?sh.firstElementChild:sh;
  var g=document.createElement("div"); g.className="grip"; g.setAttribute("aria-hidden","true"); host.insertBefore(g,host.firstChild);
  var d=null;
  function dismiss(){if(typeof sh._dismiss==="function")sh._dismiss();else{var x=sh.querySelector(".sx");if(x)x.click()}}
  function start(e){
    if(sh.hidden||e.target.closest("button")||getComputedStyle(g).display==="none")return;
    d={y:e.clientY,dy:0,id:e.pointerId,last:e.clientY,lt:e.timeStamp,v:0};
    try{e.currentTarget.setPointerCapture(e.pointerId)}catch(x){}
    sh.classList.add("drag");
  }
  function move(e){
    if(!d||e.pointerId!==d.id)return;
    d.dy=Math.max(0,e.clientY-d.y);
    var dt=e.timeStamp-d.lt; if(dt>0)d.v=(e.clientY-d.last)/dt;
    d.last=e.clientY; d.lt=e.timeStamp;
    sh.style.transform="translateY("+d.dy+"px)";
  }
  function end(e){
    if(!d||e.pointerId!==d.id)return;
    var go=d.dy>sh.getBoundingClientRect().height*SHEET_DRAG_FRACTION||d.v>SHEET_FLICK_PX_PER_MS;
    sh.classList.remove("drag"); d=null;
    if(go)dismiss();
    sh.style.transform="";
  }
  [g,sh.querySelector(".sheethead,.dvh")].forEach(function(h){
    if(!h)return;
    h.addEventListener("pointerdown",start); h.addEventListener("pointermove",move);
    h.addEventListener("pointerup",end); h.addEventListener("pointercancel",end);
  });
});
