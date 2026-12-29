/* Delay Booth · PlayText: reading ESPN's play text, in one place. Used by the info box and the chips
   (chartspec.js) and by the other games' scoring lines and drive stories (alerts.js).
   Pure text: no page, no state. Uses feed.js's text helpers (cleanText, ftext, ab2, ydStr, ...).

   PlayText.SPOT, .STOP           pattern pieces: a spot ("NE 30", the 50), where a carrier was stopped
   PlayText.nameKey(name)         "A.St. Brown" -> "astbrown", for looking names up
   PlayText.nameKeys(name)        all keys a box-score/roster name is found by ("J.J. McCarthy" -> ["jjmccarthy","jmccarthy"])
   PlayText.namesIn(line)         every player name in a line, short or full, in reading order
   PlayText.tidy(raw)             the play without formations, tacklers, legalese; PAT / 2-pt / fumbles said briefly
   PlayText.intOf(text)           an interception: who, where, the play before it, the return
   PlayText.keptFumble(raw,team)  a return the returning team fumbled and got back: {extra yards} or null
   PlayText.retSuffix(kf)         ", fumbled and kept" for such a return, else ""
   PlayText.yardsAfter(text)      the yards of every carry that starts a sentence, added up
   PlayText.scoreDetail(p,j)      the short scoring line for another game: "J.Gibbs, 12 yds"
   PlayText.driveStory(j,p,kind)  a scoring drive's outcome and its biggest contributors */
