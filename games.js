/* Delay Booth · Game list (landing page), routing, controls, settings, teams sheet. */
"use strict";
/* ---------- game list (landing page) ----------
   Scores stay hidden unless you switch them on, so the list can't spoil a game. */
var LS={cal:null, flat:[], cur:null, sel:null, data:null, timer:null, err:"", scores:load("db_scores",false), hist:null, histKey:null};
var LIST_POLL_MS={error:15000,live:30000,other:120000};   /* the week's scoreboard is read again after this long */
var LIST_KEEP_EXTRA_MS=2*60*1000;   /* saved scoreboards are kept this much longer than the delay */
var LIST_REFRESH_MS=5000;           /* while scores show (or a Final waits), the list is redrawn this often */
var LONG_AGO=12*3600*1000;          /* a game that kicked off this long ago ended long ago */
function wkKey(w){return w?w.year+"-"+w.type+"-"+w.week:""}
function buildCal(sb){
  var year=+((sb.season||{}).year)||new Date().getFullYear(), groups=[];
  ((((sb.leagues||[])[0])||{}).calendar||[]).forEach(function(c){
    var type=+c.value; if(!c.entries||type===4)return;
    var es=c.entries.filter(function(e){return !/pro bowl/i.test(e.label||"")}).map(function(e){return {year:year,type:type,week:+e.value,label:e.label,detail:e.detail||"",start:e.startDate,end:e.endDate}});
    if(es.length)groups.push({label:c.label,entries:es});
  });
  LS.cal=groups; LS.flat=[]; groups.forEach(function(g){LS.flat=LS.flat.concat(g.entries)});
}
function calEntry(w){return LS.flat.filter(function(e){return wkKey(e)===wkKey(w)})[0]||null}
function loadWeek(){
  clearTimeout(LS.timer);
  if(S.view!=="list")return;
  var w=LS.sel, url=API+"/scoreboard"+(w?"?dates="+w.year+"&seasontype="+w.type+"&week="+w.week:"");
  var asked=wkKey(w);
  getJSON(url).then(function(sb){
    if(wkKey(LS.sel)!==asked)return;
    if(!LS.cal)buildCal(sb);
    if(!w)LS.cur={year:+sb.season.year,type:+sb.season.type,week:+sb.week.number};
    LS.data=sb; LS.err="";
    if(LS.cal)spanKeep(wkKey(w||LS.cur),sb.events);
    lsKeep(sb); lsEarly(sb);
  }).catch(function(e){if(wkKey(LS.sel)!==asked)return;LS.err=/fetch|network|load/i.test(e.message||"")?"Offline · retrying":"Couldn't load games ("+e.message+")"})
  .then(function(){
    if(S.view!=="list")return;
    renderList();
    var live=LS.data&&(LS.data.events||[]).some(function(e){return evState(e)==="in"});
    LS.timer=setTimeout(loadWeek,LS.err?LIST_POLL_MS.error:live?LIST_POLL_MS.live:LIST_POLL_MS.other);
  });
}
/* Game clock in short words: "Q3 8:42", "Half", "End Q1", "OT 4:10". */
function evClock(e){
  var s=evComp(e).status||e.status||{}, t=s.type||{}, p=+s.period||0, clk=s.displayClock||"";
  if(/half/i.test((t.name||"")+" "+(t.description||"")))return "Half";
  if(!p)return "";
  var q=p>4?(p>5?"OT"+(p-4):"OT"):"Q"+p;
  if(/end/i.test(t.name||"")||clk==="0:00")return "End "+q;
  return clk?q+" "+clk:q;
}
function evComp(e){return (e.competitions||[])[0]||{}}
function evState(e){return (((evComp(e).status||e.status||{}).type)||{}).state||"pre"}
function evTeam(e,ha){return (evComp(e).competitors||[]).filter(function(c){return c.homeAway===ha})[0]||null}
function evDetail(e){return (((evComp(e).status||{}).type)||{}).shortDetail||""}
/* Kickoff time not set yet: decided the same way for the card ("TBD") and the day heading. */
function evTbd(e){var c=evComp(e);return c.timeValid===false||/tbd/i.test((((c.status||{}).type)||{}).detail||"")}
/* ESPN marks cancelled games as finished: the list treats them (and postponed or suspended ones that
   ESPN has closed) as not played, so no "Final", no score and no change to the records. */
function evOff(e){return evState(e)==="post"&&calledOff(evDetail(e))}
/* A team's colour on the list and the ticker (feed.js's colour picker): {css: the style attribute, rgb}. */
function teamStyle(t,avoid){
  if(!t||!t.team)return {css:"",rgb:null};
  var c=pickTeamColor(teamColorOpts(t.team).filter(Boolean),surfaceRgb(),avoid);
  return c?{css:' style="--tc:rgb('+c.join(",")+');--tci:'+inkOn(c)+'"',rgb:c}:{css:"",rgb:null};
}
/* The colour mark of a team chip in the teams sheets. */
function teamTc(ab){var c=teamStyle({team:{abbreviation:ab}}).rgb;return "--tc:"+(c?"rgb("+c.join(",")+")":"var(--page-line)")}
/* Win-loss record. With the score hidden (hide), a finished game (st: ESPN's state) shows the records
   from before kickoff, so the updated record can't give the result away. Until the game ended at least
   one delay ago (safe), no record at all: ESPN may or may not have counted the result yet. Pure. */
