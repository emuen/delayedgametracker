/* Delay Booth · Rendering the game view: score bar, drive list, chart choice. */
"use strict";
/* Feed banner after this long without fresh data from ESPN in a live game; drive results where the ball changed hands (shown red). */
var STALE_FEED_MS=90000, TURNOVER_RES=/^(Interception|Fumble|Downs|Missed FG|Blocked FG|Blocked punt)$/;
/* Counted from when the page was last brought back on screen too, so unlocking the phone doesn't flash the banner before the next poll. */
var STALE_BACK_AT=Date.now();
document.addEventListener("visibilitychange",function(){if(!document.hidden)STALE_BACK_AT=Date.now()});
/* ---------- render ---------- */
function render(){
  if(S.view!=="game")return;
  var now=Date.now();
  $("delayVal").textContent=fmtDelay(S.delay);
  chips();
  var st=$("status"), retry=$("retry");
  retry.hidden=!S.err; $("statusrow").classList.toggle("err",!!S.err);
  if(S.err){
    var secs=Math.max(0,Math.ceil((S.nextPollAt-now)/1000));
    st.textContent=(S.err==="Offline"?"Offline":S.err)+" · retrying in "+secs+"s"+(S.sum?" · showing last update":"");
    st.className="status err";
  }
  if(!S.sum){$("statusrow").classList.remove("stale");   /* the last game's banner says nothing about this one */
    $("mid").innerHTML=(S.err?"Offline":"Loading")+"<small>&nbsp;</small>";
    $("drives").innerHTML='<div class="empty">'+(S.err?"Waiting for the feed to come back.":"Loading the game…")+'</div>';
    return;
  }
  var j=S.sum, T=viewCache("teams",j,"",function(){return teamsOf(j)});
  /* The delay (delay.js), step by step: */
  var plays=viewCache("plays",j,"",function(){return allPlays(j)});
  var texts=Delay.holdTexts(plays,now);   /* 1. each play's text as it stood one delay ago, put back into p.text (changes the play objects) */
  var V=Delay.visible(plays,now);         /* 2. which plays may show now (reads only) */
  Delay.markShown(V,now);                 /* 3. note when each play first showed (S.shownAt, for "Just happened on TV") */
  var lastP=V.plays[V.last]; S.V=V;
  /* What only changes with the plays shown, their texts, the game state, the tapped drive or light/dark. */
  var shownKey=V.last+"|"+texts+"|"+S.state+"|"+S.chartDrive+"|"+isDark();
  if(window.Players){Players.warm([T.away&&T.away.ab,T.home&&T.home.ab]);
    if(!S.pfHook){S.pfHook=1;Players.onChange(function(){if(S.view==="game"){S.keys.drives=null;render()}})}}   /* redraw the still picture when photos arrive */   /* headshots of both teams, ready before they're needed */
  var allShown=V.plays.length>0&&V.last===V.plays.length-1;
  /* Game over on screen: ESPN says it's over, every play is shown, and the game ended at least your delay ago */
  if(S.state==="post"&&allShown&&!Delay.finalSafe(S.pick))Delay.checkFinal(S.pick,null,j);
  var over=S.state==="post"&&allShown&&Delay.finalSafe(S.pick);
  var L=viewCache("drive",j,shownKey,function(){return latestDrive(j,T,V)});
  $("awayAb").textContent=T.away?T.away.ab:"AWAY"; $("homeAb").textContent=T.home?T.home.ab:"HOME";
  teamTap($("awayAb"),T.away&&T.away.ab); teamTap($("homeAb"),T.home&&T.home.ab);
  var TCh=badgeColors(j,T);
  ["away","home"].forEach(function(k){
    var el=$(k+"Ab"), c=T[k]&&TCh[T[k].id], edge=!!(c&&c.edge);
    if(!c&&T[k]){   /* no readable colour: the team's own colour, with a light edge */
      var cc=(hdrComp(j).competitors||[]).filter(function(x){return x.homeAway===k})[0], col=cc&&cc.team&&cc.team.color;
      if(col){c={bg:"#"+String(col).replace("#",""),ink:DriveCore.role("team-ink-light")};edge=true}
    }
    el.style.boxShadow=edge?"inset 0 0 0 1px var(--team-edge)":"";
    if(c){el.style.setProperty("--tc",c.bg);el.style.setProperty("--tci",c.ink)}
    else{el.style.removeProperty("--tc");el.style.removeProperty("--tci")}
  });
  var started=V.plays.length||S.state!=="pre";
  var sc=shownScore(V.plays,V.last);
  $("awayPts").textContent=String(sc?sc.a:(started?0:"–"));
  $("homePts").textContent=String(sc?sc.h:(started?0:"–"));
  finalPlates(sc,over);

  var tol=viewCache("timeouts",j,shownKey,function(){return timeoutsLeft(j,T,V)}), showTol=!!tol&&!over;
  ["away","home"].forEach(function(k){var el=$(k+"Tol");if(!el)return;el.classList.toggle("on",showTol);if(!tol)return;
    var h="";for(var i=0;i<tol.max;i++)h+='<i'+(i>=tol[k]?' class="used"':'')+'></i>';el.innerHTML=h;el.setAttribute("aria-label",tol[k]+" timeouts left")});
  var mid=$("mid"), posId=null;
  if(S.state==="pre"&&!V.plays.length){
    var d=new Date(hdrComp(j).date||now);
    mid.innerHTML="Kickoff<small>"+esc(d.toLocaleString(undefined,{weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}))+"</small>";
  }else if(over){
    mid.innerHTML="Final<small>&nbsp;</small>";
  }else if(lastP){
    var c=clockText(lastP);
    mid.innerHTML=esc(c.q+" "+c.clk);
    var rp=null; for(var k=V.last;k>=0;k--){if(!isNonPlay(V.plays[k])){rp=V.plays[k];break}}
    var e=rp&&rp.end;
    if(e&&e.down>0&&e.downDistanceText&&!rp.scoringPlay){posId=teamIdOf(e)||teamIdOf(rp.start)}
  }else{
    mid.innerHTML="Waiting<small>for the first play</small>";
  }
  $("scoreRow").classList.toggle("known",!!posId);
  $("awayBox").classList.toggle("pos",!!(posId&&T.away&&T.away.id===posId));
  $("homeBox").classList.toggle("pos",!!(posId&&T.home&&T.home.id===posId));

  if(!staleBanner(st,over,now)&&!S.err){st.className="status";
    st.textContent=over?"Game over. Everything is shown."
      :S.state==="pre"&&!V.plays.length?"Pre-game · checking every minute"
      :"Live · in sync";
  }
  var dk=S.sumVer+"|"+V.last+"|"+S.state+"|"+over+"|"+Math.floor(now/30000);
  if(S.keys.drives!==dk&&!S.replay&&!(S.live&&S.live.attached)){S.keys.drives=dk;renderDrives(j,T,V,L,over)}
  liveTick(j,T,V);
  if(S.keys.info!==S.sumVer){S.keys.info=S.sumVer;renderInfo(j)}
  renderStats(j,T,over);
}

