/* Delay Booth · Reading the ESPN feed: teams, colours, play kinds, drive results, field positions, kicks,
   blocks, fumbles, latestDrive(). The delay rule (what may show when) is in delay.js. */
"use strict";
/* ---------- reading the feed ---------- */
function hdrComp(j){return ((j.header||{}).competitions||[])[0]||{}}
/* The two teams: home and away (by ESPN's homeAway), and byId. */
function teamsOf(j){
  var out={home:null,away:null,byId:{}};
  (hdrComp(j).competitors||[]).forEach(function(c){
    var tm=c.team||{}, t={id:String(tm.id||c.id),ab:tm.abbreviation||"?",ha:c.homeAway,nm:tm.name||tm.nickname||tm.shortDisplayName||tm.abbreviation||"",loc:tm.location||"",dn:tm.displayName||""};
    out[c.homeAway]=t; out.byId[t.id]=t;
  });
  return out;
}
/* Team colours: from the feed, with a fallback table. Picks a shade that stands out
   on the current background, and separates two teams with similar colours. */
var COLORS={ARI:["97233F","FFB612"],ATL:["A71930","000000"],BAL:["241773","9E7C0C"],BUF:["00338D","C60C30"],CAR:["0085CA","101820"],CHI:["0B162A","C83803"],CIN:["FB4F14","000000"],CLE:["311D00","FF3C00"],DAL:["003594","869397"],DEN:["FB4F14","002244"],DET:["0076B6","B0B7BC"],GB:["203731","FFB612"],HOU:["03202F","A71930"],IND:["002C5F","A2AAAD"],JAX:["006778","D7A22A"],KC:["E31837","FFB81C"],LV:["000000","A5ACAF"],LAC:["0080C6","FFC20E"],LAR:["003594","FFA300"],MIA:["008E97","FC4C02"],MIN:["4F2683","FFC62F"],NE:["002244","C60C30"],NO:["D3BC8D","101820"],NYG:["0B2265","A71930"],NYJ:["125740","FFFFFF"],PHI:["004C54","A5ACAF"],PIT:["FFB612","101820"],SF:["AA0000","B3995D"],SEA:["002244","69BE28"],TB:["D50A0A","FF7900"],TEN:["0C2340","4B92DB"],WSH:["5A1414","FFB612"]};
function hexRgb(h){h=String(h||"").replace("#","");if(!/^[0-9a-f]{6}$/i.test(h))return null;return [0,2,4].map(function(i){return parseInt(h.substr(i,2),16)})}
function lum(c){var a=c.map(function(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*a[0]+0.7152*a[1]+0.0722*a[2]}
function contrast(a,b){var x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)}
/* Two colours look alike if they are close as the eye sees them (CIELAB distance under 30). */
function labOf(c){
  var f=function(v){v/=255;return v>0.04045?Math.pow((v+0.055)/1.055,2.4):v/12.92}, r=f(c[0]),g=f(c[1]),b=f(c[2]);
  var x=(r*.4124+g*.3576+b*.1805)/.95047, y=r*.2126+g*.7152+b*.0722, z=(r*.0193+g*.1192+b*.9505)/1.08883;
  var h=function(t){return t>0.008856?Math.cbrt(t):7.787*t+16/116};
  return [116*h(y)-16,500*(h(x)-h(y)),200*(h(y)-h(z))];
}
function near(c,d){var a=labOf(c),b=labOf(d);return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<30}
var READABLE_CONTRAST=1.8;   /* a team colour is used as is only with at least this contrast to the page's surface */
var DARK_INK_ABOVE=0.35;     /* on a colour lighter than this (luminance), text is dark */
function surfaceRgb(){var dark=window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches;return dark?[42,48,57]:[255,255,255]}
function inkOn(c){return lum(c)>DARK_INK_ABOVE?DriveCore.role("team-ink-dark"):DriveCore.role("team-ink-light")}   /* readable text on a team colour, from the page's colour roles */
/* A team's two colours (primary, alternate) from the feed's team object, with the table as fallback; null where unknown. */
function teamColorOpts(t){var fb=COLORS[t.abbreviation]||[];return [hexRgb(t.color)||hexRgb(fb[0]),hexRgb(t.alternateColor)||hexRgb(fb[1])]}
/* The colour picker: the first colour that reads on the surface and doesn't look like avoid, else the
   first that reads, else null. Used for the game view (teamColors) and the game list and ticker (games.js teamStyle). */
function pickTeamColor(opts,surf,avoid){
  var best=null;
  opts.forEach(function(c){if(best)return;if(contrast(c,surf)<READABLE_CONTRAST)return;if(avoid&&near(c,avoid))return;best=c});
  return best||opts.filter(function(c){return contrast(c,surf)>=READABLE_CONTRAST})[0]||null;
}
function teamColors(j,T,badge){
  var surf=surfaceRgb();
  var raw={}, edge={};   /* edge[id]: the badge keeps a hard-to-read own colour, so it gets a light edge */
  (hdrComp(j).competitors||[]).forEach(function(c){raw[String((c.team||{}).id)]=teamColorOpts(c.team||{})});
  function pick(id,avoid){
    var opts=(raw[id]||[]).filter(Boolean), c=pickTeamColor(opts,surf,avoid);
    /* Score badges: if the readable colour would look like the other team's, keep the team's own
       colour instead (dark mode gives it a light edge), as long as that one is clearly different. */
    if(badge&&c&&avoid&&near(c,avoid)&&opts[0]&&!near(opts[0],avoid)){edge[id]=contrast(opts[0],surf)<READABLE_CONTRAST;return opts[0]}
    return c;
  }
  var out={}, h=T.home&&T.home.id, a=T.away&&T.away.id;
  if(h)out[h]=pick(h); if(a)out[a]=pick(a,out[h]);
  Object.keys(out).forEach(function(k){var c=out[k];if(!c){delete out[k];return}out[k]={bg:"rgb("+c.join(",")+")",ink:inkOn(c),edge:!!edge[k]}});
  return out;
}
function qLabel(n){return n>5?(n-4)+"nd overtime":n===5?"Overtime":["","1st","2nd","3rd","4th"][n]+" quarter"}
function drivesOf(j){
  var d=j.drives||{}, list=(d.previous||[]).slice(), seen={};
  if(d.current)list.push(d.current);
  return list.filter(function(x){var k=x.id;if(k==null)return true;if(seen[k])return false;seen[k]=1;return true});
}
function allPlays(j){
  var out=[],seen={};
  drivesOf(j).forEach(function(d){(d.plays||[]).forEach(function(p){if(p.id&&!seen[p.id]&&!isOfficialTO(p)){seen[p.id]=1;out.push(p)}})});
  out.sort(function(a,b){return (+a.sequenceNumber||0)-(+b.sequenceNumber||0)});
  return out;
}
function teamIdOf(s){if(!s||s.team==null)return null;return String(typeof s.team==="object"?s.team.id:s.team)}
/* A game ESPN marks finished that never really finished (postponed, cancelled, suspended): never "Final". */
function calledOff(detail){return /postponed|canceled|cancelled|suspended/i.test(detail||"")}
function clockText(p){
  var per=((p||{}).period||{}).number||0, clk=((p||{}).clock||{}).displayValue||"";
  return {q:per>4?"OT":per?"Q"+per:"",clk:clk};
}
function fmtDelay(s){return s>=60?Math.floor(s/60)+":"+String(s%60).padStart(2,"0"):s+"s"}
function cleanText(t){
  return String(t||"")
    .replace(/^\s*\((?:No Huddle,?\s*)?(?:Shotgun|No Huddle)\)\s*/i,"")
    .replace(/\s*\((?:[A-Z][a-zA-Z]{0,2}\.\s?[A-Za-z'\-]+(?:\s*[;,]\s*)?)+\)(\.?)\s*$/,"$1")
    .trim();
}
/* Drive list text: drop feed bookkeeping (eligible-receiver reports, injury updates). */
function dropNoise(t){
  return String(t||"")
    .replace(/\s*\*\*\s*Injury Update:[^*]*?(?=\s*\*\*|$)/gi,"")
    .replace(/(?:^|\s)(?:(?:[A-Z][\w'-]*\.\s?)+[A-Z][\w'-]*(?:\s(?:Jr|Sr|II|III|IV)\.?)?(?:\s*(?:,|and)\s*)?)+\s+(?:reported|reports|report) in as (?:an )?eligible(?: receiver)?\.\s*/g," ")
    .replace(/\s*\*\*\s*$/,"").trim();
}
/* ---------- play kinds ----------
   "What kind of play is this", in one place, for the functions in this file. ty is ESPN's play type in
   lower case ("pass reception", "end period"), t the play's text. Text tests in capitals (BLOCKED,
   TOUCHDOWN, INTERCEPTED, FUMBLES) are on purpose: ESPN writes those words in capitals in the play's
   own sentence. Where a function asks a slightly different question, it says so next to its test. */
function playType(p){return ((p.type||{}).text||"").toLowerCase()}
var TY_BREAK="end of|end period|end quarter|end game";     /* quarter, half and game breaks */
var TY_TRY="extra point|two-point|2pt|conversion";         /* the try after a touchdown */
var PLAY_KIND={
  /* Listed, but not plays: timeouts, breaks, the two-minute warning, the coin toss. */
  nonPlayTy:new RegExp("timeout|"+TY_BREAK+"|two-minute|coin toss"),
  nonPlayTx:/^\s*(official\s+)?timeout\b|^\s*end (of )?(quarter|half|game)|^\s*two-minute warning/i,
  /* TV breaks: not even listed (type and text are read together). */
  officialTO:/official timeout|tv timeout/i,
  /* No team has the ball after a score, the try or a break (halftime too). */
  noBallTy:new RegExp("touchdown|field goal good|safety|"+TY_TRY+"|"+TY_BREAK+"|halftime"),
  /* Types where a 4th down can't be a turnover on downs by itself: kicks, timeouts, breaks,
     and a foul before the snap (type exactly "penalty"). */
  notDownsTy:/kick|punt|field goal|timeout|end of|two-minute|^penalty$/,
  puntTx:/\bpunts\b/,                 /* lower case: "X punts 45 yards" */
  kickoffTx:/\bkicks\b.*\bfrom\b/,    /* "X kicks 65 yards from SEA 35" */
  blockedPuntTx:/punts? is BLOCKED/i,
  pickTx:/\bintercepted\b/i
};
function isPuntOf(ty,t){return /punt/.test(ty)||PLAY_KIND.puntTx.test(t)}
function isBlockedPuntOf(ty,t){return /blocked punt/.test(ty)||PLAY_KIND.blockedPuntTx.test(t)}
function isPickOf(ty,t){return /interception/.test(ty)||PLAY_KIND.pickTx.test(t)}
function isTouchdownOf(p,ty,t){return /touchdown/.test(ty)||(p.scoringPlay&&/touchdown/i.test(t))}
/* Timeouts, quarter breaks and warnings: listed, but not plays. */
function isNonPlay(p){return PLAY_KIND.nonPlayTy.test(playType(p))||PLAY_KIND.nonPlayTx.test(p.text||"")}
function isOfficialTO(p){return PLAY_KIND.officialTO.test(((p.type||{}).text||"")+" "+(p.text||""))}
/* Punts and kickoffs. */
function isKick(p){var ty=playType(p), t=p.text||"";return isPuntOf(ty,t)||/kickoff/.test(ty)||PLAY_KIND.kickoffTx.test(t)}
/* Team with the ball after a play, for the ticker's yellow dot. None after a score (through the try and
   until the kickoff is caught) or at the end of a quarter, half or game, so it never points at the wrong team. */
function ballAfter(p){
  if(!p)return null;
  if(p.scoringPlay||PLAY_KIND.noBallTy.test(playType(p)))return null;
  return teamIdOf(p.end)||teamIdOf(p.start);
}
/* An offence's own touchdown (a pass or a run, not a return, turnover or kick). */
function isOffenceTD(p,ty,t){
  if(/passing touchdown|rushing touchdown/.test(ty))return true;
  return p.scoringPlay&&/TOUCHDOWN/.test(t)&&!/intercept|fumble|kick|punt|return|safety|blocked/.test(ty)&&!/INTERCEPTED|FUMBLES/.test(t);
}
/* An ordinary run or pass: no foul, turnover, kick, score type, timeout or break in the type, and no
   foul, fumble, interception or lateral in the text (any case here). */
function isPlainPlay(ty,t){
  return !/penalty|intercept|fumble|kick|punt|safety|field goal|extra point|two.?point|timeout|end of|end period/.test(ty)
    &&!/\bPENALTY\b|\bFUMBLES\b|\bINTERCEPTED\b|\bLaterals?\b/i.test(t);
}
/* What ends a drive: score, punt, turnover, missed FG, safety. */
function endOf(p,offAb){
  var ty=playType(p), t=ftext(p.text);
  if(isTouchdownOf(p,ty,t)){
    if(/interception/.test(ty)||(/intercepted/i.test(t)&&!/passing|rushing/.test(ty)))return "Pick-six";
    if(isBlockedPuntOf(ty,t))return "Blocked punt";
    if(/fumble/.test(ty)&&!/passing|rushing/.test(ty))return "Fumble return TD";
    if(/punt return/.test(ty))return "Punt";
    return "Touchdown";
  }
  if(/field goal good/.test(ty)||(p.scoringPlay&&/field goal is good/i.test(t)))return "Field goal";
  if(/blocked field goal/.test(ty)||/field goal is blocked/i.test(t))return "Blocked FG";
  if(/field goal missed|missed field goal/.test(ty)||/field goal is no good/i.test(t))return "Missed FG";
  if(isBlockedPuntOf(ty,t))return "Blocked punt";
  if(isPuntOf(ty,t))return "Punt";
  if(isPickOf(ty,t))return "Interception";
  if(/fumble recovery \(opponent\)|fumble return|muffed punt recovery \(opponent\)/.test(ty))return "Fumble";
  if(/safety/.test(ty))return "Safety";
  var a=teamIdOf(p.start), b=teamIdOf(p.end), st=p.start||{};
  if(st.down===4&&a&&b&&a!==b)return "Downs";
  if(failedFourth(p,ty,t,offAb))return "Downs";
  return null;
}
/* Live, ESPN often still has the offence on the end spot of a failed 4th down for a while: decide from
   the play itself (4th down, short of the line to gain, no score, no accepted penalty, not a kick). */
function failedFourth(p,ty,t,offAb){
  var st=p.start||{};
  if(st.down!==4||p.scoringPlay||/kneels|spiked/i.test(t))return false;
  if(!penaltyKeepsResult(t,offAb)||PLAY_KIND.notDownsTy.test(ty))return false;
  var dist=+st.distance||0;
  var gain=/\bincomplete\b/i.test(t)?0:(typeof p.statYardage==="number"?p.statYardage:textGain(t));
  return dist>0&&gain!=null&&gain<dist;
}
/* A penalty on a 4th-down play still leaves a turnover on downs when every accepted foul is either by
   the offence (the defence just declines it) or a dead-ball foul after the play (taunting, unsportsmanlike). */
function penaltyKeepsResult(t,offAb){
  if(!/PENALTY/.test(t))return true;
  if(/\bno play\b/i.test(t))return false;
  var fouls=String(t).split(/PENALTY on /).slice(1);
  return fouls.every(function(f){
    if(/declined|offsetting/i.test(f.split(/\.\s/)[0]))return true;
    var team=aliasCodes((f.match(/^([A-Z]{2,3})-/)||[])[1]||"");
    if(offAb&&team&&team===aliasCodes(offAb))return true;
    return /^[^,]*,\s*(Taunting|Unsportsmanlike Conduct)\b/i.test(f);
  });
}
/* Yards gained, read from the play text when the feed has no number yet ("for 2 yards", "for no gain", "for -3 yards"). */
function textGain(t){
  if(/\bfor no gain\b/i.test(t))return 0;
  var m=String(t).match(/\bfor (-?\d+) yards?\b/i); if(m)return +m[1];
  if(/\bsacked\b/i.test(t)){var s=String(t).match(/\bfor (?:a )?loss of (\d+) yards?\b/i);if(s)return -s[1]}
  return null;
}
/* One table for drive results, whether the label comes from ESPN or from the page itself. */
function resultLabel(x){
  if(!x)return x; var k=String(x).toLowerCase().replace(/\s+/g," ").trim();
  var M={"touchdown":"Touchdown","field goal":"Field goal","fg":"Field goal","missed fg":"Missed FG","fg missed":"Missed FG","missed field goal":"Missed FG",
    "blocked fg":"Blocked FG","blocked fg, downs":"Blocked FG","blocked field goal":"Blocked FG","punt":"Punt","punt touchdown":"Punt","punt return touchdown":"Punt",
    "blocked punt":"Blocked punt","blocked punt, downs":"Blocked punt","blocked punt touchdown":"Blocked punt","interception":"Interception",
    "interception touchdown":"Pick-six","interception td":"Pick-six","pick-six":"Pick-six","fumble":"Fumble","fumble touchdown":"Fumble return TD",
    "fumble return touchdown":"Fumble return TD","fumble td":"Fumble return TD","fumble return td":"Fumble return TD","downs":"Downs","safety":"Safety",
    "end of half":"End of half","end of game":"End of game","end of regulation":"End of game"};
  return M[k]||String(x).charAt(0).toUpperCase()+String(x).slice(1).toLowerCase();
}
/* A drive's state as far as your stream has got. ESPN's own result is used only
   once every play of the drive is showing, so it can't spoil anything. */
function driveState(d,vis,all,cur){
  var isCur=cur&&d.id===cur.id&&S.state!=="post";
  var espnDone=vis.length===all.length&&!isCur, endLabel=null;
  /* The deciding play is the last one that ends a drive; plays wiped out by a penalty don't count. */
  vis.forEach(function(p){if(isNonPlay(p)||isNullified(ftext(p.text)))return;var e=endOf(p,(d.team||{}).abbreviation);if(e)endLabel=e});
  var ended=espnDone||!!endLabel;
  var espnRes=[d.displayResult,d.result].filter(function(r){return r&&!/^\s*(unknown|none|n\/a|-+)\s*$/i.test(r)})[0];
  /* ESPN says the drive is over but neither it nor the plays say how: reported (monitor.js), as the
     feed may have changed. */
  if(espnDone&&!espnRes&&!endLabel&&typeof Monitor!=="undefined")Monitor.problem("drive-result-unknown",{plays:all.length});
  var label=resultLabel(espnDone?(espnRes||endLabel||"Unknown"):endLabel);
  var scored=espnDone&&d.isScore!=null?!!d.isScore:/^(Touchdown|Field goal)$/.test(label||"");
  return {ended:ended,label:label,scored:scored};
}
/* ESPN's play text sometimes uses the league's older codes. */
var ALIAS={ARZ:"ARI",LA:"LAR",WAS:"WSH",JAC:"JAX",BLT:"BAL",CLV:"CLE",HST:"HOU",OAK:"LV",SD:"LAC",STL:"LAR"};
/* Team codes as the rest of the page writes them (BAL, not BLT). */
function aliasCodes(x){return String(x||"").replace(/\b(ARZ|LA|WAS|JAC|BLT|CLV|HST|OAK|SD|STL)\b(?![.'a-z])/g,function(m){return ALIAS[m]})}
function ab2(a){return ALIAS[a]||a}
/* The one yardage format (drivecore.js): "18 yds", "1 yd", "−5 yd return". */
function ydStr(n,noun){return window.DriveCore&&window.DriveCore.ydStr?window.DriveCore.ydStr(n,noun):Math.round(n)+(noun?" yd "+noun:" yds")}
/* Reviews and challenges: ESPN tells the play twice; only the final ruling counts. */
var REV_RE=/\s*(?:The Replay Official reviewed|((?:[A-Z][a-z]+\s){0,2}(?:[A-Z][a-z]+|49ers)) challenged)[^.]*?(?:,\s*)?and the play was (REVERSED|Upheld|confirmed)\.(?:\s*The ruling on the field (?:stands|was confirmed)\.)?(?:\s*\(Timeout #\d+\.\))?\s*/;
function ftext(t){
  t=String(t||""); var m=REV_RE.exec(t), out=t;
  if(m)out=/REVERSED/.test(m[2])?(t.slice(m.index+m[0].length).trim()||t.slice(0,m.index)):(t.slice(0,m.index)+" "+t.slice(m.index+m[0].length)).trim();
  return shortFmt(out);
}
function reviewNote(t,T){
  var m=REV_RE.exec(t||""); if(!m)return "";
  var r=/REVERSED/.test(m[2])?"reversed":"upheld", ab="";
  if(m[1]&&T){var nm=m[1].trim();[T.home,T.away].forEach(function(x){if(x&&(x.dn===nm||x.loc===nm||(x.nm&&nm.slice(-x.nm.length)===x.nm)||x.ab===nm))ab=x.ab})}
  return m[1]?"challenge"+(ab?" by "+ab:"")+": "+r:"after review: "+r;
}
/* ESPN's short format ("X 9 Yd pass from Y (Z Kick)") turned into the normal play text. */
function shortFmt(t){
  var m, s=String(t||"").trim();
  function tr(x){return !x?"":/Kick\)?$/i.test(x)&&!/fail|block/i.test(x)?" PAT good.":/PAT (?:failed|blocked)|Kick failed/i.test(x)?" PAT missed.":/Conversion Failed|Two-Point.*Failed/i.test(x)?" 2-pt failed.":/Two-Point Conversion/i.test(x)?" 2-pt good.":""}
  if((m=/^(.+?) (\d+) Yd pass from (.+?)(?: \((.+)\))?\.?$/.exec(s)))return m[3]+" pass to "+m[1]+" for "+m[2]+" yards, TOUCHDOWN."+tr(m[4]);
  if((m=/^(.+?) (\d+) Yd Run(?: \((.+)\))?\.?$/.exec(s)))return m[1]+" run for "+m[2]+" yards, TOUCHDOWN."+tr(m[3]);
  if((m=/^(.+?) (\d+) Yd Interception Return(?: \((.+)\))?\.?$/.exec(s)))return "Interception return by "+m[1]+" for "+m[2]+" yards, TOUCHDOWN."+tr(m[3]);
  if((m=/^(.+?) (\d+) Yd Fumble Recovery(?: \((.+)\))?\.?$/.exec(s))&&m[3])return "Fumble recovery by "+m[1]+" for "+m[2]+" yards, TOUCHDOWN."+tr(m[3]);
  if((m=/^(.+?) Pass Complete for (\d+) Yds to (.+?)(?: \3 Fumble (.+?) \d+ Yd Fumble Recovery)?\.?$/.exec(s)))return m[1]+" pass to "+m[3]+" for "+m[2]+" yards."+(m[4]?" "+m[3]+" FUMBLE, "+m[4]+" recovers.":"");
  if((m=/^(.+?) Incomplete Pass, Intended For (.+?)\.?$/.exec(s)))return m[1]+" pass incomplete to "+m[2]+".";
  if((m=/^(.+?) (\d+) Yd Pnlty (.+?) (\d+) Yd Rush\.?$/.exec(s)))return m[3]+" run for "+m[4]+" yards. Flag on "+m[1]+", "+m[2]+" yards.";
  return t;
}
/* A play wiped out by an accepted foul ("No Play", "NULLIFIED"); offsetting fouls are their own case. */
function isOffsetting(t){return /offsetting/i.test(t||"")&&(/\bNo Play\b/i.test(t||"")||(String(t).match(/offsetting/gi)||[]).length>=2)&&!/PENALTY on [^,]+,[^,]+,\s*(?:\d+ yards?|placed at)/.test(String(t).replace(/Penalty on [^.]*offsetting[^.]*\./gi,""))}
function isNullified(t){t=t||"";return (/\bNo Play\b/i.test(t)||/NULLIFIED/.test(t))&&/PENALTY on/i.test(t)||isOffsetting(t)}

/* ---------- field positions ---------- */
function toPos(sit,off,A){
  if(!sit)return null;
  var txt=sit.possessionText||((sit.downDistanceText||"").split(" at ")[1]);
  var x=A?parseSpot(txt,A):null;
  if(x!=null)return x;
  if(sit.yardsToEndzone==null)return null;
  var y=+sit.yardsToEndzone, t=teamIdOf(sit);
  return (!t||t===off)?100-y:y;
}
function sideOf(a,A){
  if(a===A.off)return "o"; if(a===A.def)return "d";
  if(ALIAS[a]){if(ALIAS[a]===A.off)return "o";if(ALIAS[a]===A.def)return "d"}
  var o=A.off.indexOf(a)===0||a.indexOf(A.off)===0, d=A.def.indexOf(a)===0||a.indexOf(A.def)===0;
  return o&&!d?"o":d&&!o?"d":null;
}
function parseSpot(s,A){
  if(!s)return null;
  if(/^\s*(the\s+)?50\b/i.test(s))return 50;
  var m=String(s).match(/\b([A-Z]{2,4})\s+(End Zone|-?\d{1,2})\b/);
  if(!m)return null;
  var side=sideOf(m[1],A); if(!side)return null;
  if(m[2]==="End Zone")return side==="o"?-4:104;
  var n=+m[2]; return side==="o"?n:100-n;
}
var SPOT_="(?:[A-Z]{2,4} -?\\d{1,2}|50)";
/* Plain text for parsing: final ruling only, no tackler names in brackets or parentheses. */
function bare(t){return ftext(t).replace(/\s*\[[^\]]*\]/g,"").replace(/\s*\((?!Aborted)[^)]*\)/g,"")}
/* A ball carrier's legs: "X to SPOT for N yards", then each "Lateral to Y … SPOT for M yards". */
function legsOf(t,A){
  var re=new RegExp("(?:^|\\.\\s+)(Lateral to )?(\\S+)(?: (?:\\S+ ){0,3}?)?(?:(?:to|pushed ob at|ran ob at|out of bounds at) ("+SPOT_+") )?for (-?\\d+) yards?(, TOUCHDOWN)?","g"), m, out=[];
  while((m=re.exec(t))){out.push({lat:!!m[1],who:m[2],at:m[3]?parseSpot(m[3],A):null,yds:+m[4],td:!!m[5]});if(m[5])break}
  return out;
}
/* Kicks: the kick, then (if there is one) the return in the returning team's colour. The kick row
   names how it ended (k.end) when nothing follows. A muff or a fumble the kicking team recovers gets
   a red ring and a lane in the kicking team's colour; a kickoff placed by rule is a flag walk. */
function kickRows(p,off,A,s,e){
  if(!isKick(p))return null;
  var t=bare(p.text), type=((p.type||{}).text||"").toLowerCase();
  if(isNullified(t))return null;   /* wiped out by a foul: drawn as the penalty (latestDrive) */
  var isPunt=isPuntOf(type,t);
  if(isPunt&&s!=null&&/\bBLOCKED\b/.test(t))return blockRows(p,A,s,e,"kick");
  var fallback=(s!=null||e!=null)?[{s:s!=null?s:e,e:e!=null?e:s,kind:"kick",text:t}]:null;
  var los=isPunt?s:null, land=null, m;
  if(!isPunt&&(m=t.match(/\bfrom\s+([A-Z]{2,4}\s+-?\d{1,2}|50)/)))los=parseSpot(m[1],A);
  if(los==null)return fallback;
  var st=teamIdOf(p.start), kickerOff=st?st===off:(isPunt||los<50), kd=kickerOff?1:-1;
  if((m=t.match(/\b(?:punts|kicks)(?: onside)?\s+(-?\d+)\s+yards?\s+(?:from\s+\S+\s+\S+\s+)?(?:to landing zone )?to\s+(?:the\s+)?([A-Z]{2,4}\s+(?:End Zone|-?\d{1,2})|50)/)))land=parseSpot(m[2],A);
  if(land==null&&(m=t.match(/\b(?:punts|kicks)(?: onside)?\s+(-?\d+)\s+yards?/)))land=los+kd*(+m[1]);
  if(land==null)return fallback;
  var k={s:los,e:land,kind:"kick",text:t,byOff:kickerOff}, rows=[k];
  var cut=t.search(/\.\s+(?=\S)/), head=cut>=0?t.slice(0,cut):t, rest=cut>=0?t.slice(cut+1).trim():"";
  function side(ab){var x=sideOf(ab,A);return x?x==="o":null}
  var kSide=kickerOff;   /* true: the kicking team is the drive's offence */
  /* Placed by rule (kickoff short of the landing zone or out of bounds): a flag walk to the spot. */
  if((m=new RegExp("PENALTY on ([A-Z]{2,4})(?:-\\S+)?, Kickoff (Short of Landing Zone|Out of Bounds), placed at ("+SPOT_+")").exec(t))){
    var pl=parseSpot(m[3],A); k.end=/short/i.test(m[2])?"Short of landing zone":"Out of bounds";
    if(pl!=null)rows.push({s:land,e:pl,kind:"play",forceKind:"pen",place:{team:ab2(m[1]),at:m[3]},text:t,byOff:!kickerOff});
    return rows;
  }
  if(/onside/.test(head)){
    var rec=/RECOVERED by ([A-Z]{2,4})/i.exec(rest), rs=rec?side(rec[1]):!kSide;
    k.onside={team:rec?ab2(rec[1]):null,byKicker:rs===kSide};
    if(k.onside.byKicker){k.ring=true;k.poss="ONSIDE RECOVERED"}
    return rows;
  }
  if(/touchback/i.test(head)){k.end="Touchback";return rows}
  if(/fair catch/i.test(head)){k.end="Fair catch";return rows}
  if(/downed/i.test(head)){k.end="Downed";return rows}
  if(/out of bounds/i.test(head)){k.end="Out of bounds";return rows}
  /* Muff: who got the ball, and any run after it. */
  if((m=new RegExp("^(\\S+) MUFFS catch,?\\s*(?:touched at "+SPOT_+",\\s*)?(?:RECOVERED by ([A-Z]{2,4})-\\S+? at ("+SPOT_+")|and recovers at ("+SPOT_+")|ball out of bounds at ("+SPOT_+"))\\.?\\s*(.*)$","i").exec(rest))){
    var mSide=m[2]?side(m[2]):!kSide, at=parseSpot(m[3]||m[4]||m[5],A);
    k.muff=true; k.end="Muffed";
    if(mSide===kSide){k.ring=true;k.poss=isPunt?"MUFFED PUNT":"MUFFED KICK"}
    var lg=legsOf(m[6],A).filter(function(x){return x.at!=null||x.td});
    if(at!=null&&lg.length){var last=lg[lg.length-1], to=last.td?(mSide?100:0):last.at;
      if(Math.abs(to-at)>=1||last.td){rows.push({s:at,e:to,kind:"ret",text:t,byOff:mSide,retYds:lg.reduce(function(a,x){return a+x.yds},0),poss:k.poss});delete k.poss}}
    return rows;
  }
  /* A return: the legs (laterals included), then a fumble on the return if any. */
  var fm=rest.search(/\bFUMBLES\b/), retTxt=fm>=0?rest.slice(0,fm):rest, legs=legsOf(retTxt,A);
  if(!legs.length){
    if(/for no gain/.test(retTxt))k.end="No return";
    else if(e!=null&&Math.abs(e-land)>0.8&&!/PENALTY/.test(rest))rows.push({s:land,e:e,kind:"ret",text:t,byOff:!kickerOff});
    else k.end="No return";
    return rows;
  }
  var lastL=legs[legs.length-1], retEnd=lastL.td?(kickerOff?0:100):lastL.at!=null?lastL.at:land-kd*legs.reduce(function(a,x){return a+x.yds},0);
  var ret={s:land,e:retEnd,kind:"ret",text:t,byOff:!kickerOff,retYds:legs.reduce(function(a,x){return a+x.yds},0)};
  var lats=[]; legs.forEach(function(x,i){if(x.lat&&i>0&&legs[i-1].at!=null)lats.push(legs[i-1].at)}); if(lats.length)ret.lats=lats;
  rows.push(ret);
  if(fm>=0){
    var fr=new RegExp("^FUMBLES,?\\s*(?:touched at "+SPOT_+",\\s*)?RECOVERED by ([A-Z]{2,4})-\\S+? at ("+SPOT_+")\\.?\\s*(.*)$","i").exec(rest.slice(fm));
    if(fr&&side(fr[1])===kSide){
      ret.ring=true; ret.poss="FUMBLE";
      var at2=parseSpot(fr[2],A), lg2=legsOf(fr[3],A).filter(function(x){return x.at!=null||x.td});
      if(at2!=null&&lg2.length){var l2=lg2[lg2.length-1], to2=l2.td?(kickerOff?100:0):l2.at;
        if(Math.abs(to2-at2)>=1||l2.td){delete ret.poss;rows.push({s:at2,e:to2,kind:"ret",text:t,byOff:kickerOff,retYds:lg2.reduce(function(a,x){return a+x.yds},0),poss:"FUMBLE"})}}
    }
  }
  return rows;
}
/* A blocked field goal or punt: the kick stops just past the line of scrimmage (kind "play" for a
   field goal, "kick" for a punt). If the text tells of a return, a second row runs from the recovery
   spot to where the play ended, for whichever team recovered it (byOff false = the defence, as for
   kick returns). Parsing is defensive: any part may be missing. */
function blockRows(p,A,s,e,kind){
  var t=bare(p.text), SPOT="([A-Z]{2,4} -?\\d{1,2}|50)", m;
  var rows=[{s:s,e:s+1,kind:kind,blocked:true,byOff:true,text:t}];
  var rec=new RegExp("\\brecovered by ([A-Z]{2,4})(?:-[^\\s,]+)?(?: at "+SPOT+")?","i").exec(t);
  var ret=new RegExp("\\.\\s+\\S+ (?:(?:to|pushed ob at|ran ob at) "+SPOT+" )?for (-?\\d+) yards?").exec(t)||new RegExp("\\.\\s+\\S+ (?:to "+SPOT+" )?for no gain").exec(t);
  var td=/\bTOUCHDOWN\b/.test(t), side=rec?sideOf(rec[1],A):null, byOff=side==="o";   /* unknown: the defence, which usually gets a block */
  rows[0].poss=kind==="kick"?"BLOCKED PUNT":"BLOCKED FG";
  if(!ret&&!td)return rows;
  var from=rec&&rec[2]?parseSpot(rec[2],A):null; if(from==null)from=s;
  var to=td?(byOff?100:0):e!=null?e:ret&&ret[1]?parseSpot(ret[1],A):null; if(to==null)to=from;
  /* The return's legs as the text tells them (a fumble on the return may hand it to a teammate). */
  var lg=legsOf(t.slice(rec?rec.index:0),A).filter(function(x){return x.at!=null||x.td});
  if(lg.length&&!td)to=lg[lg.length-1].at;
  if(Math.abs(to-from)>=1||td){
    var r2={s:from,e:to,kind:"ret",byOff:byOff,text:t,poss:rows[0].poss};
    delete rows[0].poss;
    if(lg.length)r2.retYds=lg.reduce(function(a,x){return a+x.yds},0);
    else if(ret&&ret[2]!=null)r2.retYds=Math.abs(+ret[2]);
    rows.push(r2);
  }
  return rows;
}
/* A lost fumble: the offence's arrow stops where the ball came out (red ring); the recovering team's
   return is a second row in its colour. Fumbles the offence keeps, and texts that can't be read,
   return null (drawn as one row, as before). */
var FUMBLE_RE=new RegExp("FUMBLES(?: \\(Aborted\\))?(?: at ("+SPOT_+"))?,?\\.?\\s*(?:touched at "+SPOT_+",\\s*)?"+
  "RECOVERED by ([A-Z]{2,4})-\\S+? at ("+SPOT_+")\\.?\\s*(.*)$","i");
var RUN_END_RE=new RegExp("(?:to|at|pushed ob at|ran ob at|out of bounds at) ("+SPOT_+")(?: for (?:-?\\d+ yards?|no gain))?[.,]?\\s*$");
function legYards(legs){return legs.reduce(function(a,x){return a+x.yds},0)}
/* Where the ball came out when the fumble itself names no spot: the end spot of the run before it,
   else the start plus the yards gained. */
function fumbleSpot(before,s,A){
  var b=before.trim(), m=RUN_END_RE.exec(b);
  if(m)return parseSpot(m[1],A);
  if(s==null)return null;
  if((m=/for (-?\d+) yards?[.,]?\s*$/.exec(b)))return s+(+m[1]);
  if(/for no gain[.,]?\s*$/.test(b))return s;
  return null;
}
function fumbleRows(p,A,s,e){
  var t=bare(p.text); if(isNullified(t)||/INTERCEPTED/.test(t))return null;
  var m=FUMBLE_RE.exec(t);
  if(!m||sideOf(m[2],A)!=="d")return null;   /* only fumbles the defence recovers */
  var F=m[1]?parseSpot(m[1],A):null, R=parseSpot(m[3],A), after=m[4];   /* F: fumbled at, R: recovered at */
  if(F==null)F=fumbleSpot(t.slice(0,m.index),s,A);
  if(F==null||R==null||s==null)return null;
  var td=/\bTOUCHDOWN\b/.test(after), lg=legsOf(after,A), E=R, yds=null;   /* E: where the return ended */
  if(td)E=(lg.length||R>0)?0:R;
  else if(lg.length){var l=lg[lg.length-1];yds=legYards(lg);E=l.at!=null?l.at:R-yds}
  if(td&&lg.length)yds=legYards(lg);
  var r1={s:s,e:F,kind:"play",fumble:true,ring:true,text:t,poss:"FUMBLE"}, rows=[r1];
  if(Math.abs(E-R)>=1){delete r1.poss;rows.push({s:R,e:E,kind:"ret",byOff:false,text:t,retYds:yds,poss:"FUMBLE",fumRet:true})}
  else if(td)r1.defTDHere=true;
  return rows;
}
/* The chip on a scoring play, from its text and type together. */
function scoreLabel(p){
  var t=ftext(p.text)+" "+((p.type||{}).text||"");
  if(/touchdown/i.test(t))return "TD";
  if(/field goal/i.test(t))return "FG";
  if(/safety/i.test(t))return "SAFETY";
  if(/extra point|two-point|conversion/i.test(t))return "PAT";
  return "PTS";
}
/* A foul added on after a play that counts (e.g. roughing the passer after a completion): the play
   runs to the enforcement spot, and the walk-off from there is its own flag row, so the yards aren't
   all the play's. Returns {at: the enforcement spot, playText: the play's own sentence}, or null when
   the text doesn't fit: no gain in the play's sentence, the spot on the wrong side of the line, past
   where the play went, or the play or the walk-off with no length. */
var ADD_ON_RE=new RegExp("^(.*?)\\.?\\s*PENALTY on [A-Z]{2,4}(?:-[^,]+)?,\\s*[^,]+,\\s*\\d+ yards?, enforced at ("+SPOT_+")");
function addOnPenalty(ptx,s,e,A){
  var m=ADD_ON_RE.exec(ptx); if(!m)return null;
  var at=parseSpot(m[2],A); if(at==null)return null;
  if(Math.abs(at-s)<0.5||Math.abs(e-at)<0.5)return null;
  var g=/\bfor (-?\d+) yards?/.exec(m[1]); if(!g)return null;
  var gain=+g[1];
  if((at-s)*gain<=0)return null;                  /* the spot is behind the play's direction */
  if(Math.abs(at-s)>Math.abs(gain)+1)return null;   /* the spot is past where the play went */
  return {at:at,playText:m[1].replace(/[\s.]*$/,".")};
}

/* The latest drive you're allowed to see, with chart rows and a one-line summary. */
function latestDrive(j,T,V){
  var drives=drivesOf(j), cur=(j.drives||{}).current, last=null, chosen=null, pick=S.chartDrive||null;
  drives.forEach(function(d){
    var all=(d.plays||[]).filter(function(p){return !isOfficialTO(p)}), vis=all.filter(function(p){return V.ids[p.id]});
    if(!vis.length)return;
    var st=driveState(d,vis,all,cur), e={d:d,vis:vis,done:st.ended,label:st.label};
    last=e; if(pick&&d.id===pick)chosen=e;
  });
  var out=chosen||last;
  if(!out)return null;
  var d=out.d, off=String((d.team||{}).id||"");
  var offAb=(d.team&&d.team.abbreviation)||(T.byId[off]||{}).ab||"";
  var defT=(T.home&&T.home.id===off)?T.away:T.home, defAb=defT?defT.ab:"";
  var A={off:offAb,def:defAb}, rows=[];
  out.vis.forEach(function(p){
    if(isNonPlay(p))return;
    var s=toPos(p.start,off,A), e=toPos(p.end,off,A), ft=ftext(p.text);
    function push(list){list.forEach(function(r,i){r.p=p;r.score=p.scoringPlay&&i===list.length-1?scoreLabel(p):"";rows.push(r)})}
    var kr=kickRows(p,off,A,s,e);
    if(kr){push(kr);return}
    /* Defensive 2-pt return: no spot, so no lane; just its chip and box line. */
    if(/defensive 2pt|defensive pat/i.test(((p.type||{}).text||"")+" "+ft)&&!/TOUCHDOWN/.test(ft)){var d2=s!=null?s:e!=null?e:100;rows.push({s:d2,e:d2,kind:"play",none:true,def2:true,score:"",text:ft,p:p});return}
    if(s==null&&e==null)return;
    if(s==null)s=e; if(e==null)e=s;
    if(/field goal is BLOCKED/i.test(ft)&&!isNullified(ft)){push(blockRows(p,A,s,toPos(p.end,off,A),"play"));return}
    var fr=fumbleRows(p,A,s,e); if(fr){push(fr);return}
    /* ESPN's end spot is sometimes wrong (an 18-yard touchdown pass once ended "at the offense's
       own goal line"). For ordinary offensive plays trust the play itself: an offensive touchdown
       ends at the goal line, and otherwise the end is start + yards gained when the two disagree. */
    var pty=playType(p), ptx=ft, nul=isNullified(ptx);
    /* A kick wiped out by a foul: drawn as the penalty (the kick is its ghost). */
    if(isKick(p)&&nul){rows.push({s:s,e:e,kind:"play",score:"",text:ptx,p:p,kickNull:true});return}
    var offTD=!nul&&isOffenceTD(p,pty,ptx);
    if(offTD)e=100;
    else if(isPlainPlay(pty,ptx)&&typeof p.statYardage==="number"&&Math.abs(e-(s+p.statYardage))>5)e=s+p.statYardage;
    /* A foul added on after a play that counts: the play up to the enforcement spot, then the walk-off. */
    if(!nul&&!offTD&&!isOffsetting(ptx)&&!/\bINTERCEPTED\b|\bFUMBLES\b|\bLaterals?\b/.test(ptx)){
      var ao=addOnPenalty(ptx,s,e,A);
      if(ao){
        rows.push({s:s,e:ao.at,kind:"play",score:"",text:ao.playText,p:p});
        rows.push({s:ao.at,e:e,kind:"play",forceKind:"pen",addOn:true,score:p.scoringPlay?scoreLabel(p):"",text:ptx,p:p});
        return;
      }
    }
    var row={s:s,e:e,kind:"play",score:p.scoringPlay&&!nul?scoreLabel(p):"",text:ptx,p:p};
    /* Laterals: where each hand-off happened (the end of the leg before it). */
    if(!nul&&/\bLateral to\b/.test(ptx)){var lg=legsOf(bare(ptx).replace(/^\(.*?\)\s*/,""),A),lats=[];lg.forEach(function(x,i){if(x.lat&&i>0&&lg[i-1].at!=null)lats.push(lg[i-1].at)});if(lats.length)row.lats=lats}
    rows.push(row);
  });
  var own=rows.filter(function(r){return r.kind==="play"});
  var nPlays=out.vis.filter(function(p){return !isKick(p)&&!isNonPlay(p)}).length;
  out.real=out.vis.filter(function(p){return !isNonPlay(p)});
  var yds=own.length?Math.round(own[own.length-1].e-own[0].s):0;
  out.j=j; out.off=off; out.offAb=offAb; out.defAb=defAb; out.A=A; out.rows=rows; out.T=T; out.TC=teamColors(j,T);
  out.summary=out.done?offAb+" "+String(out.label||"drive over").toLowerCase()
    :offAb+" drive · "+nPlays+" play"+(nPlays===1?"":"s")+", "+yds+" yds";
  return out;
}