function recordOf(t,opp,st,hide,safe){
  var r=((t&&t.records)||[]).filter(function(x){return x.type==="total"||x.name==="overall"||x.name==="Overall"})[0]||((t&&t.records)||[])[0];
  if(!r||!r.summary)return "";
  var n=String(r.summary).split("-").map(Number);
  if(n.some(isNaN))return r.summary;
  if(st==="post"&&hide&&!safe)return "";
  if(st==="post"&&hide&&opp&&t.score!=null&&opp.score!=null){
    var a=+t.score,b=+opp.score,i=a>b?0:a<b?1:2;
    if(n[i]>0)n[i]--;
  }
  if(n.length>2&&!n[2])n=n.slice(0,2);
  return n.join("-");
}
/* Teams on a bye this week (ESPN's week.teamsOnBye), with the record each took into the week: read from
   the week before's scoreboard (cached per week), the same way the list reads records, so a game that
   hasn't ended at least one delay ago (finalOk) gives no record. Pure apart from finalOk. */
function byeRecords(prev,abs,finalOk){
  var out={};
  ((prev&&prev.events)||[]).forEach(function(e){
    var cs=evComp(e).competitors||[];
    cs.forEach(function(t){
      var ab=t&&t.team&&t.team.abbreviation; if(!ab||abs.indexOf(ab)<0)return;
      var opp=cs.filter(function(o){return o!==t})[0], st=evOff(e)?"pre":evState(e), safe=!!finalOk(e);
      var r=recordOf(t,opp,st,st==="post"&&!safe,safe); if(r)out[ab]=r;
    });
  });
  return out;
}
var BYE={sb:{},busy:{},fail:{}};
var BYE_RETRY_MS=60000;   /* a failed fetch of the week before waits this long before the next try */
function byeTeams(sb){return (((sb&&sb.week)||{}).teamsOnBye||[]).filter(function(t){return t&&t.abbreviation})}
/* The records for week w's bye teams: from the cache, or null while the week before's scoreboard loads
   (the list redraws when it arrives). No week before in the calendar: no records. */
function byeRecs(w,teams){
  /* The week before's scoreboard is kept; the records are worked out on every draw, so a game that reaches its
     end one delay later gets its record without a reload. A failed fetch waits BYE_RETRY_MS before trying again. */
  var k=wkKey(w), i=weekIndex(w), p=i>0?LS.flat[i-1]:null, abs=teams.map(function(t){return t.abbreviation}), now=Date.now();
  if(!p)return {};
  if(BYE.sb[k])return byeRecords(BYE.sb[k],abs,function(e){return lsFinalOk(e,now)});
  if(!BYE.busy[k]&&!(now-(BYE.fail[k]||0)<BYE_RETRY_MS)){
    BYE.busy[k]=1;
    getJSON(API+"/scoreboard?dates="+p.year+"&seasontype="+p.type+"&week="+p.week).then(function(sb){BYE.sb[k]=sb;delete BYE.fail[k]},function(){BYE.fail[k]=Date.now()})
      .then(function(){delete BYE.busy[k];if(S.view==="list"&&BYE.sb[k])renderList()});
  }
  return null;
}
/* The "Bye week" card at the bottom of the list: one line per team (logo, name, record); a tap opens its team card. */
function byeBlock(w,sb){
  var teams=byeTeams(sb); if(!teams.length)return "";
  var recs=byeRecs(w,teams)||{};
  teams=teams.slice().sort(function(a,b){return String(a.displayName||a.abbreviation).localeCompare(String(b.displayName||b.abbreviation))});
  return '<h2 class="day">Bye week</h2><div class="game bye"><div class="teams">'+teams.map(function(tm){
    var ab=tm.abbreviation, nm=tm.name||tm.shortDisplayName||tm.displayName||ab, rec=recs[ab]||"";
    return '<div class="tr"'+TeamCard.attr(ab)+'>'+teamMark(tm,ab,teamStyle({team:tm}).css)+
      '<span class="nm">'+esc(nm)+(isFavAb(ab)?'<span class="star" aria-label="Favourite">★</span>':'')+(rec?'<small>'+esc(rec)+'</small>':'')+'</span><span class="sc"></span></div>';
  }).join("")+'</div></div>';
}
var NAMES={ARI:"Arizona Cardinals",ATL:"Atlanta Falcons",BAL:"Baltimore Ravens",BUF:"Buffalo Bills",CAR:"Carolina Panthers",CHI:"Chicago Bears",CIN:"Cincinnati Bengals",CLE:"Cleveland Browns",DAL:"Dallas Cowboys",DEN:"Denver Broncos",DET:"Detroit Lions",GB:"Green Bay Packers",HOU:"Houston Texans",IND:"Indianapolis Colts",JAX:"Jacksonville Jaguars",KC:"Kansas City Chiefs",LV:"Las Vegas Raiders",LAC:"Los Angeles Chargers",LAR:"Los Angeles Rams",MIA:"Miami Dolphins",MIN:"Minnesota Vikings",NE:"New England Patriots",NO:"New Orleans Saints",NYG:"New York Giants",NYJ:"New York Jets",PHI:"Philadelphia Eagles",PIT:"Pittsburgh Steelers",SF:"San Francisco 49ers",SEA:"Seattle Seahawks",TB:"Tampa Bay Buccaneers",TEN:"Tennessee Titans",WSH:"Washington Commanders"};
/* ---------- settings sheet ----------
   Each control shows the saved setting; a saved value the control no longer offers shows the default. */
