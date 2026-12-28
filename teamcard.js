/* Delay Booth · Team card: tapping a team's name or badge opens a sheet with its season schedule and roster.
   General behaviour: any element with data-team="<code>" opens it (TeamCard.attr writes the attributes),
   except inside another sheet or the ticker view: no sheet on top of a sheet.
   Schedule: ESPN's team schedule. Spoilers follow the game list: a result shows only when scores are on,
   neither team is "No spoilers", and the game ended at least one delay ago (or long ago); otherwise a
   finished game says "Played" and a game under way says "Live".
   Roster: the active players from players.json (nflverse), grouped offense / defense / special teams. */
"use strict";
var TeamCard=(function(){
  var TC_SCHED_MS=5*60*1000, cache={}, cur=null, opener=null;
  var GROUPS=[["Offense",/^(QB|RB|FB|WR|TE|T|G|C|OL|OT|OG)$/],["Defense",/^(DE|DT|NT|DL|LB|ILB|OLB|MLB|CB|S|FS|SS|DB)$/],["Special teams",/^(K|P|LS)$/]];
  var ORDER=["QB","RB","FB","WR","TE","T","OT","G","OG","C","OL","DE","DT","NT","DL","OLB","ILB","MLB","LB","CB","S","FS","SS","DB","K","P","LS"];
  function attr(ab){return Teams.id(ab)?' data-team="'+ab+'" role="button" tabindex="0" aria-label="'+esc(Teams.name(ab)+": schedule and roster")+'"':""}

  /* ---------- schedule (pure parts) ---------- */
  function comp(e){return ((e.competitions||[])[0])||{}}
  function stateOf(e){return (((comp(e).status||e.status||{}).type)||{}).state||"pre"}
  /* One schedule row: {week, when, opp, home, res} where res is "W 27-7" / "L 7-27" / "T 20-20" / "Played" / "Live" / "". */
  function rowOf(e,ab,now,finalOk,scoresOn,pref){
    var cs=comp(e).competitors||[], me=cs.filter(function(c){return ((c.team||{}).abbreviation)===ab})[0], op=cs.filter(function(c){return c!==me})[0];
    if(!me||!op)return null;
    var oab=(op.team||{}).abbreviation||"", st=stateOf(e), res="";
    /* A game counts as over only once it ended at least one delay ago (as in the game list): until then it still says Live. */
    if(st==="in"||(st==="post"&&!finalOk(e,now)))res="Live";
    else if(st==="post"){
      var ok=scoresOn&&pref(ab)!=="x"&&pref(oab)!=="x";
      var a=sc(me), b=sc(op);
      res=ok&&a!=null&&b!=null?(a>b?"W":a<b?"L":"T")+" "+a+"-"+b:"Played";
    }
    return {id:e.id,week:((e.week||{}).number)||"",wtext:((e.week||{}).text)||"",when:e.date,opp:oab,home:me.homeAway==="home",res:res,st:st};
  }
  function sc(c){var s=c.score;if(s==null)return null;var v=typeof s==="object"?(s.displayValue!=null?s.displayValue:s.value):s;return v===""||v==null?null:+v}

  /* ---------- roster (pure) ---------- */
  function rosterOf(players){
    var out=GROUPS.map(function(g){return {name:g[0],list:[]}});
    players.forEach(function(p){for(var i=0;i<GROUPS.length;i++)if(GROUPS[i][1].test(p.pos||"")){out[i].list.push(p);return}});
    out.forEach(function(g){g.list.sort(function(a,b){var x=ORDER.indexOf(a.pos),y=ORDER.indexOf(b.pos);return x-y||(+a.num||99)-(+b.num||99)})});
    return out.filter(function(g){return g.list.length});
  }

  /* ---------- the sheet ---------- */
  /* Team colours for the photo plates: known for the two teams of the open game; others get the neutral plate. */
  function colors(ab){
    if(S.view!=="game"||!S.sum)return null;
    var T=teamsOf(S.sum), t=[T.away,T.home].filter(function(x){return x&&x.ab===ab})[0];
    return t?badgeColors(S.sum,T)[t.id]||null:null;
  }
  function draw(){
    if(!cur)return;
    var ab=cur, now=Date.now(), el=$("tcBody"), c=cache[ab], parts=[];
    $("tcTitle").textContent=Teams.name(ab);
    parts.push('<h3 class="tc-h">Schedule</h3>');
    if(!c||!c.ev)parts.push('<div class="tc-wait">'+(c&&c.failed?"Couldn't load the schedule. Try again in a moment.":"Loading…")+'</div>');
    else{
      var rows=c.ev.map(function(e){return rowOf(e,ab,now,Delay.finalOk,LS.scores,teamPref)}).filter(Boolean);
      parts.push('<table class="tc-sch">'+rows.map(function(r){
        var d=new Date(r.when), dt=isNaN(d)?"":d.toLocaleDateString("en-GB",{day:"numeric",month:"short"});
        var tm=r.st==="pre"&&!isNaN(d)?d.toLocaleDateString("en-GB",{weekday:"short"})+" "+d.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"}):"";
        var cls=/^W /.test(r.res)?"w":/^L /.test(r.res)?"l":"";
        return '<tr><td class="wk">'+esc(r.week||"")+'</td><td><b>'+(r.home?"vs ":"@ ")+esc(r.opp)+'</b><small>'+esc(dt)+'</small></td><td class="res '+cls+'">'+esc(r.res||tm)+'</td></tr>'}).join("")+'</table>');
    }
    parts.push('<h3 class="tc-h">Roster</h3>');
    var mine=Players.team?Players.team(ab):[], col=colors(ab)||{};
    if(!mine.length)parts.push('<div class="tc-wait">Loading…</div>');
    rosterOf(mine).forEach(function(g){
      parts.push('<h4 class="tc-g">'+esc(g.name)+'</h4><ul class="tc-ros">'+g.list.map(function(p){
        return '<li>'+Players.face(p,{size:36,bg:col.bg,ink:col.ink})+'<b>'+esc(p.name)+'</b><span>'+esc(p.pos)+'</span></li>'}).join("")+'</ul>');
    });
    el.innerHTML=parts.join("");
  }
  function load(ab){
    var c=cache[ab]=cache[ab]||{at:0,ev:null};
    if(c.busy||(c.ev&&Date.now()-c.at<TC_SCHED_MS))return;
    c.busy=true;c.failed=false;
    getJSON(API+"/teams/"+Teams.id(ab)+"/schedule").then(function(d){c.ev=(d.events||[]).slice().sort(function(a,b){return Date.parse(a.date)-Date.parse(b.date)});c.at=Date.now()},
      function(){c.failed=!c.ev}).then(function(){c.busy=false;if(cur===ab)draw()});
  }
  function open(ab,from){
    if(!Teams.id(ab))return;
    cur=ab;opener=from||null;
    $("tcSheet").hidden=false;$("scrim").hidden=false;
    $("tcBody").scrollTop=0;$("tcSheet").scrollTop=0;
    draw();load(ab);
    if(Players.ready)Players.ready(function(){if(cur===ab)draw()});
    $("tcDone").focus();
  }
  function close(){
    if($("tcSheet").hidden)return false;
    $("tcSheet").hidden=true;cur=null;
    if($("sheet").hidden)$("scrim").hidden=true;
    if(opener&&opener.focus)opener.focus();
    return true;
  }
  function isOpen(){return !$("tcSheet").hidden}
  /* A team tap anywhere, except inside a sheet or the ticker view. */
  function target(ev){
    var t=ev.target&&ev.target.closest&&ev.target.closest("[data-team]");
    if(!t||t.closest(".sheet,.dongview,[role=dialog]"))return null;
    return t;
  }
  document.addEventListener("click",function(ev){var t=target(ev);if(!t)return;ev.preventDefault();ev.stopPropagation();open(t.getAttribute("data-team"),t)},true);
  document.addEventListener("keydown",function(ev){if(ev.key!=="Enter"&&ev.key!==" ")return;var t=target(ev);if(!t)return;ev.preventDefault();open(t.getAttribute("data-team"),t)});
  $("tcDone").onclick=close;
  return {open:open,close:close,isOpen:isOpen,attr:attr,rowOf:rowOf,rosterOf:rosterOf};
})();
