/* Delay Booth · The pregame view (one page before kickoff, no Drives/Stats tabs): each team's season so far.
   - Matchup: record, place in the division, ESPN's chances to make the playoffs and win the division.
   - Key players: ESPN's season leaders for each team (passing, rushing, receiving, sacks, tackles), each
     with the player's rank in the league for that stat (ESPN's league leaders, top 100; held back like the
     team ranks: while other games this week can't show yet, the ranks from before this week, ranks.json).
   - Injury report: a button under the key players opens a sheet with both teams' injured players
     (ESPN's injury list in the summary; only entries from before kickoff).
   - Season per game: ESPN's pregame box score, side by side (stats.js teamCmp), with each team's rank
     among the 32 teams under every number (from ESPN's league team stats table, ranked here; while other
     games this week can't show yet, the table from before this week's games, ranks.json).
   - Division standings for both teams' divisions. Team badges and standings rows open the team card.
   Everything here is from before this game, so it can't spoil it. Other teams in the standings can be
   playing (or have just played) while the user waits, so their records only show once their game is
   over and ended at least one delay ago, and never for a "No spoilers" team that has played this week.
   Sources: the game's summary (leaders, standings), this week's scoreboard (who is playing), and
   ESPN's FPI power index (chances). The last two are fetched here; if either fails, that part is
   left out (the records wait, the chances don't show). */