(function(){   /* how long a replay's result stays up */
  var l=$("linger");
  l.value=String(S.linger); if(!l.value)l.value="1";
  l.onchange=function(){S.linger=+l.value||1;save("db_linger",S.linger)};
})();
(function(){   /* live animation heads-up, seconds before the snap */
  var l=$("lead");
  l.value=String(S.lead); if(!l.value)l.value="5";
  l.onchange=function(){S.lead=+l.value||5;save("db_lead",S.lead)};
})();
(function(){   /* other games' alerts: sound, silent, ticker only or off */
  var d=$("dongMode");
  d.value=S.dongMode; if(!d.value)d.value="sound";
  d.onchange=function(){S.dongMode=d.value;save("db_dong",S.dongMode);dongSettingsChanged()};
})();
(function(){   /* sounds in replays and the live animation */
  var b=$("sounds");
  function show(){b.setAttribute("aria-checked",S.sounds?"true":"false")}
  show();
  b.onclick=function(){S.sounds=!S.sounds;save("db_sounds",S.sounds);show()};
})();
/* The eight divisions as a grid of team chips; chip(ab) gives one chip's HTML (DIVS: alerts.js). */
function teamGrid(chip){
  return DIVS.map(function(d){
    return '<div class="sect tdiv"><h3>'+esc(d[0])+'</h3><div class="tgrid">'+d[1].map(chip).join("")+'</div></div>';
  }).join("");
}
/* Your teams: any number; their games are pinned on top of the game list. Stored on this phone. */
function isFavAb(ab){return S.favs.indexOf(ab)>=0}
function favSum(){var el=$("favSum");if(el)el.textContent=S.favs.length?S.favs.map(function(k){return (NAMES[k]||k).split(" ").pop()}).join(", "):"None picked"}
function favsDraw(){
  $("favList").innerHTML=teamGrid(function(ab){
    var on=isFavAb(ab);
    return '<button class="tchip flogo'+(on?" fav":"")+'" data-t="'+ab+'" aria-pressed="'+on+'" aria-label="'+esc(NAMES[ab])+'">'+
      teamMark({abbreviation:ab},ab,' style="'+teamTc(ab)+'"')+'<small>'+(on?"★ Yours":"")+'</small></button>';
  });
  favSum();
}
function favsOpen(open){$("favSheet").hidden=!open;if(open){favsDraw();$("favDone").focus()}else{favSum();$("openFavs").focus();if(S.view==="list")renderList()}}
$("openFavs").onclick=function(){favsOpen(true)};
$("favDone").onclick=function(){favsOpen(false)};
$("favList").addEventListener("click",function(e){
  var b=e.target.closest(".tchip"); if(!b)return;
  var ab=b.getAttribute("data-t"), i=S.favs.indexOf(ab);
  if(i>=0)S.favs.splice(i,1); else S.favs.push(ab);
  save("db_favs",S.favs); favsDraw();
  var nb=document.querySelector('#favList .tchip[data-t="'+ab+'"]'); if(nb)nb.focus();   /* focus stays on the redrawn chip */
});
favSum();
/* With "Show scores" on, live scores are shown at your delay: each scoreboard load is kept with the
   time it arrived, and the list shows the newest one that is at least your delay old. Until one is
   that old, live scores stay hidden. Games with a "No spoilers" team never show a score here. */
function lsKeep(sb){
  var key=wkKey(LS.sel)||"cur", now=Date.now(), m={};
  if(LS.histKey!==key){LS.hist=[];LS.histKey=key}
  (sb.events||[]).forEach(function(e){m[e.id]=snapOf(e)});
  LS.hist.push({t:now,m:m});
  /* Keep the newest one that is due, plus a margin, and everything after it. */
  var cut=now-Delay.ms(), i=0;
  while(i<LS.hist.length-1&&LS.hist[i+1].t<=cut-LIST_KEEP_EXTRA_MS)i++;
  if(i>0)LS.hist=LS.hist.slice(i);
  try{localStorage.setItem("db_lshist",JSON.stringify({k:key,h:LS.hist}))}catch(e){}
}
/* A reload keeps the scoreboards already collected, so delayed scores show at once instead of
   starting over. Only if they're recent (within your delay plus 2 min); older ones are dropped,
   on reload and when coming back from a game (lsFresh), so the list never shows an old scoreboard. */