/* Final: the losing team's plate steps back (only once the end has reached your stream). */
function finalPlates(sc,over){
  var aS=sc?+sc.a||0:0, hS=sc?+sc.h||0:0;
  $("scoreRow").classList.toggle("post",!!over&&aS!==hS);
  $("awayBox").classList.toggle("lose",!!over&&aS<hS); $("homeBox").classList.toggle("lose",!!over&&hS<aS);
}
/* Stale feed: live, no error, but no answer from ESPN for a while; the banner says so (a feed that answers with the same frozen game is not shown here: monitor.js reports it). True while it shows. */
function staleBanner(st,over,now){
  var stale=!S.err&&!over&&S.state==="in"&&!!S.lastOk&&now-Math.max(S.lastOk,STALE_BACK_AT)>STALE_FEED_MS;
  $("statusrow").classList.toggle("stale",stale);
  if(stale){st.className="status";st.textContent="No answer from ESPN for "+Math.max(1,Math.round((now-S.lastOk)/60000))+" min"}
  return stale;
}
/* The retry button under the score, shown while the feed is failing. */
$("retry").onclick=function(){$("status").textContent="Retrying…";poll()};

/* Work that only changes with new data (backlog M-004): render() runs every second, but the plays,
   the current drive's rows, the team colours and the timeouts are only worked out again when the
   summary (j), or what is shown of it (key), changes. The clock and countdowns still update every second. */
