/* Delay Booth · The 32 teams, in one place: code, name, ESPN's id, division, colours, and the older codes ESPN's
   play text sometimes uses. A new name, colour or code is changed here and nowhere else.

   Teams.codes            every code, division by division
   Teams.name(code)       "BUF" -> "Buffalo Bills" (an unknown code comes back as it is)
   Teams.id(code)         ESPN's team id as text, "" when unknown
   Teams.byId(id)         the code for ESPN's id, "" when unknown
   Teams.byName(name)     the code for a full team name, "" when unknown
   Teams.colors(code)     [primary, alternate], used when the feed gives none; [] when unknown
   Teams.code(x)          today's code for one that may be old ("BLT" -> "BAL"); others come back as they are
   Teams.isOld(x)         is it one of the older codes?
   Teams.fixCodes(text)   a text with every older code replaced
   Teams.divisions        [["AFC East", ["BUF", ...]], ...], in the order the sheets show them */
"use strict";
var Teams=(function(){
  /* code, name, ESPN id, division, primary colour, alternate colour, older codes (space between) */
  var LIST=[
    ["BUF", "Buffalo Bills", 2, "AFC East", "00338D", "C60C30", ""],
    ["MIA", "Miami Dolphins", 15, "AFC East", "008E97", "FC4C02", ""],
    ["NE", "New England Patriots", 17, "AFC East", "002244", "C60C30", ""],
    ["NYJ", "New York Jets", 20, "AFC East", "125740", "FFFFFF", ""],
    ["BAL", "Baltimore Ravens", 33, "AFC North", "241773", "9E7C0C", "BLT"],
    ["CIN", "Cincinnati Bengals", 4, "AFC North", "FB4F14", "000000", ""],
    ["CLE", "Cleveland Browns", 5, "AFC North", "311D00", "FF3C00", "CLV"],
    ["PIT", "Pittsburgh Steelers", 23, "AFC North", "FFB612", "101820", ""],
    ["HOU", "Houston Texans", 34, "AFC South", "03202F", "A71930", "HST"],
    ["IND", "Indianapolis Colts", 11, "AFC South", "002C5F", "A2AAAD", ""],
    ["JAX", "Jacksonville Jaguars", 30, "AFC South", "006778", "D7A22A", "JAC"],
    ["TEN", "Tennessee Titans", 10, "AFC South", "0C2340", "4B92DB", ""],
    ["DEN", "Denver Broncos", 7, "AFC West", "FB4F14", "002244", ""],
    ["KC", "Kansas City Chiefs", 12, "AFC West", "E31837", "FFB81C", ""],
    ["LV", "Las Vegas Raiders", 13, "AFC West", "000000", "A5ACAF", "OAK"],
    ["LAC", "Los Angeles Chargers", 24, "AFC West", "0080C6", "FFC20E", "SD"],
    ["DAL", "Dallas Cowboys", 6, "NFC East", "003594", "869397", ""],
    ["NYG", "New York Giants", 19, "NFC East", "0B2265", "A71930", ""],
    ["PHI", "Philadelphia Eagles", 21, "NFC East", "004C54", "A5ACAF", ""],
    ["WSH", "Washington Commanders", 28, "NFC East", "5A1414", "FFB612", "WAS"],
    ["CHI", "Chicago Bears", 3, "NFC North", "0B162A", "C83803", ""],
    ["DET", "Detroit Lions", 8, "NFC North", "0076B6", "B0B7BC", ""],
    ["GB", "Green Bay Packers", 9, "NFC North", "203731", "FFB612", ""],
    ["MIN", "Minnesota Vikings", 16, "NFC North", "4F2683", "FFC62F", ""],
    ["ATL", "Atlanta Falcons", 1, "NFC South", "A71930", "000000", ""],
    ["CAR", "Carolina Panthers", 29, "NFC South", "0085CA", "101820", ""],
    ["NO", "New Orleans Saints", 18, "NFC South", "D3BC8D", "101820", ""],
    ["TB", "Tampa Bay Buccaneers", 27, "NFC South", "D50A0A", "FF7900", ""],
    ["ARI", "Arizona Cardinals", 22, "NFC West", "97233F", "FFB612", "ARZ"],
    ["LAR", "Los Angeles Rams", 14, "NFC West", "003594", "FFA300", "LA STL"],
    ["SF", "San Francisco 49ers", 25, "NFC West", "AA0000", "B3995D", ""],
    ["SEA", "Seattle Seahawks", 26, "NFC West", "002244", "69BE28", ""]
  ];
  var T={}, IDS={}, FULL={}, OLD={}, DIVISIONS=[];
  LIST.forEach(function(r){
    var t={name:r[1],id:String(r[2]),colors:[r[4],r[5]]}, last=DIVISIONS[DIVISIONS.length-1];
    T[r[0]]=t; IDS[t.id]=r[0]; FULL[t.name]=r[0];
    if(r[6])String(r[6]).split(" ").forEach(function(o){OLD[o]=r[0]});
    if(last&&last[0]===r[3])last[1].push(r[0]); else DIVISIONS.push([r[3],[r[0]]]);
  });
  function has(o,k){return Object.prototype.hasOwnProperty.call(o,k)}
  /* An older code only as a word of its own: "LA 30", not "LA.Smith" or "LAmar". */
  var OLD_RE=new RegExp("\\b("+Object.keys(OLD).join("|")+")\\b(?![.'a-z])","g");
  return {
    codes:LIST.map(function(r){return String(r[0])}), divisions:DIVISIONS,
    name:function(c){return has(T,c)?T[c].name:c}, id:function(c){return has(T,c)?T[c].id:""}, colors:function(c){return has(T,c)?T[c].colors:[]},
    byId:function(id){return has(IDS,id)?IDS[id]:""}, byName:function(n){return has(FULL,n)?FULL[n]:""},
    code:function(x){return has(OLD,x)?OLD[x]:x}, isOld:function(x){return has(OLD,x)},
    fixCodes:function(x){return String(x||"").replace(OLD_RE,function(m){return OLD[m]})}
  };
})();