function lsFresh(H){return H.length&&Date.now()-H[H.length-1].t<Delay.ms()+LIST_KEEP_EXTRA_MS}
(function(){try{
  var o=JSON.parse(localStorage.getItem("db_lshist")||"null"), H=o&&o.h||[];
  if(lsFresh(H)){LS.hist=H;LS.histKey=o.k}
}catch(e){}})();
/* Just opened, so nothing collected is your delay old yet: each live game's score as it stood one
   delay ago comes from its play-by-play (Delay.fetchEarly), until the collected scoreboards catch up. */
function lsEarly(sb){
  if(!LS.scores)return;
  (sb.events||[]).forEach(function(e){
    if(evState(e)!=="in"||!lsView(e).sync)return;
    Delay.fetchEarly(e.id,function(){if(S.view==="list")renderList()});
  });
}

/* ---------- the list's spoiler decisions ----------
   Pure functions: everything they read is passed in, and the delay comes from Delay (tests/delay.js checks them).
     H        the saved scoreboards, oldest first ({t, m: {gameId: snapOf(e)}})
     E        the game as it stood one delay ago, from its play-by-play (Delay.early), or null
     finalOk  it is known that the game ended at least one delay ago
   lsView() below feeds them the page's state and is the only place that starts a Final check. */
/* A game as one scoreboard shows it: state, scores, clock. */
function snapOf(e){return {st:evState(e),a:+((evTeam(e,"away")||{}).score)||0,h:+((evTeam(e,"home")||{}).score)||0,c:evClock(e)}}
/* The newest saved scoreboard that is at least one delay old (or the play-by-play while none is).
   sync: true while the game's delayed score isn't known yet. */
function listPick(e,H,E,now){
  var live=snapOf(e);
  if(!H.length){live.sync=live.st==="in";return live.sync&&E?{st:"in",a:E.a,h:E.h}:live}
  var pick=Delay.newestDue(H,now), v=(pick||H[0]).m[e.id];
  if(!v){live.sync=live.st!=="pre";return live}
  if(!pick&&v.st==="in"&&E)return {st:"in",a:E.a,h:E.h};
  return {st:v.st,a:v.a,h:v.h,c:v.c,sync:!pick&&v.st==="in"};
}
/* What the list shows for a game: {st, a, h, c, sync, safe, waitFinal}. "Final" only once the game ended
   at least one delay ago; until then a finished game shows as live and syncing (waitFinal), like a live
   game whose delayed score isn't known yet. safe: ESPN says it's over and that may show (the records
   may count it). Cancelled games show as not played. */
function listState(e,H,E,finalOk,now){
  if(evOff(e))return {st:"pre",a:0,h:0,safe:false};
  var v=listPick(e,H,E,now), safe=evState(e)==="post"&&finalOk;
  if(v.st!=="post"||finalOk){v.safe=safe;return v}
  return {st:"in",a:v.a,h:v.h,sync:true,safe:safe,waitFinal:true};
}
/* What a row shows of the score: the numbers, or "–" while the delayed score is still coming. */
function listShows(dl,scoresOn,noSpoilers){
  var on=scoresOn&&!noSpoilers;
  return {score:on&&dl.st!=="pre"&&!dl.sync,pend:on&&!!dl.sync};
}
/* Known to have ended a delay ago (Delay.finalSafe), or kicked off over 12 h ago. */
function lsFinalOk(e,now){return Delay.finalSafe(e.id)||now-Date.parse(e.date)>LONG_AGO}
/* The list's view of a game now. A finished game not yet known to be safe starts the check:
   Delay.checkFinal answers at once from the saved scoreboards when it can, otherwise from the
   play-by-play, and then the list redraws. */