var VIEW={};
function viewCache(name,j,key,make){
  var c=VIEW[name];
  if(c&&c.j===j&&c.key===key)return c.v;
  var v=make(); VIEW[name]={j:j,key:key,v:v};
  return v;
}
function isDark(){return !!(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches)}
/* Makes a team badge open the team card (teamcard.js): the same data-team attributes TeamCard.attr writes. */
function teamTap(el,ab){
  if(!el||typeof TeamCard==="undefined")return;
  if(ab&&Teams.id(ab)){el.setAttribute("data-team",ab);el.setAttribute("role","button");el.tabIndex=0;el.setAttribute("aria-label",Teams.name(ab)+": schedule and roster")}
  else{el.removeAttribute("data-team");el.removeAttribute("role");el.removeAttribute("tabindex");el.removeAttribute("aria-label")}
}
/* The score badges' team colours (feed.js teamColors), per summary and light/dark. */
function badgeColors(j,T){return viewCache("badges",j,isDark(),function(){return teamColors(j,T,true)})}

function renderDrives(j,T,V,L,over){
  var drives=drivesOf(j), cur=(j.drives||{}).current, html=[], now=Date.now(), TC=badgeColors(j,T);
  var newest=null, syncId=null;
  for(var k=V.last;k>=0;k--){if(!isNonPlay(V.plays[k])){newest=V.plays[k];break}}
  if(newest&&S.shownAt[newest.id]&&now-S.shownAt[newest.id]<120000&&!S.synced[newest.id]&&S.state!=="post")syncId=newest.id;
  var latestId=null;
  drives.forEach(function(d){if((d.plays||[]).some(function(p){return V.ids[p.id]}))latestId=d.id});
  drives.forEach(function(d){
    var all=(d.plays||[]).filter(function(p){return !isOfficialTO(p)}), vis=all.filter(function(p){return V.ids[p.id]});
    if(!vis.length)return;
    var dst=driveState(d,vis,all,cur), done=dst.ended;
    var tm=(d.team&&d.team.abbreviation)||(T.byId[String((d.team||{}).id)]||{}).ab||"";
    var res=done?dst.label:"In progress", lost=done&&!dst.scored&&TURNOVER_RES.test(res||"");
    var nReal=vis.filter(function(p){return !isNonPlay(p)}).length;
    var allShown=vis.length===all.length&&!(cur&&d.id===cur.id&&S.state!=="post");
    var desc=done?((allShown&&d.description)||nReal+" play"+(nReal===1?"":"s")):nReal+" play"+(nReal===1?"":"s")+" so far";
    var start=d.start||{}, sc=done&&dst.scored, sClock=clockText(start);
    var startTx=(start.text?"From "+start.text:"")+(sClock.q?" · "+sClock.q+" "+sClock.clk:"");
    var tc=TC[String((d.team||{}).id)], style=teamCss(tc);
    var q=((d.start||{}).period||{}).number||((vis[0]||{}).period||{}).number||0;
    /* One row per drive (owner's choice, Dec 2026): the chart is where a drive is read, so a row only
       picks which drive the chart shows. The row in the chart is marked. */
    var on=!!(L&&L.d&&L.d.id===d.id);
    html.push({q:q,h:'<button class="drive'+(sc?" sc":"")+(on?" on":"")+'" data-k="'+esc(d.id)+'"'+(on?' aria-current="true"':'')+style+'><span class="dt">'+esc(tm)+'</span><span class="dd">'+esc(desc)+(startTx?"<br>"+esc(startTx):"")+'</span><span class="dr'+(done?(sc?" sc":lost?" to":""):" live")+'">'+esc(res)+'</span></button>'});
  });
  /* "Just happened on TV" for the newest play, under the card (it used to sit in the play list). */
  var sync=syncId?'<div class="syncrow"><button class="tvsync" data-sync="'+esc(syncId)+'">Just happened on TV</button></div>':"";
  /* Looking at an earlier drive: the chart stays on it (no live animation) until Back to live.
     Once the game is over on screen (a delay after the end) there is no live drive, so no bar (owner, Dec 2026). */
  var back=!over&&S.chartDrive&&L&&L.d&&L.d.id!==latestId?'<div class="tolive"><span>Earlier drive</span><button class="tolive-b" data-live>Back to live drive</button></div>':"";
  var box=$("drives"), cc=$("chatCard"), inChat=!!(cc&&window.ChatUI&&ChatUI.hostsCard());
  var keepH=chartImgHeight(box);
  if(cc)cc.innerHTML="";
  /* Before kickoff: one page (no Drives/Stats tabs), the game info below it. */
  var pg=!html.length&&S.state==="pre"&&window.Pregame?Pregame.html(j,T):"";
  box.closest("main").classList.toggle("pregame",!!pg);
  if(pg){box.innerHTML=pg;return}
  if(!html.length){box.innerHTML='<div class="empty">'+(S.state==="pre"?"Kickoff soon. Start DAZN at kickoff, then match the first play using the delay buttons above.":"Holding plays back by "+fmtDelay(S.delay)+". The first one shows up when your stream reaches it.")+'</div>';return}
  var list=[], lastQ=null;
  html.reverse().forEach(function(x){if(x.q!==lastQ&&x.q){list.push('<h4 class="qhead">'+esc(qLabel(x.q))+'</h4>');lastQ=x.q}list.push(x.h)});
  /* With the chat open on a phone, the current drive card sits at the top of the chat sheet (chatui.js). */
  if(inChat){box.innerHTML=sync+list.join("");cc.innerHTML=L?back+fieldChart(L):""}
  /* The card sticks to the top once scrolled there and the drive list scrolls under it (owner, Dec 2026). */
  else{box.innerHTML=chartPin(box,L,back,sync)+list.join("");holdChartHeight(box,keepH)}
  var cardEl=(inChat?cc:box).querySelector(".dcard");
  if(cardEl&&S.spec3d)DriveCard.bind(cardEl,S.spec3d,{onBusy:function(on,card){
    if(on){if(S.live)endLive();S.replay=card}
    else{if(S.replay===card)S.replay=null;S.keys.drives=null;render()}}});
}

