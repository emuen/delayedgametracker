/* Delay Booth · Drive replay, tabs, keep-screen-on, startup. */
"use strict";
/* The drive card (drivecard.js) owns replay and stepping; S.replay is the card while it is busy. */
function stopReplay(){var c=S.replay;S.replay=null;if(c)c.stop()}
$("drives").addEventListener("click",function(e){
  var b=e.target.closest("[data-sync]");
  if(b){
    var id=b.getAttribute("data-sync"), at=S.shownAt[id];
    if(at){S.synced[id]=1;setDelay(S.delay+Math.floor((Date.now()-at)/1000))}
    return;
  }
  /* A drive row puts that drive in the chart; the newest drive means "live". The page doesn't jump (owner, Dec 2026):
     the chart is pinned at the top (.chartpin), and the tapped row stays where it was under the finger.
     On short screens the chart isn't pinned, so the page scrolls up to it. */
  var r=e.target.closest("button.drive"); if(!r||r.dataset.k==null)return;
  if(S.replay)stopReplay(); if(S.live)endLive();
  var rows=$("drives").querySelectorAll("button.drive"), newest=rows.length?rows[0].dataset.k:null, k=r.dataset.k, y0=r.getBoundingClientRect().top;
  S.chartDrive=k===newest?null:k;S.keys.drives=null;
  setTimeout(function(){render();
    /* Not pinned (short screens): bring the chart into view instead, or the tap would change it off screen. */
    var p=/** @type {HTMLElement|null} */($("drives").querySelector(".chartpin"));
    if(p&&getComputedStyle(p).position!=="sticky"){if(p.getBoundingClientRect().top<0)p.scrollIntoView({block:"start"});return}
    var n=$("drives").querySelector('button.drive[data-k="'+CSS.escape(k)+'"]');if(n)window.scrollBy(0,n.getBoundingClientRect().top-y0);pinCheck()},0);
});
/* The pinned chart gets a shadow once it is stuck at the top, so the rows clearly pass under it. */
function pinCheck(){var p=document.querySelector("#drives .chartpin");if(!p)return;
  p.classList.toggle("stuck",getComputedStyle(p).position==="sticky"&&window.scrollY>0&&p.getBoundingClientRect().top<=parseFloat(getComputedStyle(p).top)+0.5)}
window.addEventListener("scroll",pinCheck,{passive:true});
/* Back to live drive (above the chart, in the game view or the chat's card). */
document.addEventListener("click",function(e){
  if(!e.target.closest("[data-live]"))return;
  if(S.replay)stopReplay(); S.chartDrive=null; S.keys.drives=null; render();
});
function tab(t){S.tab=t;$("drives").hidden=t!=="drives";$("stats").hidden=t!=="stats";
  $("tabDrives").setAttribute("aria-selected",t==="drives");$("tabStats").setAttribute("aria-selected",t==="stats");if(t==="stats")markScrolls()}
$("tabDrives").onclick=function(){tab("drives")};
$("tabStats").onclick=function(){tab("stats")};
function stab(t){S.statTab=t;S.keys.stats=null;render()}
$("segAway").onclick=function(){stab("away")};
$("segHome").onclick=function(){stab("home")};
$("segTeam").onclick=function(){stab("team")};

/* Keep the screen on. Uses the browser's screen lock where it works, plus a tiny
   silent looping video, which is what keeps iPhones (and home-screen apps) awake. */