function lsView(e){
  var now=Date.now(), H=LS.hist||[], E=Delay.early(e.id);
  if(!evOff(e)&&!lsFinalOk(e,now)&&(evState(e)==="post"||listPick(e,H,E,now).st==="post"))
    Delay.checkFinal(e.id,function(){setTimeout(function(){if(S.view==="list")renderList()},0)});
  return listState(e,H,E,lsFinalOk(e,now),now);
}
/* Team logo on the game list (ESPN's own logo images); the letter badge stays as a fallback if the image can't load. */
/* ESPN keeps a dark-background version of every logo (500-dark); 8 teams (LAR, NYG, DAL, DEN, GB, LV, MIN, NYJ) differ, the rest are the same file. */
function logoUrl(tm,ab,dark){
  if(!ab||ab==="TBD")return tm.logo||"";
  return "https://a.espncdn.com/i/teamlogos/nfl/"+(dark?"500-dark":"500")+"/"+ab.toLowerCase()+".png";
}
function teamMark(tm,ab,sty){
  var u=logoUrl(tm,ab,false), badge='<span class="badge"'+sty+(u?' hidden':'')+'>'+esc(ab)+'</span>';
  if(!u)return badge;
  return '<span class="logo"><picture><source media="(prefers-color-scheme: dark)" srcset="'+esc(logoUrl(tm,ab,true))+'"><img src="'+esc(u)+'" alt="'+esc(ab)+'" width="36" height="36" onerror="var p=this.closest(\'.logo\');p.nextSibling.hidden=false;p.remove()"></picture></span>'+badge;
}
/* One game's row. dl: its lsView(). */
function gameRow(e,dl){
  var st=dl.st, a=evTeam(e,"away"), h=evTeam(e,"home");
  function isFav(t){return !!(t&&t.team&&isFavAb(t.team.abbreviation))}
  var fav=isFav(a)||isFav(h), nos=a&&h&&a.team&&h.team&&gamePref(a.team.abbreviation,h.team.abbreviation)==="x";
  var hs=teamStyle(h), as=teamStyle(a,hs.rgb), sh=listShows(dl,LS.scores,nos), show=sh.score;
  var lst=evOff(e)?"pre":evState(e);
  var aw=show&&dl.a>dl.h, hw=show&&dl.h>dl.a;
  /* One team's line: logo, name, star, record, score. */
  function tr(t,sty,win,opp,pts){
    var tm=(t&&t.team)||{}, ab=tm.abbreviation||"TBD", nm=tm.name||tm.shortDisplayName||tm.displayName||"To be decided";
    var rec=recordOf(t,opp,lst,!show||st!=="post",dl.safe);
    var score=show&&t?esc(pts):sh.pend&&t?'<span class="pend" aria-label="Score shows once it matches your delay">–</span>':"";
    return '<div class="tr'+(win?" win":"")+'">'+teamMark(tm,ab,sty)+
      '<span class="nm">'+esc(nm)+(isFav(t)?'<span class="star" aria-label="Favourite">★</span>':'')+(rec?'<small>'+esc(rec)+'</small>':'')+'</span>'+
      '<span class="sc">'+score+'</span></div>';
  }
  var meta;
  var tbd=evTbd(e);
  /* Live: quarter above clock ("Q2" / "3:45"), so the chip is no wider than "Final" or a kickoff time. */
  if(st==="in"){var lc=!dl.sync&&dl.c?String(dl.c):"LIVE", sp=lc.lastIndexOf(" ");meta='<span class="livechip">'+(sp>0?esc(lc.slice(0,sp))+'<br>'+esc(lc.slice(sp+1)):esc(lc))+'</span>'}
  else if(st==="post")meta='<b>Final</b>';
  else{
    var d=new Date(e.date), det=evDetail(e);
    var special=/postponed|canceled|cancelled|delayed|suspended/i.test(det);
    meta='<b>'+(special?esc(det):tbd?"TBD":esc(d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",hourCycle:"h23"})))+'</b>'+(fav&&!tbd&&!special&&!isNaN(d)?'<small>'+esc(d.toLocaleDateString(undefined,{weekday:"short",day:"numeric"}))+'</small>':'');
  }
  var playable=a&&h&&a.team&&h.team&&a.team.abbreviation&&h.team.abbreviation&&!/tbd/i.test(a.team.abbreviation+h.team.abbreviation);
  var inner='<div class="teams">'+tr(a,as.css,aw,h,dl.a)+tr(h,hs.css,hw,a,dl.h)+'</div><div class="gmeta">'+meta+'</div>';
  return playable?'<a class="game'+(st==="post"?" done":"")+(fav?" fav":"")+'" href="#g-'+esc(e.id)+'">'+inner+'</a>':'<div class="game">'+inner+'</div>';
}
function weekIndex(w){return LS.flat.map(wkKey).indexOf(wkKey(w))}
function renderList(){
  var w=LS.sel||LS.cur, ce0=calEntry(w);
  LS.pendFinal=false;
  $("wkSel").innerHTML=ce0?esc(weekName(ce0))+(LS.cur&&wkKey(ce0)===wkKey(LS.cur)?'<small>This week</small>':''):"Week";
  var i=weekIndex(w);
  $("wkPrev").disabled=i<=0; $("wkNext").disabled=i<0||i>=LS.flat.length-1;
  $("showScores").setAttribute("aria-checked",LS.scores?"true":"false");
  var box=$("games");
  if(LS.err&&!LS.data){$("lstatus").textContent=LS.err;LS.html="";box.innerHTML='<div class="empty">'+esc(LS.err)+'</div>';return}
  var sb=LS.data||{}, ev=(sb.events||[]).slice().sort(function(x,y){return Date.parse(x.date)-Date.parse(y.date)});
  var ce=calEntry(w);
  $("lstatus").textContent=LS.err||(ce&&ce.detail?ce.detail:"")||"";
  if(!ev.length){
    LS.html="";
    box.innerHTML='<div class="empty">'+(ce&&ce.type===3?"Matchups and kickoff times for "+esc(ce.label)+" aren't set yet."+(ce.detail?"<br>"+esc(ce.detail):""):"No games this week.")+'</div>';
    return;
  }
  /* Each game's view, worked out once per redraw; a finished game waiting for its Final keeps the list refreshing. */
  var views={};
  ev.forEach(function(e){views[e.id]=lsView(e);if(views[e.id].waitFinal)LS.pendFinal=true});
  function row(e){return gameRow(e,views[e.id])}
  var live=[], done=[], days=[], byDay={}, mine=[];
  ev.forEach(function(e){
    var st=views[e.id].st;
    if(["away","home"].some(function(ha){var t=evTeam(e,ha);return t&&t.team&&isFavAb(t.team.abbreviation)}))return mine.push(e);
    if(st==="in")return live.push(e);
    if(st==="post")return done.push(e);
    var tbd=evTbd(e), k=tbd?"zz":new Date(e.date).toDateString();
    if(!byDay[k]){byDay[k]=[];days.push(k)}
    byDay[k].push(e);
  });
  var html=[];
  if(mine.length){
    /* "Your game" sits outside the day headings; before kickoff its card shows the day under the time. */
    html.push('<h2 class="day live">Your game'+(mine.length>1?"s":"")+'</h2>'+mine.map(row).join(""));
  }
  if(live.length)html.push('<h2 class="day live">Live now</h2>'+live.map(row).join(""));
  days.forEach(function(k){
    var label=k==="zz"?"Date to be decided":new Date(byDay[k][0].date).toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"short"});
    html.push('<h2 class="day">'+esc(label)+'</h2>'+byDay[k].map(row).join(""));
  });
  if(done.length)html.push('<h2 class="day">Finished</h2>'+done.map(row).join(""));
  html.push(byeBlock(w,sb));
  var out=html.join(""); if(out!==LS.html||!box.firstChild){LS.html=out;box.innerHTML=out}
}
/* Delayed scores mature over time: refresh the list quietly while it shows scores, or while a
   finished game waits to be shown as final. */