"use strict";
var Pregame=(function(){
  var PRE_FPI_URL="https://site.web.api.espn.com/apis/fitt/v3/sports/football/nfl/powerindex?region=us&lang=en";
  var PRE_FPI_MS=6*3600*1000;    /* FPI changes once a week or so */
  var PRE_BOARD_MS=2*60*1000;    /* who is playing: read again this often */
  var PRE_RETRY_MS=60*1000;      /* after a failed read, wait this long */
  /* FPI "projections" values, by position (matched against ESPN's FPI page, Dec 2026):
     0 projected wins, 1 projected losses, 4 win division %, 5 make playoffs %. */
  var FPI_W=0, FPI_DIV=4, FPI_PO=5;
  var CATS=[["passingYards","Passing"],["rushingYards","Rushing"],["receivingYards","Receiving"],["sacks","Sacks"],["totalTackles","Tackles"]];
  /* Clinched or eliminated (ESPN's standings "clincher" mark): FPI rounds to whole chances, so 100% or 0% are
     shown only when the standings confirm them. Read as often as the who-is-playing check would be too much. */
  var PRE_STAND_URL="https://site.api.espn.com/apis/v2/sports/football/nfl/standings", PRE_STAND_MS=30*60*1000;
  var stand={at:0,data:null,busy:false};
  var fpi={at:0,data:null,busy:false}, board={at:0,ev:null,byes:null,busy:false,key:""};
  /* League ranks: ESPN's team stats table for all 32 teams (own numbers and what they allowed). */
  var PRE_RANK_URL="https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/statistics/byteam?region=us&lang=en&contentorigin=espn&limit=40";
  var PRE_RANK_MS=3*3600*1000;   /* the table changes only when games are played */
  /* ranks.json (site root, data branch): the league table from before this week's games, saved between
     weeks by scripts/ranks.js; shown while the live table can't be. */
  /* Where each pregame stat sits in that table, in order of preference; the column whose values match
     both teams' pregame numbers is used, so a column ESPN renames or redefines shows no rank rather
     than a wrong one. "...Allowed" stats come from the opponent side of the same column. */
  var RANK_SRC={totalPointsPerGame:[["passing","totalPointsPerGame"]],
    yardsPerGame:[["passing","yardsPerGame"],["passing","netYardsPerGame"]],
    passingYardsPerGame:[["passing","netPassingYardsPerGame"],["passing","passingYardsPerGame"]],
    rushingYardsPerGame:[["rushing","rushingYardsPerGame"]]};
  var rk={at:0,data:null,busy:false}, pre={at:0,data:null,busy:false};
  /* Player ranks: ESPN's league leaders for the game's season and season type (top 100 per stat). */
  var PRE_LEAD_URL="https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/{y}/types/{t}/leaders?limit=100";
  var ld={at:0,data:null,busy:false,key:""};
  /* Injury statuses, most serious for this game first; ESPN's long names shortened. */
  var INJ_ORDER=["Out","Doubtful","Questionable","Day-To-Day","Injured Reserve","Physically Unable to Perform","Suspension"];
  var INJ_SHORT={"Injured Reserve":"IR","Physically Unable to Perform":"PUP","Day-To-Day":"Day to day"};

  function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}

  /* ---------- reading ESPN (pure) ---------- */
  /* A team's season leaders: [{cat, key, id, name, pos, num, stat, val, label, line}] in CATS order
     (stat as ESPN shows it, val the number). */
  function leadersOf(j,teamId){
    var t=((j&&j.leaders)||[]).filter(function(x){return String(((x.team||{}).id))===String(teamId)})[0];
    if(!t)return [];
    var out=[];
    CATS.forEach(function(c){
      var cat=(t.leaders||[]).filter(function(x){return x.name===c[0]})[0], l=cat&&(cat.leaders||[])[0], a=l&&l.athlete;
      if(!a)return;
      var ms=l.mainStat||{}, val=typeof l.value==="number"?l.value:parseFloat(String(ms.value==null?"":ms.value).replace(/,/g,""));
      out.push({cat:c[1],key:c[0],val:isFinite(val)?val:null,id:String(a.id||""),name:a.displayName||a.fullName||a.shortName||"",short:a.shortName||a.displayName||"",
        pos:((a.position||{}).abbreviation)||"",num:a.jersey||"",stat:ms.value!=null?String(ms.value):String(l.value==null?"":l.value),
        label:ms.label||"",line:l.summary||""});
    });
    return out;
  }
  var ABS=null;   /* full team name -> abbreviation (from games.js NAMES) */
  function abOf(tm){
    if(tm&&tm.abbreviation)return tm.abbreviation;
    if(!ABS){ABS={};Object.keys(window.NAMES||{}).forEach(function(k){ABS[NAMES[k]]=k})}
    var n=typeof tm==="string"?tm:(tm&&(tm.displayName||tm.name))||"";
    return ABS[n]||"";
  }
  function recOf(e){
    var st=e.stats||[], o=st.filter(function(s){return /^overall$/i.test(s.name||s.type||"")})[0];
    if(o&&(o.summary||o.displayValue))return o.summary||o.displayValue;
    function n(k){var s=st.filter(function(x){return x.name===k})[0];return s?Math.round(+s.value||0):null}
    var w=n("wins"),l=n("losses"),t=n("ties");
    return w==null||l==null?"":w+"-"+l+(t?"-"+t:"");
  }
  /* The division a team is in, from the summary's standings: {title, rows:[{id, ab, rec, me}]}, ESPN's order. */
  function standingOf(j,teamId){
    var groups=(((j&&j.standings)||{}).groups)||[];
    for(var g=0;g<groups.length;g++){
      var ent=(((groups[g]||{}).standings)||{}).entries||[];
      /* ESPN's rows carry the team id and only the city ("Kansas City"): the code comes from the id. */
      var rows=ent.map(function(e){var tm=e.team, id=String(e.id||(tm&&tm.id)||"");return {id:id,ab:(typeof TeamCard!=="undefined"&&TeamCard.abOf(id))||abOf(tm),rec:recOf(e),me:id===String(teamId)}});
      if(rows.some(function(r){return r.me})){
        var title=String(groups[g].header||groups[g].divisionHeader||"").replace(/^\d{4}(-\d{2})?\s*/,"").replace(/\s*Standings$/i,"");
        /* Best record first; ties keep ESPN's order (its tiebreakers). */
        rows.forEach(function(r,i){var n=String(r.rec).split("-").map(Number), g=(n[0]||0)+(n[1]||0)+(n[2]||0);r.pct=g?((n[0]||0)+(n[2]||0)/2)/g:0;r.i=i});
        rows.sort(function(a,b){return b.pct-a.pct||a.i-b.i});
        return {title:title,rows:rows};
      }
    }
    return null;
  }
  /* "2nd" (the division's name is on its table below) */
  function placeOf(s,teamId){
    if(!s)return "";
    var i=s.rows.map(function(r){return r.id}).indexOf(String(teamId)); if(i<0)return "";
    var n=i+1, suf=n===1?"st":n===2?"nd":n===3?"rd":"th";
    return n+suf;
  }
  /* ESPN FPI chances for a team: {playoff, div} (percent), or null when missing or not sensible. */
  function oddsOf(data,teamId){
    var t=((data&&data.teams)||[]).filter(function(x){return String(((x.team||{}).id))===String(teamId)})[0];
    var c=t&&(t.categories||[]).filter(function(x){return x.name==="projections"})[0], v=c&&c.values;
    if(!v)return null;
    var po=v[FPI_PO], dv=v[FPI_DIV], w=v[FPI_W];
    function pct(x){return typeof x==="number"&&x>=0&&x<=100}
    /* Guard against ESPN reordering the columns: chances in range, winning the division never likelier
       than making the playoffs, projected wins within a season. */
    if(!pct(po)||!pct(dv)||dv>po+0.5||typeof w!=="number"||w<0||w>17.5)return null;
    return {playoff:po,div:dv};
  }
  /* A chance as shown (owner, Dec 2026): ESPN's FPI says 100% (or 0%) for a team that hasn't clinched (or isn't out)
     yet, so 100% and 0% only when the standings confirm it (sure / out); otherwise ">99%" and "<1%". Pure. */
  function pctTx(x,sure,out){
    if(x==null)return "–";
    if(sure)return "100%"; if(out)return "0%";
    return x>99?">99%":x<1?"<1%":Math.round(x)+"%";
  }
  /* ESPN's standings into {teamId: clincher mark}: "e" eliminated; "x", "y", "z", "*" clinched a playoff
     spot; "z" and "*" (and "**") the division too. Teams without a mark are left out. Pure. */
  function clinchOf(d){
    var out={};
    (function walk(o){
      if(!o||typeof o!=="object")return;
      (((o.standings||{}).entries)||[]).forEach(function(e){
        var id=String(((e&&e.team)||{}).id||""), s=((e&&e.stats)||[]).filter(function(x){return x&&x.name==="clincher"})[0];
        var v=s&&String(s.displayValue||"").trim().toLowerCase();
        if(id&&v)out[id]=v;
      });
      (o.children||[]).forEach(walk);
    })(d);
    return out;
  }
  /* What a clincher mark settles: {po: playoff spot clinched, div: division clinched, out: eliminated}. Pure. */
  function clinchFacts(v){
    v=v||"";
    return {po:/^(x|y|z|\*)/.test(v),div:/^(z|\*)/.test(v),out:v==="e"};
  }
  /* May a team's record in the standings show? Its game this week (in events): not started, or over,
     ended at least one delay ago (finalOk) and the team isn't "No spoilers" (pref "x"). No game this
     week (bye): yes. Who is playing not known yet (events null): no. Pure. */
  function recordShows(ab,events,finalOk,pref,byes){
    if(!events||!ab)return false;
    var e=events.filter(function(x){return (((x.competitions||[])[0]||{}).competitors||[]).some(function(c){return ((c.team||{}).abbreviation)===ab})})[0];
    /* Not in this week's games: shows only if ESPN lists it on a bye; a team that can't be matched stays held back. */
    if(!e)return !!byes&&byes.indexOf(ab)>=0;
    var st=((((e.competitions||[])[0]||{}).status||e.status||{}).type||{}).state||"pre";
    if(st==="pre")return true;
    if(st==="in")return false;
    return !!finalOk(e)&&pref(ab)!=="x";
  }

  /* ESPN's league table into columns: {"own:passing.totalPointsPerGame": {teamId: value}, "opp:...": ...}.
     null unless (nearly) all 32 teams are in it. Pure. */
  function rankTable(d){
    var defs={}, out={}, n=0;
    ((d&&d.categories)||[]).forEach(function(c){if(c&&c.name&&c.names)defs[c.name]=c.names});
    ((d&&d.teams)||[]).forEach(function(t){
      var id=String(((t&&t.team)||{}).id||""); if(!id)return; n++;
      ((t&&t.categories)||[]).forEach(function(c){
        var names=c.names||defs[c.name]; if(!names||!c.values)return;
        var side=String(c.splitId)==="900"||/^opponent/i.test(c.displayName||"")?"opp":"own";
        names.forEach(function(nm,i){var k=side+":"+c.name+"."+nm, v=c.values[i];
          if(typeof v!=="number"||!isFinite(v))return; out[k]=out[k]||{}; if(!(id in out[k]))out[k][id]=v});
      });
    });
    return n>=30?out:null;
  }
  /* A team's place in a column, as shown: "1st", "T-4th" (shared). Higher is better, or lower when
     lowerBetter (allowed stats). Values compare at one decimal, as ESPN shows them. Pure. */
  function rankTx(col,id,lowerBetter){
    var me=Math.round(col[id]*10), better=0, tied=false;
    Object.keys(col).forEach(function(k){if(k===String(id))return;var v=Math.round(col[k]*10);
      if(lowerBetter?v<me:v>me)better++;else if(v===me)tied=true});
    var n=better+1, m=n%100, suf=m>10&&m<14?"th":(["th","st","nd","rd"][n%10]||"th");
    return (tied?"T-":"")+n+suf;
  }
  /* Ranks for the pregame box score: {statName: {teamId: "4th"}}. A stat gets ranks only when a
     column in the table matches both teams' shown numbers. Pure. */
  function ranksOf(tab,box){
    var teams=((box&&box.teams)||[]).map(function(t){return {id:String((t.team||{}).id),st:t.statistics||[]}});
    if(!tab||teams.length<2)return {};
    var out={};
    teams[0].st.forEach(function(s){
      var nm=s.name||"", allowed=/Allowed$/.test(nm), src=RANK_SRC[nm.replace(/Allowed$/,"")]; if(!src)return;
      var shown=teams.map(function(t){var x=t.st.filter(function(y){return y.name===nm})[0];return x?parseFloat(x.displayValue):NaN});
      src.some(function(c){
        var col=tab[(allowed?"opp:":"own:")+c[0]+"."+c[1]]; if(!col)return false;
        if(!teams.every(function(t,i){return typeof col[t.id]==="number"&&Math.abs(col[t.id]-shown[i])<0.051}))return false;
        out[nm]={}; teams.forEach(function(t){out[nm][t.id]=rankTx(col,t.id,allowed)}); return true;
      });
    });
    return out;
  }
  /* ESPN's league leaders (top 100 per stat) into {stat: {athleteId: value}} for the key players'
     stats; a stat with only a few names is left out. null if none. Pure. */
  function leaderCols(d){
    var out={}, n=0;
    ((d&&d.categories)||[]).forEach(function(c){
      if(!c||!CATS.some(function(x){return x[0]===c.name})||out[c.name])return;
      var col={}, k=0;
      (c.leaders||[]).forEach(function(l){
        var m=/athletes\/(\d+)/.exec(String(((l&&l.athlete)||{}).$ref||""));
        if(m&&typeof l.value==="number"&&isFinite(l.value)&&!(m[1] in col)){col[m[1]]=l.value;k++}
      });
      if(k>=20){out[c.name]=col;n++}
    });
    return n?out:null;
  }
  /* Which season type's league leaders the key players are ranked in (owner, Dec 2026): the regular season
     from week 2 on, and in the playoffs the final regular-season list; none in the preseason, week 1 or the
     off-season, when ESPN's list is legitimately short or empty. Same rule in scripts/espn-shape.js. Pure. */
  function leadersType(k){
    if(!k)return 0;
    if(k.type===3)return 2;
    return k.type===2&&k.week>=2?2:0;
  }
  /* A key player's league rank for the stat shown ("4th", "T-12th"), or "" when the player isn't among
     the leaders or the number there isn't the one shown (another season type, a late update). Pure. */
  function playerRank(cols,p,anyVal){
    var col=cols&&p&&cols[p.key];
    /* 0.051: ESPN rounds averages to one decimal, so a smaller gap is the same number. In the playoffs (anyVal)
       the rank is the regular season's, whatever number the game shows. */
    if(!col||!(p.id in col)||(!anyVal&&(typeof p.val!=="number"||Math.abs(col[p.id]-p.val)>=0.051)))return "";
    return rankTx(col,p.id,false);
  }
  /* A team's injury report: [{id, name, pos, num, status, tag, what, back}], most serious first. Only
     entries dated before kickoff (kick, ms; 0 = unknown): a player hurt in the game itself never shows. Pure. */
  function injuriesOf(j,teamId,kick){
    var t=((j&&j.injuries)||[]).filter(function(x){return String(((x&&x.team)||{}).id)===String(teamId)})[0];
    var out=((t&&t.injuries)||[]).filter(function(x){
      if(!x||!x.athlete||!x.status)return false;
      var d=Date.parse(x.date||"");
      return !kick||(isFinite(d)&&d<kick);
    }).map(function(x){
      var a=x.athlete, dt=x.details||{};
      return {id:String(a.id||""),name:a.displayName||a.fullName||a.shortName||"",pos:((a.position||{}).abbreviation)||"",num:a.jersey||"",
        status:String(x.status),tag:INJ_SHORT[x.status]||String(x.status),what:String(dt.type||""),back:String(dt.returnDate||"")};
    });
    function ord(s){var i=INJ_ORDER.indexOf(s);return i<0?INJ_ORDER.length:i}
    out.sort(function(a,b){return ord(a.status)-ord(b.status)||(a.name<b.name?-1:a.name>b.name?1:0)});
    return out;
  }
  /* The game's season, season type and week, from its summary header. Pure. */
  function weekKey(j){
    var h=(j&&j.header)||{}, se=h.season||{}, wk=(h.week!=null?h.week:(h.competitions&&h.competitions[0]||{}).week);
    return se.year&&se.type&&wk?{season:+se.year,type:+se.type,week:+wk}:null;
  }
  /* The before-this-week table (ranks.json) for this game, or null if it is for another week. Pure. */
  function snapFits(snap,j){
    var k=weekKey(j);
    return !!(k&&snap&&+snap.season===k.season&&+snap.type===k.type&&+snap.week===k.week);
  }
  function preTable(snap,j){return snapFits(snap,j)?rankTable(snap.table):null}
  /* The before-this-week player leaders (ranks.json "players": {stat: {athleteId: value}}), or null. Pure. */
  function prePlayers(snap,j){
    var p=snapFits(snap,j)&&snap.players;
    return p&&typeof p==="object"&&Object.keys(p).length?p:null;
  }
  /* May league ranks show? Other teams' numbers move them, so: only while every team playing this
     week may show its record (recordShows); not while who is playing is unknown. Pure. */
  function ranksShow(events,finalOk,pref){
    if(!events)return false;
    return events.every(function(e){return (((e.competitions||[])[0]||{}).competitors||[]).every(function(c){
      return recordShows((c.team||{}).abbreviation,events,finalOk,pref,[])})});
  }

  /* ---------- fetching ---------- */
  function report(why,e){if(typeof Monitor!=="undefined")Monitor.problem("pregame-odds",{why:why},e)}
  function reportLeaders(why,e){if(typeof Monitor!=="undefined")Monitor.problem("pregame-leaders",{why:why},e)}
  function reportRanks(why,e){if(typeof Monitor!=="undefined")Monitor.problem("pregame-ranks",{why:why},e)}
  /* The ranks to use now: the live table while ranks may show; otherwise the one from before this
     week (ranks.json), marked old; otherwise none. */
  function rankTab(safe,j){
    var tab=safe&&rk.data?rankTable(rk.data):null;
    if(tab)return {tab:tab,old:false};
    tab=preTable(pre.data,j);
    return {tab:tab,old:!!tab};
  }
  function redraw(){if(S.view==="game"&&S.state==="pre"){S.keys.drives=null;render()}}
  /* The standings' clinched and eliminated marks. No report on failure: without them the chances just stay at ">99%" / "<1%". */
  function needStand(now){
    if(stand.busy||now-stand.at<=(stand.data?PRE_STAND_MS:PRE_RETRY_MS))return;
    stand.busy=true;
    getJSON(PRE_STAND_URL).then(function(d){stand.data=d;stand.at=Date.now()},function(){stand.at=Date.now()})
    .then(function(){stand.busy=false;redraw()});
  }
  /* The two chance rows. Clinched and eliminated follow the chances' hold-back: they are only read while the chances show. */
  function chanceRows(T,oa,oh){
    var cl=stand.data?clinchOf(stand.data):{}, fa=clinchFacts(cl[String(T.away.id)]), fh=clinchFacts(cl[String(T.home.id)]);
    return [["Make playoffs",pctTx(oa&&oa.playoff,fa.po,fa.out),pctTx(oh&&oh.playoff,fh.po,fh.out)],
      ["Win division",pctTx(oa&&oa.div,fa.div,fa.out),pctTx(oh&&oh.div,fh.div,fh.out)]];
  }
  function need(j){
    var now=Date.now();
    needStand(now);
    if(!fpi.busy&&(fpi.data?now-fpi.at>PRE_FPI_MS:now-fpi.at>PRE_RETRY_MS)){
      fpi.busy=true;
      getJSON(PRE_FPI_URL).then(function(d){fpi.data=d;fpi.at=Date.now();
        var T=teamsOf(j);if(T.home&&!oddsOf(d,T.home.id))report("shape")},
        function(e){fpi.at=Date.now();report("fetch",e)})
      .then(function(){fpi.busy=false;redraw()});
    }
    if(!rk.busy&&now-rk.at>(rk.data?PRE_RANK_MS:PRE_RETRY_MS)){
      rk.busy=true;
      getJSON(PRE_RANK_URL).then(function(d){rk.data=d;rk.at=Date.now();if(!rankTable(d))reportRanks("shape")},
        function(e){rk.at=Date.now();reportRanks("fetch",e)})
      .then(function(){rk.busy=false;redraw()});
    }
    if(!pre.busy&&now-pre.at>(pre.data?PRE_RANK_MS:PRE_RETRY_MS)){
      pre.busy=true;
      getJSON(rootUrl("ranks.json")+"?t="+now).then(function(d){pre.data=d;pre.at=Date.now()},function(){pre.at=Date.now()})
      .then(function(){pre.busy=false;redraw()});
    }
    var wkk=weekKey(j), lt=leadersType(wkk), lkey=lt&&wkk?PRE_LEAD_URL.replace("{y}",String(wkk.season)).replace("{t}",String(lt)):"";
    if(lkey!==ld.key){ld.key=lkey;ld.data=null;ld.at=0}
    if(lkey&&!ld.busy&&now-ld.at>(ld.data?PRE_RANK_MS:PRE_RETRY_MS)){
      ld.busy=true;
      getJSON(lkey).then(function(d){if(ld.key===lkey){ld.data=d;ld.at=Date.now();if(!leaderCols(d))reportLeaders("shape")}},
        function(e){ld.at=Date.now();reportLeaders("fetch",e)})
      .then(function(){ld.busy=false;redraw()});
    }
    var h=(j&&j.header)||{}, se=h.season||{}, wk=(h.week!=null?h.week:(h.competitions&&h.competitions[0]||{}).week);
    var key=se.year&&se.type&&wk?"?dates="+se.year+"&seasontype="+se.type+"&week="+wk:"";
    if(key!==board.key){board.key=key;board.ev=null;board.byes=null;board.at=0}
    if(!board.busy&&now-board.at>(board.ev?PRE_BOARD_MS:PRE_RETRY_MS)){
      board.busy=true;
      getJSON(API+"/scoreboard"+key).then(function(sb){if(board.key===key){board.ev=sb.events||[];board.byes=(((sb.week||{}).teamsOnBye)||[]).map(function(t){return t&&t.abbreviation}).filter(Boolean);board.at=Date.now()}},
        function(){board.at=Date.now()})
      .then(function(){board.busy=false;redraw()});
    }
  }

  /* ---------- drawing ---------- */
  function sty(c){return c?' style="--tc:'+c.bg+';--tci:'+c.ink+(c.edge?';box-shadow:inset 0 0 0 1px var(--team-edge)':'')+'"':''}
  function tap(ab){return typeof TeamCard!=="undefined"?TeamCard.attr(ab):""}
  function face(p,c){
    if(!window.Players)return "";
    var r=Players.byId(p.id)||{name:p.name,pos:p.pos,num:p.num};
    return Players.face(r,{size:44,num:p.num,bg:c&&c.bg,ink:c&&c.ink});
  }
  /* The two key players cards, each player with his league rank for the stat shown. */
  function keysHtml(j,T,TC,oddsOk){
    var parts=[];
    /* Player ranks move with other games too: live only while the team ranks may show, else from before this week.
       In the playoffs they are the final regular-season ranks, which no game can change, so they always show. */
    var post=(weekKey(j)||{}).type===3, ldc=ld.data&&ld.key?leaderCols(ld.data):null;
    var pc=(oddsOk||post)?ldc:null, pold=false;
    if(!pc&&!post){pc=prePlayers(pre.data,j);pold=!!pc}
    var pwait=!post&&!pc&&!oddsOk&&board.ev&&(ld.data||pre.data);
    [[T.away,TC[T.away.id]],[T.home,TC[T.home.id]]].forEach(function(x){
      var L=leadersOf(j,x[0].id); if(!L.length)return;
      var any=false;
      parts.push('<div class="card pt pg-keys"'+sty(x[1])+'><h3>'+esc(x[0].ab)+' key players</h3><ul class="pg-pl">'+L.map(function(p){
        var r=playerRank(pc,p,post); if(r)any=true;
        return '<li>'+face(p,x[1])+'<div class="pg-who"><small>'+esc(p.cat)+'</small><b>'+esc(p.short)+'</b><span>'+esc([p.pos,p.line].filter(Boolean).join(" · "))+'</span></div>'+
          '<div class="pg-num"><b>'+esc(p.stat)+'</b><small>'+esc(p.label)+'</small>'+(r?'<small class="rk">'+esc(r)+' in NFL</small>':'')+'</div></li>'}).join("")+'</ul>'+
        (any&&post?'<div class="pg-src">NFL rank in the regular season</div>':any&&pold?'<div class="pg-src">NFL rank before this week\'s games</div>':pwait?'<div class="pg-src">NFL ranks show once the games under way match your delay.</div>':'')+'</div>');
    });
    return parts.join("");
  }
  /* The injury report button (the sheet itself is drawn by drawInj). */
  function injButton(j,T,TC){
    if(!j.injuries)return "";
    var kick=Date.parse(hdrComp(j).date||"")||0;
    inj={j:j,T:T,TC:TC,kick:kick};
    if(injOpen())drawInj();
    return '<button type="button" class="replaybtn pg-inj" aria-haspopup="dialog">Injury report<small>'+esc(T.away.ab)+' '+injuriesOf(j,T.away.id,kick).length+' · '+esc(T.home.ab)+' '+injuriesOf(j,T.home.id,kick).length+'</small></button>';
  }
  function html(j,T){
    if(!T.away||!T.home)return "";
    need(j);
    var TC=badgeColors(j,T), ca=TC[T.away.id], ch=TC[T.home.id];
    var sa=standingOf(j,T.away.id), sh=standingOf(j,T.home.id);
    var oa=oddsOf(fpi.data,T.away.id), oh=oddsOf(fpi.data,T.home.id);
    /* Division tables. A rival whose record can't show yet could also give its result away through the
       order and places, so then the table is alphabetical, without places, and the matchup leaves out
       the division place. */
    var now=Date.now(), playing=[T.away.ab,T.home.ab], hidden={};
    function finalOk(e){return Delay.finalSafe(e.id)||now-Date.parse(e.date)>LONG_AGO}
    function nm(ab){return (window.NAMES&&NAMES[ab])||ab}
    var divs=[sa,sh&&(!sa||sh.title!==sa.title)?sh:null].filter(Boolean).map(function(s){
      var shows=s.rows.map(function(r){return playing.indexOf(r.ab)>=0||recordShows(r.ab,board.ev,finalOk,teamPref,board.byes)});
      var safe=shows.every(Boolean), rs=s.rows.map(function(r,i){return {r:r,show:shows[i]}});
      if(!safe){hidden[s.title]=1;rs.sort(function(a,b){return nm(a.r.ab)<nm(b.r.ab)?-1:1})}
      return '<div class="card pg-div"><h3>'+esc(s.title||"Division")+'</h3><table class="pg-st">'+rs.map(function(x,i){
        var mine=playing.indexOf(x.r.ab)>=0;
        return '<tr'+(mine?' class="me"':'')+tap(x.r.ab)+'><td>'+(safe?i+1:"")+'</td><td>'+esc(nm(x.r.ab)||x.r.ab||"–")+'</td><td>'+(x.show?esc(x.r.rec):'<span class="pend" aria-label="Shows once their game matches your delay">–</span>')+'</td></tr>'}).join("")+'</table>'+
        (safe?'':'<div class="pg-src">'+(board.ev?"Some teams are playing: their records and the order show once their games match your delay.":"Checking who is playing…")+'</div>')+'</div>';
    });
    function place(s,id){return s&&!hidden[s.title]?placeOf(s,id):""}
    function myRec(s,id){var r=s&&s.rows.filter(function(x){return x.me})[0];return r?r.rec:""}
    var awayComp=(hdrComp(j).competitors||[]).filter(function(c){return c.homeAway==="away"})[0], homeComp=(hdrComp(j).competitors||[]).filter(function(c){return c.homeAway==="home"})[0];
    function hdrRec(c){var r=((c&&c.record)||[]).filter(function(x){return x.type==="total"})[0]||((c&&c.record)||[])[0];return r?(r.summary||r.displayValue||""):""}
    var rows=[["Record",myRec(sa,T.away.id)||hdrRec(awayComp),myRec(sh,T.home.id)||hdrRec(homeComp)],
      ["Division",place(sa,T.away.id),place(sh,T.home.id)]];
    /* The chances move with other games' results too, so they show only when the league ranks may (no game this week
       under way or ended less than one delay ago, no No spoilers team played). */
    var oddsOk=ranksShow(board.ev,finalOk,teamPref);
    if(!oddsOk){oa=null;oh=null}
    if(oa||oh)rows.push.apply(rows,chanceRows(T,oa,oh));
    var out=[];
    out.push('<p class="pg-hint">Kickoff soon. Start DAZN at kickoff, then match the first play with the delay buttons above. Tap a team for its schedule and roster.</p>');
    out.push('<div class="cmp pg-match"><div class="cmphead"><span class="badge"'+sty(ca)+tap(T.away.ab)+'>'+esc(T.away.ab)+'</span><span class="lbl">Season so far</span><span class="badge"'+sty(ch)+tap(T.home.ab)+'>'+esc(T.home.ab)+'</span></div>'+
      rows.filter(function(r){return r[1]||r[2]}).map(function(r){return '<div class="crow"><div class="cvals"><b>'+esc(r[1]||"–")+'</b><span>'+esc(r[0])+'</span><i>'+esc(r[2]||"–")+'</i></div></div>'}).join("")+
      (oa||oh?'<div class="pg-src">Chances: ESPN Football Power Index</div>':fpi.data&&board.ev&&!oddsOk?'<div class="pg-src">Playoff and division chances show once the games under way match your delay.</div>':'')+'</div>');
    if(j.boxscore&&typeof teamCmp==="function"){
      var safe=oddsOk, rt=rankTab(safe,j), ranks=ranksOf(rt.tab,j.boxscore);
      var note=Object.keys(ranks).length?(rt.old?"Small numbers: rank among the 32 teams before this week's games":"Small numbers: rank among the 32 teams"):
        safe||!board.ev||(!rk.data&&!pre.data)?"":"League ranks show once the games under way match your delay.";
      out.push(teamCmp(j.boxscore,T,TC,true,ranks,note));
    }
    out.push(keysHtml(j,T,TC,oddsOk), injButton(j,T,TC));
    out.push(divs.join(""));
    return out.join("");
  }
  /* ---------- injury report sheet ---------- */
  var inj=null, injFrom=null;
  function injOpen(){return !$("injSheet").hidden}
  function drawInj(){
    if(!inj)return;
    var T=inj.T, parts=[];
    [T.away,T.home].forEach(function(t){
      var L=injuriesOf(inj.j,t.id,inj.kick), c=inj.TC[t.id]||{};
      parts.push('<h3 class="tc-h">'+esc((window.NAMES&&NAMES[t.ab])||t.ab)+'</h3>');
      if(!L.length){parts.push('<div class="tc-wait">No injuries reported.</div>');return}
      parts.push('<ul class="pg-pl inj-l">'+L.map(function(p){
        var back=p.back?new Date(p.back+"T12:00:00Z"):null, bt=back&&!isNaN(back.getTime())?"back "+back.toLocaleDateString("en-GB",{day:"numeric",month:"short"})+" (est.)":"";
        return '<li>'+face({id:p.id,name:p.name,pos:p.pos,num:p.num},c)+'<div class="pg-who"><b>'+esc(p.name)+'</b><span>'+esc([p.pos,p.what,bt].filter(Boolean).join(" · "))+'</span></div>'+
          '<span class="inj-st'+(INJ_ORDER.indexOf(p.status)>=0&&INJ_ORDER.indexOf(p.status)<2?' out':'')+'">'+esc(p.tag)+'</span></li>'}).join("")+'</ul>');
    });
    parts.push('<div class="pg-src">ESPN injury report, from before kickoff</div>');
    $("injBody").innerHTML=parts.join("");
  }
  function openInj(from){
    if(!inj)return;
    injFrom=from||null;
    $("injSheet").hidden=false;$("scrim").hidden=false;
    $("injBody").scrollTop=0;$("injSheet").scrollTop=0;
    drawInj();
    if(window.Players&&Players.ready)Players.ready(function(){if(injOpen())drawInj()});
    $("injDone").focus();
  }
  function closeInj(){
    if($("injSheet").hidden)return false;
    $("injSheet").hidden=true;
    if($("sheet").hidden)$("scrim").hidden=true;
    if(injFrom&&injFrom.isConnected&&injFrom.focus)injFrom.focus();
    return true;
  }
  if(typeof document!=="undefined"){
    document.addEventListener("click",function(ev){var t=/** @type {Element} */(ev.target), b=t&&t.closest&&t.closest(".pg-inj");if(b)openInj(b)});
    $("injDone").onclick=closeInj;
  }

  return {html:html,closeInj:closeInj,injOpen:injOpen,leadersOf:leadersOf,leaderCols:leaderCols,leadersType:leadersType,playerRank:playerRank,injuriesOf:injuriesOf,prePlayers:prePlayers,standingOf:standingOf,placeOf:placeOf,oddsOf:oddsOf,recordShows:recordShows,pctTx:pctTx,clinchOf:clinchOf,clinchFacts:clinchFacts,
    rankTable:rankTable,rankTx:rankTx,ranksOf:ranksOf,ranksShow:ranksShow,weekKey:weekKey,preTable:preTable};
})();