/* The card, its Back to live bar and "Just happened on TV", pinned at the top once scrolled there (stays "stuck" across redraws). */
function chartPin(box,L,back,sync){return '<div class="chartpin'+(box.querySelector(".chartpin.stuck")?" stuck":"")+'">'+(L?back+fieldChart(L):"")+sync+'</div>'}
/* Is the chart pinned on this screen (not on short ones), and how far down? Read from the page's styles once per
   screen size: scrolling asks many times a second. */
var PIN_CSS=null;
function pinCss(p){if(!PIN_CSS){var c=getComputedStyle(p);PIN_CSS={sticky:c.position==="sticky",top:parseFloat(c.top)||0}}return PIN_CSS}
/* The pinned chart gets a shadow once it is stuck at the top, so the rows clearly pass under it. */
function pinCheck(){
  var p=S.view==="game"?document.querySelector("#drives .chartpin"):null; if(!p)return;
  var c=pinCss(p); p.classList.toggle("stuck",c.sticky&&window.scrollY>0&&p.getBoundingClientRect().top<=c.top+0.5);
}
window.addEventListener("scroll",pinCheck,{passive:true});
window.addEventListener("resize",function(){PIN_CSS=null;pinCheck()});
function chartImgHeight(box){var i=/** @type {HTMLImageElement|null} */(box.querySelector("#c3d img"));return i?i.offsetHeight:0}
/* A new chart picture takes a moment to decode: its holder keeps the old picture's height meanwhile, so the
   page (and the list under the pinned chart) doesn't jump on every redraw. */
function holdChartHeight(box,h){
  var img=/** @type {HTMLImageElement|null} */(box.querySelector("#c3d img")); if(!h||!img||img.complete)return;
  var hold=/** @type {HTMLElement} */(img.parentNode), free=function(){hold.style.minHeight=""};
  hold.style.minHeight=h+"px"; img.addEventListener("load",free,{once:true}); img.addEventListener("error",free,{once:true});
}

/* Drive chart in the style of the newer NFL Game Center: the field seen at an angle,
   away end zone on the left and home on the right in team colours. Passes and kicks
   arc through the air, runs and penalties run along the turf (newest play nearest),
   a football at the ball spot, blue line of scrimmage and yellow line to gain. */