setInterval(function(){if(S.view==="list"&&(LS.scores||LS.pendFinal)&&LS.data)renderList()},LIST_REFRESH_MS);
/* Each week's span of games (first kickoff to last, your local dates), read from that week's
   scoreboard and kept on the phone: finished weeks for good, other weeks refreshed after a day. */
var WS=(function(){try{return JSON.parse(localStorage.getItem("db_wkspan")||"{}")}catch(e){return {}}})();
function spanKeep(k,ev){
  var t=(ev||[]).map(function(x){return Date.parse(x.date)}).filter(function(x){return !isNaN(x)});
  if(!t.length)return;
  var done=(ev||[]).every(function(x){return evState(x)==="post"});
  WS[k]={a:Math.min.apply(null,t),b:Math.max.apply(null,t),done:done,at:Date.now()};
  try{localStorage.setItem("db_wkspan",JSON.stringify(WS))}catch(e){}
}
function spanText(e){
  var v=WS[wkKey(e)]; if(!v)return "";
  var a=new Date(v.a), b=new Date(v.b), m=function(d){return d.toLocaleDateString(undefined,{month:"short"})};
  if(a.toDateString()===b.toDateString())return m(a)+" "+a.getDate();
  return m(a)+" "+a.getDate()+"–"+(m(a)===m(b)?"":m(b)+" ")+b.getDate();
}
/* Weeks without a known span are read when the picker opens: a few at a time (phone data), the chosen
   week's neighbours first, and a week already on its way isn't asked for again. */