"use strict";
var PlayText=(function(){

  /* ---------- pattern pieces ---------- */
  /* A spot as ESPN writes it: a team code and a yard line ("NE 30", rarely "NE -2"), or the 50. */
  var SPOT="(?:[A-Z]{2,4} -?\\d+|50)";
  /* Where a carrier was stopped, written before his yards (optional): "to NE 40 ", "pushed ob at 50 ". */
  var STOP="(?:(?:to|pushed ob at|ran ob at) "+SPOT+" )?";
  /* One carry: "R.Lane to NE 40 for 12 yards". Group 1: the yards. */
  var CARRY="\\S+ "+STOP+"for (-?\\d+) yards?";
  /* A carry that starts a sentence (". R.Lane to NE 40 for 12 yards"), anywhere in the text. */
  var CARRY_AFTER=new RegExp("\\.\\s+"+CARRY,"g");

  function noParens(t){return t.replace(/\s*\([^)]*\)/g,"")}

  /* The yards of every carry that starts a sentence, added up (the return after a recovery, laterals). */
  function yardsAfter(t){var n=0, m; CARRY_AFTER.lastIndex=0; while((m=CARRY_AFTER.exec(t)))n+=+m[1]; return n}
  /* The yards of the first such carry, or null. */
  function firstCarry(t){CARRY_AFTER.lastIndex=0; var m=CARRY_AFTER.exec(t); CARRY_AFTER.lastIndex=0; return m?+m[1]:null}

  /* ---------- names ---------- */
  /* Names as ESPN writes them: short ("M.Stafford", "A.St. Brown") or, on some plays (often scores), full
     ("Caleb Williams", "Amon-Ra St. Brown", "DJ Moore", "Ja'Marr Chase"), looked up as first initial + last name. */
  var SHORT_NAME=/\b[A-Z][a-z]?\.(?:St\. )?[A-Z][A-Za-z'\-]+/g;
  var TWO_INITIAL_NAME=/\b[A-Z]\.\s?[A-Z]\.\s?(?:St\. )?[A-Z][A-Za-z'\-]+(?: (?:Jr\.|Sr\.|III|II|IV))?/g;   /* "J.J. McCarthy" as written in play text */
  var FULL_NAME=/\b([A-Z][A-Za-z'’]+(?:-[A-Z][A-Za-z]+)?)\s+((?:St\. )?[A-Z][A-Za-z'’\-]+(?: (?:Jr\.|Sr\.|III|II|IV))?)/g;
  /* A name's suffix, left out when a full name is looked up. */
  var SUFFIX=/ (Jr\.|Sr\.|III|II|IV)$/, ONLY_SUFFIX=/^(Jr|Sr|III|II|IV)$/;
  /* A name already in the short form ("C.Williams"). */
  var IS_SHORT=/^[A-Z][a-z]?\./;
  /* A short name with an optional suffix, as a regex group, for the scoring lines' patterns
     ("J.Gibbs", "Mi.Wilson", "A.St. Brown", "K.Walker III"). */
  var NM="([A-Z][a-z]{0,2}\\.\\s?(?:St\\. )?[A-Z][A-Za-z'\\-]+(?: (?:Jr|Sr|II|III|IV)\\.?)?)";

  function nameKey(n){return String(n||"").toLowerCase().replace(/[^a-z]/g,"")}
  /* A first name written as two initials ("J.J. McCarthy", "C.J. Stroud", "A.J. Brown"). */
  var TWO_INITIALS=/^([A-Z])\.\s?[A-Z]\.\s*(\S.*)$/;
  /* Every key a box-score or roster name can be named by in play text: as given, without a suffix, and with
     a two-initial first name cut to one, since the play text writes "J.McCarthy" for "J.J. McCarthy". */
  function nameKeys(n){
    n=String(n||""); var out=[], add=function(x){var k=nameKey(x);if(k&&out.indexOf(k)<0)out.push(k)};
    [n,n.replace(SUFFIX,"")].forEach(function(x){add(x);var m=TWO_INITIALS.exec(x);if(m)add(m[1]+m[2])});
    return out;
  }
  /* Every name in a line as {i: where, t: as written, k: lookup key}, in reading order. Capitalised words
     that aren't players ("TOUCHDOWN Caleb") are found too: callers keep only keys they know. */
  function namesIn(l){
    var hits=[], m;
    TWO_INITIAL_NAME.lastIndex=0; while((m=TWO_INITIAL_NAME.exec(l)))hits.push({i:m.index,t:m[0],k:nameKey(m[0].replace(SUFFIX,""))});
    SHORT_NAME.lastIndex=0; while((m=SHORT_NAME.exec(l)))hits.push({i:m.index,t:m[0],k:nameKey(m[0])});
    FULL_NAME.lastIndex=0;
    while((m=FULL_NAME.exec(l))){
      FULL_NAME.lastIndex=m.index+m[0].indexOf(m[2],m[1].length);   /* also try the 2nd word as a first name ("TOUCHDOWN Caleb Williams") */
      if(ONLY_SUFFIX.test(m[2]))continue;   /* "Walker III", the end of a name already found */
      hits.push({i:m.index,t:m[0],k:nameKey(m[1].charAt(0)+m[2].replace(SUFFIX,""))});
    }
    return hits.sort(function(a,b){return a.i-b.i});
  }
  /* The name keys of the players in a game's box score (with and without a suffix). */
  function boxNames(j){
    var known={};
    ((j&&j.boxscore||{}).players||[]).forEach(function(tb){(tb.statistics||[]).forEach(function(st){(st.athletes||[]).forEach(function(a){
      var n=String((a.athlete||{}).shortName||(a.athlete||{}).displayName||"");
      nameKeys(n).forEach(function(k){known[k]=true});
    })})});
    return known;
  }
  /* Full names of known players in their short form ("Caleb Williams" -> "C.Williams"), so one set of
     patterns reads both. Each name and each player is looked at once, as the info box's plates do. */
  function shortNames(t,known){
    var seenText={}, seenKey={};
    namesIn(t).forEach(function(h){
      if(seenText[h.t])return; seenText[h.t]=1;
      if(!known[h.k]||seenKey[h.k])return; seenKey[h.k]=1;
      if(IS_SHORT.test(h.t))return;
      var sp=h.t.indexOf(" "); t=t.split(h.t).join(h.t.charAt(0)+"."+h.t.slice(sp+1));
    });
    return t;
  }

  /* ---------- the play said briefly (info box) ---------- */
  /* Sentences that are not the play: eligibility reports, injury notes, replay notes. Reviews and
     challenges are settled before this (ftext keeps the final ruling only). */
  function scrub(t){
    return t.replace(/^.*?reported in as eligible\.\s*/i,"")
      .replace(/\*\*\s*Injury Update:\s*[A-Z]{2,4}-\S+(?:\s+[a-z][^.]*)?\.\s*/g,"").replace(/\s*\*\*.*$/,"")
      .replace(/\s*[A-Z]{2,4}-\S+ (?:was injured during the play|has returned to the game)\.?/g,"")
      .replace(/\s*The [^.]* was assisted by replay\.?/gi,"").replace(/\s*Fumble Forced by \S+\.?/g,"").trim();
  }
  var OFFSETTING={};   /* marks the offsetting-fouls step: it notes the fouls and says so at the end */
  /* The clean-up steps, applied in this order: [pattern, replacement, why]. */
  var TIDY=[
    [/^\((?:Punt|Field Goal|Run|Pass) formation\)\s*/i, "", "formation"],
    [/(\S+) FUMBLES \(Aborted\)/, "Aborted snap. $1 FUMBLES", "an aborted snap, said first"],
    [/^(\S+) Aborted\.\s+(\S+) FUMBLES/, "Aborted snap. $2 FUMBLES", "the same, other wording"],
    [/\s*\([^)]*\)/g, "", "tacklers, pressure and other notes in parentheses"],
    [/\s*\[[^\]]*\]/g, "", "notes in brackets"],
    [/([a-z0-9])\.(?=[A-Z]{2,}|Penalty\b|The\b)/g, "$1. ", "a missing space after a sentence"],
    [/,?\s*(?:Center|Holder)-\S+?(?=[,.](?:\s|$)|$)/g, "", "snapper and holder"],
    [/\s*\S+ extra point is GOOD\.?/g, " PAT good.", "extra point, briefly"],
    [/\s*\S+ extra point is (?:No Good|BLOCKED)[^.]*\.?/gi, " PAT missed.", "missed extra point, briefly"],
    [/\s*TWO-POINT CONVERSION ATTEMPT\.\s*.*?ATTEMPT (SUCCEEDS|FAILS)\.?/, function(_,r){return r==="SUCCEEDS"?" 2-pt good.":" 2-pt failed."}, "two-point try, briefly"],
    [/\s*DEFENSIVE TWO-POINT ATTEMPT\.\s*(.*?)\s*ATTEMPT (SUCCEEDS|FAILS)\.?/, function(_,w,r){return r==="SUCCEEDS"?" Defensive 2-pt: "+w.replace(/\.$/,"")+".":""}, "defensive two-point return"],
    [/\s*Penalty on [^,]+,[^,]+, declined\.?/gi, "", "declined fouls"],
    [/,?\s*TOUCHDOWN NULLIFIED by Penalty\.?/i, " · TD nullified.", "a touchdown wiped out"],
    [/^Direct snap to \S+?\.\s+/, "", "direct snap"],
    [new RegExp(",?\\s*impetus ends at "+SPOT,"g"), "", "impetus legalese"],
    [/,?\s*(downed|fair catch) by \S+?(?=[,.](?:\s|$)|$)/g, ", $1", "who downed or fair-caught a kick"],
    [new RegExp("\\s*Penalty on [A-Z]{2,4}(?:-\\S+)?, [^,]+, offsetting(?:, enforced at "+SPOT+")?(?: - No Play)?\\.?","gi"), OFFSETTING, "offsetting fouls: said once at the end"],
    [/\s*\d+-second runoff[^.]*\./g, "", "clock runoff"],
    [new RegExp("\\s*\\S+ MUFFS catch,?\\s*(?:touched at "+SPOT+",\\s*)?RECOVERED by ([A-Z]{2,4})-\\S+? at ("+SPOT+")\\.?","gi"), " MUFFED, $1 recovers at $2.", "muff, recovered by a team"],
    [new RegExp("\\s*\\S+ MUFFS catch,?\\s*(?:touched at "+SPOT+",\\s*)?and recovers at ("+SPOT+")\\.?","g"), " MUFFED, recovered at $1.", "muff, the muffer recovers"],
    [new RegExp("\\s*\\S+ MUFFS catch,?\\s*ball out of bounds at ("+SPOT+")\\.?","g"), " MUFFED, out of bounds at $1.", "muff out of bounds"],
    [new RegExp("FUMBLES(?: at "+SPOT+")?,?\\.?\\s*(?:touched at "+SPOT+",\\s*)?RECOVERED by ([A-Z]{2,4})-\\S+? at ("+SPOT+")\\.?(?:\\s*(?!Lateral)\\S+ (?:to "+SPOT+" )?for (?:-?\\d+ yards?|no gain)(?=[.,]|$)\\.?)?","gi"), "FUMBLE, $1 recovers at $2.", "fumble recovered by a team (its run after it is dropped)"],
    [new RegExp("FUMBLES(?: at "+SPOT+")?,?\\s*(?:touched at "+SPOT+",\\s*)?and recovers at ("+SPOT+")\\.?","g"), "FUMBLE, recovered at $1.", "fumble, the fumbler recovers"],
    [new RegExp("FUMBLES(?: at "+SPOT+")?,?\\s*ball out of bounds (?:at ("+SPOT+")|in End Zone)\\.?","g"), function(_,a){return a?"FUMBLE, out of bounds at "+a+".":"FUMBLE, out of the end zone."}, "fumble out of bounds"]
  ];
  /* Shared clean-up for the info box: used for both the snap text and the result text. */
  function tidy(raw){
    var t=scrub(cleanText(ftext(raw))), offsetting=false;
    TIDY.forEach(function(step){
      t=t.replace(step[0],step[1]===OFFSETTING?function(){offsetting=true;return ""}:step[1]);
    });
    if(offsetting)t=t.replace(/[\s.]*$/,"")+". Offsetting penalties, no play.";
    return t.replace(/\s+/g," ").replace(/\s+([.,])/g,"$1").replace(/,\./g,".").replace(/\.{2,}/g,".").trim();
  }

  /* ---------- interceptions and returns ---------- */
  var INT_AT=new RegExp("INTERCEPTED by (\\S+) at ("+SPOT+")");
  /* The pass before the pick: "<play> [intended for <target>] INTERCEPTED". */
  var INT_BEFORE=/^(.*?)\s+(?:intended for (\S+)\s+)?$/;
  /* The return right after the pick: yards (maybe a touchdown), or "for no gain". Groups: 1 stop spot,
     2 yards, 3 touchdown; 4 stop spot of a no-gain return (only "to" is read there). */
  var INT_RETURN=new RegExp("^\\S+ (?:(?:to|pushed ob at|ran ob at) ("+SPOT+") )?for (-?\\d+) yards?(, TOUCHDOWN)?|^\\S+ (?:to ("+SPOT+") )?for no gain");
  /* A pick-six's return yards; the returner may be written in full ("Kevin Byard for 40 yards, TOUCHDOWN"). */
  var PICK_SIX=/^\S+ (?:\S+ )?for (\d+) yards?, TOUCHDOWN/;
  /* The interception in a play's text, or null:
     by, at       who picked it off, and where ("NE 30")
     play, target the pass before it ("J.Goff pass short right", "A.St. Brown"); play is null if nothing comes before
     from         the text from "INTERCEPTED" on; after: the text after the spot's sentence
     ret          the return: {yds (null: "for no gain"), td, stop (where he was stopped, or null)}, or null
     pickSixYds   the return yards of a pick-six, or null */
  function intOf(t){
    var m=INT_AT.exec(t); if(!m)return null;
    var before=INT_BEFORE.exec(t.slice(0,m.index)), after=t.slice(m.index+m[0].length).replace(/^\.?\s*/,"");
    var r=INT_RETURN.exec(after), six=PICK_SIX.exec(after);
    return {by:m[1], at:m[2], play:before?before[1]:null, target:before&&before[2]||"", from:t.slice(m.index), after:after,
      ret:r?{yds:r[2]!=null?+r[2]:null, td:!!r[3], stop:r[1]||r[4]||null}:null, pickSixYds:six?+six[1]:null};
  }
  /* A return where the returning team fumbled and got the ball back itself: the info box says "fumbled and
     kept", and the yards gained after the recovery count towards the return (the tidied text drops them).
     retTeam: the returning team. Null when there was no such fumble (a lost fumble is a change of possession). */
  function keptFumble(raw,retTeam){
    var rt=noParens(cleanText(ftext(raw))), i=rt.search(/\bFUMBLES\b/), recs=[], m, re=/\bFUMBLES\b[^.]*?recovered by ([A-Z]{2,4})-/gi;
    if(i<0||!retTeam)return null;
    while((m=re.exec(rt)))recs.push(ab2(m[1]));
    /* The fumbler falling on it himself, or the ball going out of bounds, also leaves it with the returning team. */
    var selfRec=/\bFUMBLES\b[^.]*?(?:and recovers|ball out of bounds)/i.test(rt);
    if((!recs.length&&!selfRec)||recs.some(function(x){return x!==ab2(retTeam)}))return null;
    return {extra:yardsAfter(rt.slice(i))};
  }
  function retSuffix(kf){return kf?", fumbled and kept":""}

  /* ---------- other games: the scoring line ---------- */
  /* The first pattern that matches gives the line: [pattern, line from the match]. */
  /** @type {Array<[RegExp, function(RegExpMatchArray): string]>} */
  var SCORE_LINES=[
    [new RegExp(NM+" (\\d+) yard field goal","i"), function(m){return m[1]+", "+ydStr(+m[2])}],
    [new RegExp("INTERCEPTED by "+NM+"(?:.*? for (-?\\d+) yards?)?"), function(m){return "Intercepted by "+m[1]+(m[2]?", "+ydStr(+m[2],"return"):"")}],
    [new RegExp("RECOVERED by [A-Z]{2,3}-"+NM), function(m){return "Fumble recovered by "+m[1]}],
    [new RegExp(NM+" pass .*?(?:to|intended for) "+NM+" for (-?\\d+) yards?"), function(m){return m[1]+" to "+m[2]+", "+ydStr(+m[3])}],
    [new RegExp("^"+NM+" .*?for (-?\\d+) yards?, TOUCHDOWN"), function(m){return m[1]+", "+ydStr(+m[2])}],
    /* Scoring-summary wording: "A.St. Brown 23 Yd pass from J.Goff", "J.Gibbs 4 Yd Run". */
    [new RegExp("^"+NM+" (\\d+) Yd pass from "+NM), function(m){return m[3]+" to "+m[1]+", "+ydStr(+m[2])}],
    [new RegExp("^"+NM+" (\\d+) Yd (?:Run|rush)","i"), function(m){return m[1]+", "+ydStr(+m[2])}]
  ];
  var LINE_MAX=90;   /* longer fallback lines are cut at a word, with "…" */
  /* Shortened to the short form, without the formation. */
  function scoreText(p,known){return shortNames(cleanText(ftext(p.text||"")),known)}
  /* Who scored, for the scores whose text names someone else first; null for any other play. Used by the chip and
     by the drive story, so they always agree.
       {how:"return", n, yds}    a kick or punt returned for a touchdown (the text starts with the kicker)
       {how:"lateral", n, yds}   a touchdown after a lateral: the last man, and his own yards
       {how:"safety", all}       the tacklers, or the man ESPN's short wording credits ("D.Knight Safety") */
  var IS_RETURN=/kickoff return|punt return/i;
  var RETURNER=new RegExp("\\.\\s*"+NM+"(?: [^.]*?)? for (\\d+) yards?, TOUCHDOWN"), RETURNER_ANY=new RegExp(NM+"[^.]*? for (\\d+) yards?, TOUCHDOWN");
  var LATERAL_TD=new RegExp("Lateral to "+NM+" "+STOP+"for (-?\\d+) yards?, TOUCHDOWN");
  var NAME=NM.slice(1,-1), TACKLERS=new RegExp("\\((?:sack split by )?("+NAME+"(?:(?:; ?|, ?| and )"+NAME+")*)\\)"), SAFETY_BY=/^(?!Team\b)(.{3,40}?) Safety\.?$/i;
  function scorerOf(p,known){
    var t=scoreText(p,known), ty=(p.type||{}).text||"", m;
    if(IS_RETURN.test(ty)){m=t.match(RETURNER)||t.match(RETURNER_ANY); return m?{how:"return",n:m[1],yds:+m[2]}:null}
    if((m=t.match(LATERAL_TD)))return {how:"lateral",n:m[1],yds:+m[2]};
    if(!/safety/i.test(ty))return null;
    /* From the full text: the clean-up drops tacklers. */
    if((m=shortNames(ftext(p.text||""),known).match(TACKLERS)))return {how:"safety",all:m[1].match(new RegExp(NAME,"g"))};
    return (m=t.match(SAFETY_BY))?{how:"safety",all:[m[1]]}:null;
  }
  var PASSER=new RegExp("^"+NM+" pass (?!.*INTERCEPTED)");
  /* A short detail line: "Z.Gonzalez, 53 yds", "D.Jones to L.Treadwell, 7 yds", "D.Laube, 95 yd return". */
  function scoreDetail(p,j){
    var known=boxNames(j), t=scoreText(p,known).replace(/^\s*\((?:No Huddle,?\s*)?(?:Shotgun|No Huddle)\)\s*/i,""), r=scorerOf(p,known), m;
    if(r&&r.how==="return")return r.n+", "+ydStr(r.yds,"return");
    if(r&&r.how==="safety")return r.all.join(" and ");
    if(r)return (m=t.match(PASSER))?m[1]+" to "+r.n+", "+ydStr(r.yds):r.n+", "+ydStr(r.yds)+" after a lateral";
    for(var i=0;i<SCORE_LINES.length;i++)if((m=t.match(SCORE_LINES[i][0])))return SCORE_LINES[i][1](m);
    /* Otherwise the first sentence, in the page's yardage format. */
    var f=t.split(/\.\s/)[0].replace(/\bfor (-?\d+) yards?\b/g,function(_,n){return "for "+ydStr(+n)}).replace(/\b(\d+) yards?\b/g,function(_,n){return ydStr(+n)});
    return f.length>LINE_MAX?f.slice(0,LINE_MAX-2).replace(/\s+\S*$/,"")+"…":f;
  }

  /* ---------- other games: what happened on a scoring drive ----------
     outcome: "Touchdown · 8 plays, 75 yds, 4:12". stars: the drive's biggest contributors with their numbers
     on the drive ("D.Achane · 4 carries, 38 yds, TD"); for a defensive score just the scorer. kind: TD, FG,
     SAFETY or DEF TD (alerts.js scoreKind). */
  var STAR_COUNT=3;   /* contributors shown */
  /* How much each kind of contribution counts when picking them: passing yards count a bit less than
     rushing and receiving yards; a touchdown is worth 15 yards, a field goal 30. */
  var WEIGHT={pass:0.6,td:15,fg:30};
  function driveStory(j,p,kind){
    var T=teamsOf(j), d=driveOf(j,p);
    var plays=d?(d.plays||[]).slice(0,(d.plays||[]).findIndex(function(q){return q.id===p.id})+1):[p];
    var real=plays.filter(function(q){return !isNonPlay(q)&&!isOfficialTO(q)}), known=boxNames(j);
    var outcome=outcomeOf(T,d,p,kind,real), t0=scoreText(p,known), by=scorerOf(p,known), m, stars=[];
    var tdY=(t0.match(/for (\d+) yards?, TOUCHDOWN/)||[])[1];
    if(kind==="DEF TD"){
      if(by&&by.how==="lateral")stars.push({n:by.n,s:ydStr(by.yds)+" after a lateral, TD"});
      else if((m=t0.match(new RegExp("INTERCEPTED by "+NM))))stars.push({n:m[1],s:"INT"+(tdY?", "+ydStr(+tdY,"return"):"")+", TD"});
      else if((m=t0.match(new RegExp("RECOVERED by [A-Z]{2,4}-"+NM))))stars.push({n:m[1],s:"Fumble recovery"+(tdY?", "+ydStr(+tdY,"return"):"")+", TD"});
      return {kind:kind,outcome:outcome,stars:stars};
    }
    /* Kick and punt return touchdowns: the returner is the story, not the drive. */
    var ty=(p.type||{}).text||"";
    if(IS_RETURN.test(ty)){
      if(by)stars.push({n:by.n,s:ydStr(by.yds,"return")+", TD"});
      return {kind:kind,outcome:/punt/i.test(ty)?"Punt return TD":"Kickoff return TD",stars:stars};
    }
    if(kind==="SAFETY"){((by&&by.all)||[]).forEach(function(n){stars.push({n:n,s:"Safety"})});return {kind:kind,outcome:outcome,stars:stars}}
    return {kind:kind,outcome:outcome,stars:topPlayers(real,known)};
  }
  /* The drive the scoring play is in (the last one, if ESPN lists it twice). */
  function driveOf(j,p){var d=null;drivesOf(j).forEach(function(x){if((x.plays||[]).some(function(q){return q.id===p.id}))d=x});return d}
  function outcomeOf(T,d,p,kind,real){
    var off=d&&d.team?(T.byId[String(d.team.id)]||{}):{}, offNm=off.nm||off.ab||"";
    var yds=0; real.forEach(function(q){if(typeof q.statYardage==="number"&&!/kick|punt|field goal|extra point|penalty|timeout/i.test((q.type||{}).text||""))yds+=q.statYardage});
    var st=(d&&d.start)||{}, dt=d&&d.timeElapsed&&d.timeElapsed.displayValue;
    var n=real.filter(function(q){return !/extra point|two.?point|kickoff/i.test((q.type||{}).text||"")}).length;
    var what=kind==="FG"?"Field goal":kind==="SAFETY"?"Safety":kind==="DEF TD"?(/INTERCEPTED/i.test(p.text||"")?"Pick-six":"Fumble return TD"):"Touchdown";
    if(kind==="DEF TD"||kind==="SAFETY")return [what,offNm?"on the "+offNm+" drive":""].filter(Boolean).join(" ");
    return [what,n+" play"+(n===1?"":"s")+", "+ydStr(yds)+(dt?", "+dt:""),st.text?"from "+st.text:""].filter(Boolean).join(" · ");
  }
  /* Each player's numbers on the drive, from the play text; the biggest contributors first. */
  function topPlayers(real,known){
    var P={};
    function pl(nm){return P[nm]=P[nm]||{n:nm,att:0,cmp:0,py:0,car:0,ry:0,rec:0,cy:0,lat:0,td:0,fg:0}}
    real.forEach(function(q){tally(q,known,pl)});
    var list=Object.keys(P).map(function(k){var x=P[k];x.score=Math.abs(x.py)*WEIGHT.pass+Math.abs(x.ry)+Math.abs(x.cy)+Math.abs(x.lat)+x.td*WEIGHT.td+(x.fg?WEIGHT.fg:0);return x})
      .filter(function(x){return x.score>0}).sort(function(a,b){return b.score-a.score});
    return list.slice(0,STAR_COUNT).map(function(x){
      var bits=[];
      if(x.att)bits.push(x.cmp+"/"+x.att+", "+ydStr(x.py));
      if(x.car)bits.push(x.car+(x.car===1?" carry, ":" carries, ")+ydStr(x.ry));
      if(x.rec)bits.push(x.rec+(x.rec===1?" catch, ":" catches, ")+ydStr(x.cy));
      if(x.lat)bits.push(ydStr(x.lat)+" after a lateral");
      if(x.td)bits.push("TD");
      if(x.fg)bits.push(x.fg+" yd FG");
      return {n:x.n,s:bits.join(", ")};
    });
  }
  var FG_GOOD=new RegExp("^"+NM+" (\\d+) yard field goal is GOOD"), INCOMPLETE=new RegExp("^"+NM+" pass incomplete");
  var CATCH=new RegExp("^"+NM+" pass [^.]*?to "+NM+"[^.]*? for (-?\\d+) yards?"), CATCH_NO_GAIN=new RegExp("^"+NM+" pass [^.]*?to "+NM+"[^.]*? for (no gain)");
  var LATERAL=new RegExp("Lateral to "+NM+" "+STOP+"for (-?\\d+) yards?","g");
  var CARRY_BY=new RegExp("^"+NM+" (?:[a-z][^.]*? )?for (-?\\d+) yards?"), CARRY_NO_GAIN=new RegExp("^"+NM+" (?:[a-z][^.]*? )?for (no gain)");
  /* One play's numbers: completions, carries, catches, touchdowns, field goals (plays wiped out by a foul,
     kicks and sacks don't count; a foul after the play is left out). */
  function tally(q,known,pl){
    var t=shortNames(cleanText(ftext(q.text||"")),known).replace(/^\s*\([^)]*\)\s*/,""), ty=(q.type||{}).text||"", mm;
    if(/No Play|NULLIFIED/i.test(t)||/kickoff|punt|extra point|two.?point|timeout/i.test(ty))return;
    t=t.split(/\.\s+PENALTY/i)[0];
    var td=/TOUCHDOWN/.test(t);
    /* Tossed on, after a catch or a run: the yards after it are the next man's (and the passer's), and so is the touchdown. */
    function tossed(first,passer){var last=first; t.replace(LATERAL,function(_,n,y){last=pl(n); last.lat+=+y; if(passer)passer.py+=+y; return ""}); if(td)last.td++}
    if((mm=t.match(FG_GOOD))){pl(mm[1]).fg=+mm[2];return}
    if((mm=t.match(INCOMPLETE))){pl(mm[1]).att++;return}
    if((mm=t.match(CATCH))||(mm=t.match(CATCH_NO_GAIN))){
      var g=mm[3]==="no gain"?0:+mm[3], a=pl(mm[1]), r=pl(mm[2]); a.att++;a.cmp++;a.py+=g;r.rec++;r.cy+=g; tossed(r,a);return}
    if(/sacked/i.test(t))return;
    if((mm=t.match(CARRY_BY))||(mm=t.match(CARRY_NO_GAIN))){var c=pl(mm[1]); c.car++; c.ry+=mm[2]==="no gain"?0:+mm[2]; tossed(c,null)}
  }

  return {SPOT:SPOT, STOP:STOP, nameKey:nameKey, nameKeys:nameKeys, namesIn:namesIn, boxNames:boxNames, shortNames:shortNames, noParens:noParens,
    tidy:tidy, intOf:intOf, keptFumble:keptFumble, retSuffix:retSuffix, yardsAfter:yardsAfter, firstCarry:firstCarry,
    scoreDetail:scoreDetail, driveStory:driveStory};
})();