var lock=null, video=null, wakeBtn=$("wake");
var VID="data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAMvbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAB9AAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAll0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAB9AAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAfQAAAAAAABAAAAAAHRbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAgABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABfG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAATxzdGJsAAAAvHN0c2QAAAAAAAAAAQAAAKxhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAAMmF2Y0MBZAAK/+EAF2dkAAqs2V7ARAAAAwAEAAADAAg8SJZYAQAEaO+Py/34+AAAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAALQAAAC0AAAAAYc3R0cwAAAAAAAAABAAAAAgAAQAAAAAAUc3RzcwAAAAAAAAABAAAAAQAAABxzdHNjAAAAAAAAAAEAAAABAAAAAgAAAAEAAAAcc3RzegAAAAAAAAAAAAAAAgAAAsQAAAAMAAAAFHN0Y28AAAAAAAAAAQAAA18AAABidWR0YQAAAFptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAC1pbHN0AAAAJal0b28AAAAdZGF0YQAAAAEAAAAATGF2ZjYwLjE2LjEwMAAAAAhmcmVlAAAC2G1kYXQAAAKqBgX//6bcRem95tlIt5Ys2CDZI+7veDI2NCAtIGNvcmUgMTY0IHIzMTA4IDMxZTE5ZjkgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVjIC0gQ29weWxlZnQgMjAwMy0yMDIzIC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MSByZWY9MSBkZWJsb2NrPTE6MDowIGFuYWx5c2U9MHgzOjB4MyBtZT1oZXggc3VibWU9MiBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3JlZj0wIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MCA4eDhkY3Q9MSBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0wIHRocmVhZHM9MSBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNlZF90aHJlYWRzPTAgbnI9MCBkZWNpbWF0ZT0xIGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgY29uc3RyYWluZWRfaW50cmE9MCBiZnJhbWVzPTMgYl9weXJhbWlkPTIgYl9hZGFwdD0xIGJfYmlhcz0wIGRpcmVjdD0xIHdlaWdodGI9MSBvcGVuX2dvcD0wIHdlaWdodHA9MSBrZXlpbnQ9MjUwIGtleWludF9taW49MSBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9va2FoZWFkPTEwIHJjPWNyZiBtYnRyZWU9MSBjcmY9MjMuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQgaXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAABJliIQAFv/sf8JVf9ECkR5tf/EAAAAIQZohGIK//vA=";
function startVideo(){
  if(!video){video=document.createElement("video");video.setAttribute("playsinline","");video.setAttribute("muted","");video.muted=true;video.loop=true;video.src=VID;
    video.style.cssText="position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0.01;pointer-events:none";document.body.appendChild(video)}
  var p=video.play(); if(p&&p.catch)p.catch(function(){});
}
function getLock(){
  if(!("wakeLock" in navigator)||lock)return;
  navigator.wakeLock.request("screen").then(function(l){lock=l;l.addEventListener("release",function(){if(lock===l)lock=null})}).catch(function(){});
}
function wakeUI(){wakeBtn.setAttribute("aria-checked",S.wantWake?"true":"false");chips();render()}
function wakeOn(){startVideo();getLock()}
function wakeOff(){if(video)video.pause();if(lock){var l=lock;lock=null;l.release()}}
wakeBtn.onclick=function(){
  S.wantWake=!S.wantWake; save("db_wake",S.wantWake);
  if(S.wantWake)wakeOn(); else wakeOff();
  wakeUI();
};
document.addEventListener("visibilitychange",function(){if(!document.hidden){if(S.view==="game")poll();else loadWeek();if(S.wantWake)wakeOn()}});
/* Phones only allow this after a tap, so on reopening, the first tap anywhere turns it back on. */
document.addEventListener("pointerdown",function(){if(S.wantWake&&(!video||video.paused))wakeOn()},true);
if(S.wantWake)wakeOn();
wakeBtn.setAttribute("aria-checked",S.wantWake?"true":"false");

setInterval(render,1000);
if(window.Chart2D)window.Chart2D.onReady=function(){S.keys.drives=null;render()};
if(TEST3D){
  var ld=function(src,cb){var sc=document.createElement("script");sc.src=src;sc.onload=cb;sc.onerror=function(){console.log("3D load failed: "+src);if(typeof Monitor!=="undefined")Monitor.problem("chart-3d-load-failed",{file:src.split("/").pop().split("?")[0]})};document.head.appendChild(sc)};
  ld("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",function(){ld("chart3d.js?v=38grmcs",function(){
    window.Chart3D.onReady=function(){S.keys.drives=null;render()};S.keys.drives=null;render()})});

}
loadCrews(); setInterval(loadCrews,30*60000);
tab("drives"); chips(); route();
window.addEventListener("hashchange",route);