var SPAN_REFRESH_MS=24*3600*1000;   /* an unfinished week's span is read again after a day */
var SPAN_PARALLEL=3;                /* scoreboards read at the same time */
var SPANS={queue:[],busy:{},active:0};
function spansLoad(){
  var now=Date.now(), at=weekIndex(LS.sel||LS.cur);
  var need=LS.flat.filter(function(e){var k=wkKey(e),v=WS[k];return !SPANS.busy[k]&&(!v||(!v.done&&now-v.at>SPAN_REFRESH_MS))});
  if(at>=0)need.sort(function(x,y){return Math.abs(LS.flat.indexOf(x)-at)-Math.abs(LS.flat.indexOf(y)-at)});
  SPANS.queue=need; spansNext();
}
function spansNext(){
  while(SPANS.active<SPAN_PARALLEL&&SPANS.queue.length){
    var e=SPANS.queue.shift(), k=wkKey(e);
    if(SPANS.busy[k])continue;
    SPANS.busy[k]=1; SPANS.active++;
    spanFetch(e,k);
  }
}
function spanFetch(e,k){
  getJSON(API+"/scoreboard?dates="+e.year+"&seasontype="+e.type+"&week="+e.week).then(function(sb){
    spanKeep(k,sb.events);
    var b=document.querySelector('.wtile[data-wk="'+k+'"] small');
    if(b)b.textContent=spanText(e);
  }).catch(function(){}).then(function(){delete SPANS.busy[k];SPANS.active--;spansNext()});
}
/* Week picker: a sheet of number plates, grouped by part of the season. */
function weekName(e){var l=e.label||"";return e.type===1?(/hall of fame/i.test(l)?"Hall of Fame":l):l}
function weekTile(e){
  var l=e.label||"", big, wide=false;
  if(e.type===2)big=String(e.week);
  else if(e.type===1)big=/hall of fame/i.test(l)?"HOF":String(l.match(/\d+/)||e.week);
  else{big=l.replace(/ Round$/,"").replace(/Conference Championship/,"Conf. Champ.");wide=true}
  var ds=spanText(e);
  var k=wkKey(e), on=k===wkKey(LS.sel||LS.cur), now=LS.cur&&k===wkKey(LS.cur);
  return '<button class="wtile'+(wide?" wide":"")+(on?" on":"")+(now?" now":"")+'" data-wk="'+esc(k)+'" aria-label="'+esc(l)+(now?", this week":"")+'"'+(on?' aria-current="true"':'')+'><b>'+esc(big)+'</b><small>'+esc(ds)+'</small></button>';
}
function weeksOpen(open){
  $("weekSheet").hidden=!open; $("scrim").hidden=!open;
  if(!open){$("wkSel").focus();return}
  $("weekList").innerHTML=(LS.cal||[]).map(function(g){
    var post=g.entries[0]&&g.entries[0].type===3;
    return '<div class="wgrp"><h3>'+esc(g.label)+'</h3><div class="wgrid'+(post?" post":"")+'">'+g.entries.map(weekTile).join("")+'</div></div>';
  }).join("")||'<p class="help">The schedule is still loading.</p>';
  spansLoad();
  var on=$("weekList").querySelector(".wtile.on")||$("weekList").querySelector(".wtile.now");
  if(on)on.scrollIntoView({block:"center"});
  $("weekDone").focus();
}
$("wkSel").onclick=function(){weeksOpen(true)};
$("weekDone").onclick=function(){weeksOpen(false)};
$("weekList").onclick=function(ev){
  var b=ev.target.closest("[data-wk]"); if(!b)return;
  var e=LS.flat.filter(function(x){return wkKey(x)===b.dataset.wk})[0];
  weeksOpen(false); if(e)goWeek(e);
};
$("wkPrev").onclick=function(){var i=weekIndex(LS.sel||LS.cur);if(i>0)goWeek(LS.flat[i-1])};
$("wkNext").onclick=function(){var i=weekIndex(LS.sel||LS.cur);if(i>=0&&i<LS.flat.length-1)goWeek(LS.flat[i+1])};
function goWeek(e){location.hash=LS.cur&&wkKey(e)===wkKey(LS.cur)?"":"w-"+wkKey(e)}
$("showScores").onclick=function(){LS.scores=!LS.scores;save("db_scores",LS.scores);if(LS.data)lsEarly(LS.data);renderList()};