function playKind(r){
  if(r.forceKind)return r.forceKind;
  if(r.kind==="kick")return "kick"; if(r.kind==="ret")return "ret";
  var ty=((r.p||{}).type||{}).text||"", t=r.text!=null?r.text:ftext((r.p||{}).text), t0=t.split(/TWO-POINT CONVERSION/i)[0];
  /* A foul with no play is a penalty whatever ESPN's type says; offsetting fouls are their own kind. */
  if(isOffsetting(t))return "off";
  if(isNullified(t))return "pen";
  if(r.fumble)return /pass|sack|scramble/i.test(t0)?"pass":"run";
  if(/\bINTERCEPTED\b|^Interception return by\b/i.test(t0)||(/interception/i.test(ty)&&!/\bfumble\b/i.test(t0)))return "to";
  if(/fumble recovery \(opponent\)|fumble return|opp fumble/i.test(ty)&&!/touchdown/i.test(ty))return "to";
  if(/fumble return touchdown|sack opp fumble/i.test(ty))return "to";
  if(/penalty/i.test(ty)&&/PENALTY/i.test(t0))return "pen";
  if(/pass|sack|scramble/i.test(ty.replace(/two.?point.*/i,"")+" "+t0))return "pass";
  return "run";
}
function clockSecs(p){var m=String(((p||{}).clock||{}).displayValue||"").match(/^(\d+):(\d+)$/);return m?+m[1]*60+(+m[2]):null}
function driveTime(L){
  var ps=L.real; if(ps.length<2)return "";
  var a=ps[0], b=ps[ps.length-1], ca=clockSecs(a), cb=clockSecs(b), pa=((a.period||{}).number)||0, pb=((b.period||{}).number)||0;
  if(ca==null||cb==null||!pa||!pb)return "";
  var t=pa===pb?ca-cb:ca+(pb-pa-1)*900+(900-cb);
  return t>0?Math.floor(t/60)+":"+String(t%60).padStart(2,"0"):"";
}
/* The drive chart: 3D when three.js and WebGL work (and ?chart=2d isn't set), otherwise the flat
   chart (chart2d.js) with the same spec, conventions and animation. The old SVG drawing below is
   only a last resort if the chart scripts didn't load. */
function fieldChart(L){return window.DriveCore&&window.Chart2D?fieldChart3D(L):""}
function chartEngine(){return S.engine==="3d"&&window.Chart3D?window.Chart3D:window.Chart2D}
/* Drive chart: turns the drive into a scene description for chart3d.js / chart2d.js. */

/* Timeouts left, counted only from what's shown at the delay: 3 a half (2 in regular-season overtime).
   A team's own "Timeout #n by XX" plays, plus a lost challenge ("… challenged …, (Timeout #n.)"). */
function timeoutsLeft(j,T,V){
  if(!T.away||!T.home||!V.plays.length)return null;
  var cur=((V.plays[V.last]||{}).period||{}).number||1, half=function(q){return q<=2?1:q<=4?2:3}, h=half(cur);
  var post=+(((j.header||{}).season||{}).type)===3, max=h===3&&!post?2:3, used={away:0,home:0};
  function side(ab){ab=ab2(ab);return ab===T.away.ab?"away":ab===T.home.ab?"home":null}
  function byName(n){n=n.toLowerCase();var hit=["away","home"].filter(function(k){var t=T[k];return [t.dn,t.loc+" "+t.nm,t.nm].some(function(x){return x&&x.toLowerCase()===n})});
    if(hit.length===1)return hit[0];hit=["away","home"].filter(function(k){return (T[k].loc||"").toLowerCase()===n});return hit.length===1?hit[0]:null}
  for(var i=0;i<=V.last;i++){
    var p=V.plays[i]; if(half(((p.period||{}).number)||1)!==h)continue;
    var t=String(p.text||""), m, k=null;
    if(/official|tv timeout/i.test(t+" "+((p.type||{}).text||"")))continue;
    if((m=/^\s*Timeout #\d+ by ([A-Z]{2,4})\b/i.exec(t)))k=side(m[1].toUpperCase());
    else if(/\(Timeout #\d+\.\)/.test(t)&&(m=/((?:[A-Z][a-z]+\s){0,2}(?:[A-Z][a-z]+|49ers)) challenged/.exec(t)))k=byName(m[1]);
    if(k)used[k]++;
  }
  return {max:max,away:Math.max(0,max-used.away),home:Math.max(0,max-used.home)};
}

/* The score in the header: each team's highest score among the plays shown so far. ESPN sometimes
   sends its newest play with an empty or 0-0 score for a while; a score never goes down, so such a
   play must not reset the header (a corrected score is fixed on the play itself, so it still shows). */
function shownScore(plays,last){
  if(last==null||last<0)return null;
  var a=0,h=0;
  for(var i=0;i<=last;i++){var p=plays[i];a=Math.max(a,+p.awayScore||0);h=Math.max(h,+p.homeScore||0)}
  return {a:a,h:h};
}