/* ---------- routing: #g-<game> opens the tracker, #w-<year>-<type>-<week> a week, nothing = this week ---------- */
var listHash="";
/* Simulator bar: speed and start quarter change in place (no reload); see simSetSpeed / simJump in core.js. */
function simBar(){
  var sb=$("simbar"); if(!SIM||!sb)return;
  function lk(k,v,txt,on){return '<a href="#" role="button" data-'+k+'="'+v+'"'+(on?' class="on"':'')+'>'+txt+'</a>'}
  sb.innerHTML='<b>Simulated live</b><span>Speed '+[1,2,4,16].map(function(v){return lk("sp",v,v+"×",v===SIM.speed)}).join(" ")+'</span><span>Start '+[1,2,3,4].map(function(v){return lk("q",v,"Q"+v,v===SIM.from)}).join(" ")+'</span>';
  sb.hidden=false;
  sb.onclick=function(e){var a=e.target.closest("a");if(!a)return;e.preventDefault();
    if(a.dataset.sp)simSetSpeed(+a.dataset.sp);else if(a.dataset.q)simJump(+a.dataset.q)};
}
function route(){
  var h=location.hash.replace(/^#/,""), m;
  if((m=h.match(/^g-(\d+)$/))){
    S.view="game"; clearTimeout(LS.timer);
    $("listView").hidden=true; $("gameView").hidden=false;
    $("back").setAttribute("href","#"+listHash);
    if(S.pick!==m[1]){if(S.replay)stopReplay();if(S.live)endLive();S.pick=m[1];S.statTab="team";S.sum=null;S.keys={};tab("drives");dongReset();ChatUI.reset()}   /* switching games: the old game's animation ends */
    if(SIM)simBar();
    window.scrollTo(0,0); render(); poll(); dongPollLive();
    return;
  }
  S.view="list"; clearTimeout(timer); if(S.replay)stopReplay(); if(S.live)endLive(); dongReset(); dongClose(); dockRender(); ChatUI.reset();
  $("gameView").hidden=true; $("listView").hidden=false;
  listHash=h;
  if(LS.hist&&!lsFresh(LS.hist))LS.hist=[];
  var wm=h.match(/^w-(\d{4})-(\d)-(\d{1,2})$/);
  var nsel=wm?{year:+wm[1],type:+wm[2],week:+wm[3]}:null;
  if(wkKey(nsel)!==wkKey(LS.sel)){LS.sel=nsel;LS.data=null;LS.err="";$("games").innerHTML='<div class="empty">Loading games…</div>';LS.html=""}
  renderList(); loadWeek();
}

/* ---------- controls ---------- */
/* The settings buttons' text ("Delay 45s · Screen on · Settings") and the delay under the score. */
function chips(){
  var t="Delay "+fmtDelay(S.delay)+(S.wantWake?" · Screen on":"")+" · Settings";
  $("openSettings").textContent=t; $("openSettings2").textContent=t;
  $("delayVal").textContent=fmtDelay(S.delay);
}
function setDelay(v){
  S.delay=Math.max(0,Math.min(900,Math.round(v)));save("db_delay",S.delay);S.keys={};chips();render();
  /* Let the live animation and the ticker adjust to the new delay (live.js, alerts.js). */
  if(typeof liveDelayChanged==="function")liveDelayChanged();
  if(typeof dockDelayChanged==="function")dockDelayChanged();
}
$("m30").onclick=function(){setDelay(S.delay-30)};
$("m5").onclick=function(){setDelay(S.delay-5)};
$("p5").onclick=function(){setDelay(S.delay+5)};
$("p30").onclick=function(){setDelay(S.delay+30)};
function sheet(open){$("sheet").hidden=!open;$("scrim").hidden=!open;if(!open){$("teamSheet").hidden=true;$("favSheet").hidden=true}if(open){teamSum();$("sheetDone").focus()}else if(S.view==="list")renderList()}
$("openSettings").onclick=function(){sheet(true)};
$("openSettings2").onclick=function(){sheet(true)};
$("sheetDone").onclick=function(){sheet(false)};
/* Closes the sheet on top: the team card, the injury report, the week picker, Teams, Your teams, then Settings. The scrim (tapped
   outside a sheet) always closes Settings last; Escape only if it is open. */
function closeTopSheet(fromScrim){
  if(ChatUI.closeTop(fromScrim))return;
  if(typeof TeamCard!=="undefined"&&TeamCard.close())return;
  if(typeof Pregame!=="undefined"&&Pregame.closeInj())return;
  if(!$("weekSheet").hidden)weeksOpen(false);
  else if(!$("teamSheet").hidden)teamsOpen(false);
  else if(!$("favSheet").hidden)favsOpen(false);
  else if(fromScrim||!$("sheet").hidden)sheet(false);
}
$("scrim").onclick=function(){closeTopSheet(true)};
document.addEventListener("keydown",function(e){if(e.key==="Escape")closeTopSheet(false)});
/* Teams: tap a team to go Follow → Not interested → No spoilers → Follow. Stored on this phone. */
var TPLABEL={f:"Follow",n:"Not interested",x:"No spoilers"};
function teamSum(){
  var n=0,x=0; Object.keys(NAMES).forEach(function(k){var v=teamPref(k);if(v==="n")n++;else if(v==="x")x++});
  var all=Object.keys(NAMES).length;
  $("teamSum").textContent=!n&&!x?"All teams followed":!n?"All teams followed · "+x+" no spoilers":(all-n-x)+" followed · "+n+" not interested"+(x?" · "+x+" no spoilers":"");
  $("teamReset").hidden=!n&&!x;
}
function teamsDraw(){
  $("teamList").innerHTML=teamGrid(function(ab){
    var v=teamPref(ab);
    return '<button class="tchip '+v+'" data-t="'+ab+'" aria-label="'+esc(NAMES[ab]+": "+TPLABEL[v]+". Tap to change.")+'">'+
      '<span class="ln"><i style="'+teamTc(ab)+'"></i>'+ab+'</span><small>'+TPLABEL[v]+'</small></button>';
  });
  teamSum();
}
function teamsSet(ab,v){
  if(v==="f")delete S.teams[ab];else S.teams[ab]=v;
  save("db_teams",S.teams); teamsDraw();
  dongSettingsChanged();
}
function teamsOpen(open){$("teamSheet").hidden=!open;if(open){teamsDraw();$("teamDone").focus()}else{teamSum();$("openTeams").focus()}}
$("openTeams").onclick=function(){teamsOpen(true)};
$("teamDone").onclick=function(){teamsOpen(false)};
$("teamList").addEventListener("click",function(e){
  var b=e.target.closest(".tchip"); if(!b)return;
  var ab=b.getAttribute("data-t"), v=teamPref(ab);
  teamsSet(ab,v==="f"?"n":v==="n"?"x":"f");   /* Follow -> Not interested -> No spoilers -> Follow */
  var nb=document.querySelector('.tchip[data-t="'+ab+'"]'); if(nb)nb.focus();
});
$("teamReset").onclick=function(){S.teams={};save("db_teams",S.teams);teamsDraw();dongSettingsChanged()};
