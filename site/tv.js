/* Watch (called "TV mode" until 2026-11-23; its code and files keep the name "tv"): a chapter's recording with
   a picture for each part of it and the words lighting up as they are spoken, full screen. It opens over the
   page it is started from (a chapter page's "Watch" button, or a chapter on a Watch page), so one tap goes
   straight to the full-screen picture with the voice playing, and carries on from chapter to chapter.

   It reuses what Listen + Read already has: the recording, the read-aloud text (text/<book>/<n>.txt, which
   never holds alternate readings or notes) and the start time of every word (audio/<book>/<n>.json, made
   by scripts/align.py). The only extra data is tv/<book>/<n>.json: where each verse starts and which
   picture starts at which word (scripts/build.py). A chapter whose pictures are not made yet plays with
   its words alone on a quiet background.

   The Quran site uses it too, for whole surahs in English (scripts/quran_site.py, manifest-en.json, ids
   "en-<surah>") and in Arabic (scripts/quran_ar.py, manifest-ar.json, ids "ar-<surah>"). Their recordings
   play straight from the server instead of being downloaded whole first (they can be hours long), the
   seek bar marks where each section of the surah starts, and the Arabic words are shown right to left in
   the Quran font, a verse or a phrase at a time. The Arabic is shown in the spelling the reader chose
   (Obay, 2026-11-23): modern spelling in an everyday font (manifest-ar.json, the default), or the traditional
   Uthmani script in the Quran font (manifest-ar-uthmani.json): the spelling of the page TV mode is opened from, else the choice remembered in
   this browser (arScript, scripts/lang.js).

   Verse numbers (Obay, 2026-11-22: "the video doesn't show the verse numbers"): the top-left corner names the
   book, chapter and verse being read ("1 John 4 · verse 4"); without pictures, the title and verse sit at the
   top in the middle instead. The words themselves are only the text, cleanly written, with no verse numbers
   in them, in English or Arabic (Obay, 2026-11-23: "we already have it in the top left corner").

   A phone held upright (Obay, 2026-11-25) does not go to the full screen: like a video site, the picture sits at
   the top at its own 16:9 size, with the words and the controls under it. Turning the phone sideways, or the
   full-screen button, gives the whole-screen picture; turning it back, or leaving the full screen, comes back.

   Casting to a TV (Obay, 2026-11-25: "instead of mirror it would just play on TV"): in Chrome, when a Google Cast
   device (a Chromecast or Google TV) is on the same Wi-Fi, a cast button shows in the top-right corner, as on
   video sites. The chapter then plays on the TV by itself, carrying on from chapter to chapter, and the phone
   becomes the remote: its pictures and words follow the TV, and its buttons control it. Leaving Watch on the
   phone does not stop the TV; the cast button does. With CAST_APP set (the app registered in Google's Cast
   console), the TV runs this same player from site/cast/ (scripts/build.py), so it shows the pictures and the
   words lighting up; with CAST_APP empty it uses Google's plain media player, which plays the voice over the
   chapter's first picture. The same file is that TV page's player: window.TV_CAST_RECEIVER switches it there.

   Story only (Obay, 2026-11-28): the family lists marked in data/family_lists.json (runs of verses that are only
   names and ages) are skipped, with a short spoken notice in the chapters' voice ("Skipping 6 verses of family
   names."), and the picture just moves on. A chapter that is a family list from start to end is skipped whole, even
   when it is chosen. The "Family lists" button next to the speed plays everything; those verses then show their words
   on the quiet background, without pictures. While casting, the TV cannot say the notice: it just moves on.

   Written in plain old JavaScript on purpose, so that the browsers built into TVs can run it. */
(function(){
'use strict';
var d=document,win=window;
if(win.TVMode)return;
var here=d.currentScript&&d.currentScript.src,ROOT=new URL('.',here||new URL('../tv.js',location.href).href).href;
var LEAD=0.06,RATES=[1,1.1,1.25,1.5],SITE='The Bible, Freshly Translated';
// The Cast app registered for the TV page (site/cast/). Empty: Google's Default Media Receiver (the voice and a picture).
var CAST_APP='';
var RECV=!!win.TV_CAST_RECEIVER;   // this page is the TV's own player (site/cast/)
var WORD;   // one spoken word: the same rule as scripts/build.py
try{ WORD=new RegExp('[^\\s\\u2014\\u2013]*[\\p{L}\\p{N}_][^\\s\\u2014\\u2013]*','gu'); }
catch(e){ WORD=/[^\s—–]*[\wÀ-ɏ][^\s—–]*/g; }
var SILENT='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

var I={
  play:'<path class="tv-s" d="M8 5.2v13.6a.6.6 0 0 0 .9.5l11-6.8a.6.6 0 0 0 0-1L8.900 4.700a.6.6 0 0 0-.9.5z"/>',
  pause:'<path class="tv-s" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>',
  back:'<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M3.5 3.5V7H7"/>',
  fwd:'<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20.5 3.5V7H17"/>',
  prev:'<path class="tv-s" d="M18 6.2v11.6L9.500 12z"/><path d="M6.500 6v12"/>',
  next:'<path class="tv-s" d="M6 6.2v11.6l8.500-5.800z"/><path d="M17.500 6v12"/>',
  words:'<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="M7 11h4M13.500 11H17M7 15h7"/>',
  wordsOff:'<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="M5 20.500L19.500 3.500"/>',
  full:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  small:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>',
  cast:'<path class="tv-s" d="M21 3H3c-1.1 0-2 .9-2 2v3h2V5h18v14h-7v2h7c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM1 18v3h3c0-1.660-1.340-3-3-3zm0-4v2c2.760 0 5 2.240 5 5h2c0-3.870-3.130-7-7-7zm0-4v2c4.970 0 9 4.030 9 9h2c0-6.080-4.930-11-11-11z"/>',
  casting:'<path class="tv-s" d="M1 18v3h3c0-1.660-1.340-3-3-3zm0-4v2c2.760 0 5 2.240 5 5h2c0-3.870-3.130-7-7-7zm18-7H5v1.630c3.960 1.280 7.090 4.410 8.370 8.370H19V7zM1 10v2c4.970 0 9 4.030 9 9h2c0-6.080-4.930-11-11-11zm20-7H3c-1.100 0-2 .9-2 2v3h2V5h18v14h-7v2h7c1.100 0 2-.9 2-2V5c0-1.100-.9-2-2-2z"/>'
};
function svg(p){ return '<svg viewBox="0 0 24 24" aria-hidden="true">'+p+'</svg>'; }

var CSS=
'html.tv-open,html.tv-open body{overflow:hidden}'+
'#tv{position:fixed;left:0;top:0;right:0;bottom:0;z-index:1000;background:#000;color:#E8E2F2;overflow:hidden;outline:none;'+
  'font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;font-size:16px;line-height:1.4;text-align:left;'+
  '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation}'+
'#tv[hidden]{display:none}'+
'#tv *{box-sizing:border-box}'+
'#tv.tv-idle{cursor:none}'+
'#tv button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;-webkit-tap-highlight-color:transparent}'+
'#tv button:focus,#tv a:focus{outline:2px solid #B79BE8;outline-offset:2px}'+
'#tv button:focus:not(:focus-visible),#tv a:focus:not(:focus-visible){outline:none}'+
'#tv svg{width:1.5rem;height:1.5rem;fill:none;stroke:#fff;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;display:block}'+
'#tv svg .tv-s{fill:#fff;stroke:none}'+

/* the pictures: two layers that fade into each other, each drifting slowly while it is up */
'.tv-pic{position:absolute;left:0;top:0;right:0;bottom:0;opacity:0;transition:opacity 1.4s ease;overflow:hidden}'+
'.tv-pic.tv-on{opacity:1}'+
'.tv-pic img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;object-position:50% 12%;'+
  '-webkit-transform-origin:50% 30%;transform-origin:50% 30%;-webkit-animation:20s linear both;animation:20s linear both;will-change:transform}'+
'#tv.tv-paused .tv-pic img{-webkit-animation-play-state:paused;animation-play-state:paused}'+
'@keyframes tvkb0{from{transform:scale(1.02) translate(-.8%,0)}to{transform:scale(1.1) translate(.8%,-.6%)}}'+
'@keyframes tvkb1{from{transform:scale(1.1) translate(.8%,-.4%)}to{transform:scale(1.02) translate(-.6%,0)}}'+
'@keyframes tvkb2{from{transform:scale(1.02) translate(.6%,.4%)}to{transform:scale(1.1) translate(-.8%,-.4%)}}'+
'@keyframes tvkb3{from{transform:scale(1.1) translate(-.6%,-.6%)}to{transform:scale(1.02) translate(.6%,0)}}'+
'.tv-scrim{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;transition:opacity 1.2s ease;'+
  'background:linear-gradient(to bottom,rgba(0,0,0,.42) 0,rgba(0,0,0,0) 16%,rgba(0,0,0,0) 52%,rgba(8,5,16,.62) 76%,rgba(8,5,16,.9) 100%)}'+

/* a chapter with no pictures yet: a quiet background and the words in the middle */
'.tv-plain{position:absolute;left:0;top:0;right:0;bottom:0;opacity:0;transition:opacity 1.2s ease;overflow:hidden;pointer-events:none;'+
  'background:#171223;background:radial-gradient(120% 95% at 50% 0%,#2C2247 0%,#171223 58%,#0E0A18 100%)}'+
'.tv-plain i{position:absolute;border-radius:50%;animation:tvglow 38s ease-in-out infinite alternate}'+
'.tv-plain i:first-child{width:70vw;height:70vw;left:-22vw;top:-34vw;background:radial-gradient(closest-side,rgba(96,70,168,.5),rgba(96,70,168,0))}'+
'.tv-plain i+i{width:60vw;height:60vw;right:-18vw;bottom:-36vw;background:radial-gradient(closest-side,rgba(183,155,232,.22),rgba(183,155,232,0));animation-duration:47s;animation-direction:alternate-reverse}'+
'@keyframes tvglow{from{transform:translate(0,0) scale(1)}to{transform:translate(7vw,4vw) scale(1.18)}}'+
'#tv.tv-paused .tv-plain i{animation-play-state:paused}'+
'.tv-plain div{position:absolute;left:0;right:0;top:15%;text-align:center;padding:0 6vw}'+
'.tv-plain b{display:block;font-family:Georgia,"Times New Roman",Times,serif;font-weight:normal;color:#C9B8EC;opacity:.9;font-size:2.4rem;font-size:clamp(1.6rem,4.6vw,4.2rem);line-height:1.15}'+
'.tv-plain em{display:block;min-height:1.3em;margin-top:.45em;font-style:normal;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;font-size:.9rem;font-size:clamp(.8rem,1.5vw,1.35rem);letter-spacing:.16em;text-transform:uppercase;color:#B79BE8}'+
'.tv-plain small{display:block;margin-top:.7em;font-size:.72rem;font-size:clamp(.66rem,1.05vw,.95rem);letter-spacing:.16em;text-transform:uppercase;color:#B3A7C9;opacity:.75}'+
'#tv.tv-noimg .tv-plain{opacity:1}'+
'#tv.tv-noimg .tv-scrim,#tv.tv-noimg .tv-tag{opacity:0}'+
'#tv.tv-noimg .tv-pic{opacity:0}'+

/* where we are */
'.tv-tag{position:absolute;top:3.2vh;top:max(3.2vh,env(safe-area-inset-top));left:3vw;left:max(3vw,env(safe-area-inset-left));font-size:.8rem;font-size:clamp(.72rem,1.25vw,1.15rem);'+
  'letter-spacing:.14em;text-transform:uppercase;color:#fff;opacity:.86;text-shadow:0 1px 6px rgba(0,0,0,.8);transition:opacity .6s ease;pointer-events:none}'+
'.tv-tag span{color:#B79BE8;margin-left:.9em}'+

/* the words, lighting up as they are spoken */
'.tv-cap{position:absolute;left:50%;bottom:9vh;bottom:max(9vh,calc(env(safe-area-inset-bottom) + 3.4rem));width:88vw;width:min(88vw,34em);'+
  '-webkit-transform:translateX(-50%);transform:translateX(-50%);font-family:Georgia,"Times New Roman",Times,serif;font-size:2rem;font-size:clamp(1.25rem,3.3vw,3.3rem);line-height:1.32;'+
  'text-align:center;text-wrap:balance;color:rgba(232,226,242,.8);text-shadow:0 2px 3px rgba(0,0,0,.9),0 0 22px rgba(0,0,0,.75);'+
  'transition:opacity .22s ease,transform .3s ease,-webkit-transform .3s ease;pointer-events:none}'+
'.tv-cap.tv-out{opacity:0}'+
'.tv-cap .tv-w{transition:color .12s linear}'+
'.tv-cap .tv-w.tv-on{color:#fff}'+
/* over a picture the words sit on a soft dark box, so they stay easy to read on bright pictures;
   the box is fitted to the lines of words (fit()), so it hides as little of the picture as it can */
'.tv-cap>span{position:relative}'+
'.tv-box{position:absolute;left:0;top:0;width:0;height:0;border-radius:.42em;background:rgba(10,7,20,.74)}'+
'#tv.tv-noimg .tv-box{display:none}'+
'#tv.tv-ui .tv-cap{-webkit-transform:translate(-50%,-1.9rem);transform:translate(-50%,-1.9rem)}'+
/* a phone held sideways: the words sit lower, over the plain foreground, and rise above the controls when they show */
'@media (orientation:landscape) and (max-height:500px){'+
  '.tv-cap{bottom:6vh;bottom:max(6vh,calc(env(safe-area-inset-bottom) + 1.3rem))}'+
  '#tv.tv-ui .tv-cap{-webkit-transform:translate(-50%,-4rem);transform:translate(-50%,-4rem)}}'+
'#tv.tv-nowords .tv-cap{display:none}'+
'#tv.tv-noimg .tv-cap{bottom:auto;top:43%;text-shadow:none}'+
'#tv.tv-noimg.tv-ui .tv-cap{-webkit-transform:translateX(-50%);transform:translateX(-50%)}'+
'#tv.tv-rtl .tv-cap{direction:rtl;font-family:"Quran Text","Noto Naskh Arabic","Geeza Pro",serif;font-size:2.4rem;font-size:clamp(1.6rem,4.4vw,4.4rem);line-height:1.75;width:88vw;width:min(90vw,26em)}'+
'#tv.tv-modern .tv-cap{font-family:"Arabic Text","Noto Naskh Arabic","Geeza Pro",serif;line-height:1.85}'+
'#tv.tv-rtl.tv-noimg.tv-ui .tv-cap{opacity:.22}'+

/* controls: they come up on a tap, a key or a move of the mouse, and leave again while it plays */
'.tv-ctl{opacity:0;visibility:hidden;transition:opacity .25s ease,visibility 0s linear .25s}'+
'#tv.tv-ui .tv-ctl{opacity:1;visibility:visible;transition:opacity .25s ease}'+
'#tv.tv-busy .tv-mid,#tv.tv-covered .tv-ctl{opacity:0;visibility:hidden}'+
'#tv.tv-covered .tv-cap,#tv.tv-covered .tv-tag,#tv.tv-covered .tv-plain div{opacity:0}'+
'.tv-x{position:absolute;top:2vh;top:max(2vh,env(safe-area-inset-top));right:2vw;right:max(2vw,env(safe-area-inset-right))}'+
'#tv .tv-x button{width:3rem;height:3rem;border-radius:50%;background:rgba(12,8,22,.5);display:flex;align-items:center;justify-content:center}'+
'.tv-x{display:flex}'+
'#tv .tv-x button+button{margin-left:.6rem}'+
'#tv .tv-x button[hidden]{display:none}'+
'#tv .tv-x .tv-cast-on{background:rgba(183,155,232,.92)}'+
'#tv .tv-x .tv-cast-on svg .tv-s{fill:#171223}'+
'#tv .tv-x .tv-cast-wait svg{animation:tvpulse 1.2s ease-in-out infinite alternate}'+
'@keyframes tvpulse{from{opacity:.35}to{opacity:1}}'+
/* casting: the TV has its own speed */
'#tv.tv-casting .tv-rate{display:none}'+
/* the TV's own page (site/cast/): no buttons, nothing to tap; the bar and a paused sign show when it is paused or moved */
'#tv.tv-recv{cursor:none}'+
'#tv.tv-recv .tv-x,#tv.tv-recv .tv-r2,#tv.tv-recv #tv-back,#tv.tv-recv #tv-fwd,#tv.tv-recv .tv-alt,#tv.tv-recv .tv-go,#tv.tv-recv .tv-toast,#tv.tv-recv .tv-nudge{display:none}'+
'#tv.tv-recv .tv-ctl{pointer-events:none}'+
'#tv.tv-recv.tv-q .tv-plain small,#tv.tv-recv.tv-q .tv-msg{display:none}'+
'.tv-mid{position:absolute;left:50%;top:50%;-webkit-transform:translate(-50%,-50%);transform:translate(-50%,-50%);display:flex;align-items:center}'+
'#tv .tv-mid button{position:relative;display:flex;align-items:center;justify-content:center;border-radius:50%;background:rgba(12,8,22,.5);width:3.6rem;height:3.6rem;margin:0 1.1rem;margin:0 clamp(.7rem,3vw,2.2rem)}'+
'#tv .tv-mid button svg{width:2.1rem;height:2.1rem}'+
'#tv .tv-mid button span{position:absolute;left:50%;top:50%;transform:translate(-50%,-38%);font-size:.62rem;font-weight:700}'+
'#tv .tv-mid .tv-big{width:5rem;height:5rem;background:rgba(183,155,232,.92)}'+
'#tv .tv-mid .tv-big svg{width:2.5rem;height:2.5rem}'+
'#tv .tv-mid .tv-big svg .tv-s{fill:#171223}'+
'#tv .tv-x button:hover,#tv .tv-mid button:hover{background:rgba(60,45,95,.8)}'+
'#tv .tv-mid .tv-big:hover{background:#C9B8EC}'+
'@media (max-height:480px){#tv .tv-mid button{width:3.1rem;height:3.1rem}#tv .tv-mid .tv-big{width:4.1rem;height:4.1rem}}'+
'.tv-bar{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;font-size:.82rem;color:#fff;'+
  'padding:1.8rem 2.5vw .5rem;padding:1.8rem max(2.5vw,env(safe-area-inset-right)) max(.5rem,env(safe-area-inset-bottom)) max(2.5vw,env(safe-area-inset-left));'+
  'background:linear-gradient(to top,rgba(0,0,0,.85),rgba(0,0,0,0))}'+
'.tv-r1{flex:1;display:flex;align-items:center;min-width:0}'+
'.tv-r2{display:flex;align-items:center;margin-left:.4rem}'+
'#tv .tv-bar button{min-width:2.75rem;height:2.75rem;flex:none;display:flex;align-items:center;justify-content:center;border-radius:999px}'+
'#tv .tv-bar button:hover{background:rgba(255,255,255,.14)}'+
'#tv .tv-bar button[disabled]{opacity:.32;cursor:default;background:none}'+
'#tv .tv-bar .tv-rate{padding:0 .7rem;font-variant-numeric:tabular-nums}'+
'#tv .tv-bar .tv-off svg{opacity:.55}'+
'#tv .tv-bar .tv-fam{padding:0 .6rem;font-size:.8rem;white-space:nowrap;width:auto}'+
'#tv .tv-bar .tv-fam.tv-off{color:rgba(232,226,242,.6)}'+
'#tv .tv-bar .tv-fam[hidden]{display:none}'+
'#tv.tv-famplain .tv-plain small{display:none}'+
'.tv-t{font-variant-numeric:tabular-nums;min-width:2.9em;text-align:center;opacity:.92}'+
'.tv-seekw{position:relative;flex:1;min-width:3rem;height:2.75rem;margin:0 .45rem}'+
'.tv-ticks{position:absolute;left:8px;right:8px;top:50%;height:0;pointer-events:none}'+
'.tv-ticks i{position:absolute;top:-4px;width:2px;height:8px;margin-left:-1px;border-radius:1px;background:rgba(255,255,255,.6)}'+
'#tv .tv-seek{position:absolute;left:0;top:0;width:100%;height:100%;margin:0;padding:0;background:transparent;-webkit-appearance:none;appearance:none;cursor:pointer;touch-action:none}'+
'#tv .tv-seek:focus{outline:2px solid #B79BE8;outline-offset:-6px;border-radius:8px}'+
'#tv .tv-seek:focus:not(:focus-visible){outline:none}'+
'#tv .tv-seek::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:rgba(255,255,255,.3);background:linear-gradient(to right,#B79BE8 var(--p,0%),rgba(255,255,255,.3) var(--p,0%))}'+
'#tv .tv-seek::-moz-range-track{height:4px;border-radius:2px;background:rgba(255,255,255,.3)}'+
'#tv .tv-seek::-moz-range-progress{height:4px;border-radius:2px;background:#B79BE8}'+
'#tv .tv-seek::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:#fff;margin-top:-6px;border:0}'+
'#tv .tv-seek::-moz-range-thumb{width:16px;height:16px;border:0;border-radius:50%;background:#fff}'+

/* the opening and closing card */
'.tv-cover{position:absolute;left:0;top:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:6vh 6vw;background:rgba(12,8,22,.68)}'+
'.tv-cover[hidden]{display:none}'+
'.tv-kick{font-size:.8rem;font-size:clamp(.72rem,1.2vw,1rem);letter-spacing:.2em;text-transform:uppercase;color:#B79BE8}'+
'.tv-title{font-family:Georgia,"Times New Roman",Times,serif;color:#fff;font-size:3rem;font-size:clamp(2rem,6vw,5rem);line-height:1.15;margin-top:.9rem;text-shadow:0 2px 18px rgba(0,0,0,.7)}'+
'.tv-msg{color:#B3A7C9;font-size:.95rem;font-size:clamp(.85rem,1.3vw,1.05rem);max-width:30em;margin-top:.9rem}'+
'.tv-msg:empty{display:none}'+
'#tv .tv-go{display:inline-flex;align-items:center;font-size:1.1rem;font-size:clamp(1rem,1.5vw,1.25rem);color:#171223;background:#B79BE8;border-radius:999px;padding:.8rem 1.6rem .8rem 1.25rem;margin-top:1.5rem}'+
'#tv .tv-go:hover{background:#C9B8EC}'+
'#tv .tv-go[hidden]{display:none}'+
'#tv .tv-go svg{width:1.3em;height:1.3em;margin-right:.55rem}'+
'#tv .tv-go svg .tv-s{fill:#171223}'+
'.tv-alt{margin-top:1.3rem;display:flex;flex-wrap:wrap;justify-content:center}'+
'#tv .tv-alt button,#tv .tv-alt a{font-size:.9rem;color:#C4B4E2;text-decoration:underline;text-underline-offset:.2em;margin:.35rem .9rem;padding:.3rem .1rem;border-radius:4px}'+
'#tv .tv-alt [hidden]{display:none}'+
'.tv-spin{position:absolute;left:50%;top:50%;width:3rem;height:3rem;margin:-1.5rem 0 0 -1.5rem;border:3px solid rgba(255,255,255,.22);border-top-color:#fff;border-radius:50%;animation:tvspin .9s linear infinite}'+
'.tv-spin[hidden]{display:none}'+
'@keyframes tvspin{to{transform:rotate(360deg)}}'+

/* short notes at the top, and the mark a double tap leaves */
'.tv-toast{position:absolute;left:50%;top:3vh;top:max(3vh,env(safe-area-inset-top));-webkit-transform:translate(-50%,-.6rem);transform:translate(-50%,-.6rem);opacity:0;visibility:hidden;'+
  'transition:opacity .3s ease,transform .3s ease,visibility 0s linear .3s;display:flex;align-items:center;max-width:92vw;background:rgba(23,18,35,.9);border:1px solid rgba(183,155,232,.5);'+
  'border-radius:999px;padding:.5rem 1.1rem;font-size:.88rem;color:#E8E2F2;box-shadow:0 6px 24px rgba(0,0,0,.45)}'+
'.tv-toast.tv-on{opacity:1;visibility:visible;-webkit-transform:translate(-50%,0);transform:translate(-50%,0);transition:opacity .3s ease,transform .3s ease}'+
'#tv .tv-toast button{margin:0 -.55rem 0 .9rem;padding:.3rem .85rem;border-radius:999px;background:#B79BE8;color:#171223;font-size:.82rem;white-space:nowrap}'+
'#tv .tv-toast button[hidden]{display:none}'+
'.tv-nudge{position:absolute;top:50%;margin-top:-1.4rem;height:2.8rem;line-height:2.8rem;padding:0 1.1rem;border-radius:999px;background:rgba(12,8,22,.6);font-size:.95rem;font-weight:600;opacity:0;transition:opacity .35s ease;pointer-events:none}'+
'.tv-nudge.tv-l{left:9vw}.tv-nudge.tv-r{right:9vw}'+
'.tv-nudge.tv-on{opacity:1;transition:none}'+

/* a phone held upright (Obay, 2026-11-25: "Sometimes I want my screen vertical, even if the picture is smaller
   like on YouTube"): the wide picture at its own 16:9 size at the top, the words under it and the controls at the
   bottom, where they always stay (they cover nothing). Turning the phone sideways, or the full-screen button,
   gives the whole-screen picture. layout() sets tv-port.
   Everything stacks from the top with even gaps (Obay, 2026-11-25: "too much space in vertical mode... move stuff
   up"): the words get room for about four lines (fit() makes a longer phrase smaller), the controls follow, and
   whatever is left over stays below them. */
'#tv.tv-port{--pt:env(safe-area-inset-top,0px);--ph:56.25vw;--ph:min(56.25vw,46vh);--cf:1.6rem;--cf:clamp(1.3rem,6.2vw,2.2rem);'+
  '--ch:calc(var(--cf) * 1.32 * 4);--ct:calc(var(--pt) + var(--ph) + 1.4rem);--mt:calc(var(--ct) + var(--ch) + 1.2rem);background:#110D1B}'+
'#tv.tv-port.tv-rtl{--cf:1.8rem;--cf:clamp(1.5rem,7vw,2.6rem);--ch:calc(var(--cf) * 1.75 * 3.4)}'+
'#tv.tv-port:before{content:"";position:absolute;left:0;right:0;top:var(--pt);height:var(--ph);background:#000}'+
'#tv.tv-port.tv-noimg:before{display:none}'+
'#tv.tv-port .tv-pic{top:var(--pt);bottom:auto;height:var(--ph)}'+
'#tv.tv-port .tv-scrim{top:var(--pt);bottom:auto;height:var(--ph);background:linear-gradient(to bottom,rgba(0,0,0,.5) 0,rgba(0,0,0,0) 34%)}'+
'#tv.tv-port .tv-tag{top:calc(var(--pt) + .95rem);left:.9rem;font-size:.72rem}'+
'#tv.tv-port .tv-plain div{top:calc(var(--pt) + var(--ph) * .3)}'+
'#tv.tv-port .tv-x{top:calc(var(--pt) + .3rem);right:.3rem}'+
'#tv.tv-port .tv-x button{width:2.75rem;height:2.75rem}'+
'#tv.tv-port .tv-cap,#tv.tv-port.tv-ui .tv-cap{top:var(--ct);bottom:auto;height:var(--ch);'+
  'left:0;width:100%;padding:0 6vw;display:flex;align-items:center;justify-content:center;overflow:hidden;'+
  'font-size:var(--cf);text-shadow:none;-webkit-transform:none;transform:none}'+
'#tv.tv-port .tv-cap>span{display:block;max-width:34em}'+
'#tv.tv-port.tv-rtl .tv-cap{font-size:var(--cf)}'+
'#tv.tv-port.tv-rtl.tv-noimg .tv-cap:not(.tv-out){opacity:1}'+
'#tv.tv-port .tv-box{display:none}'+
'#tv.tv-port.tv-nowords .tv-cap{display:none}'+
'#tv.tv-port .tv-ctl{opacity:1;visibility:visible;transition:none}'+
'#tv.tv-port.tv-covered .tv-ctl,#tv.tv-port.tv-busy .tv-mid{opacity:0;visibility:hidden}'+
'#tv.tv-port .tv-mid{top:var(--mt);bottom:auto;-webkit-transform:translateX(-50%);transform:translateX(-50%)}'+
'#tv.tv-port .tv-mid button{width:3.2rem;height:3.2rem;margin:0 1.4rem;background:rgba(255,255,255,.07)}'+
'#tv.tv-port .tv-mid .tv-big{width:4.4rem;height:4.4rem;background:rgba(183,155,232,.92)}'+
'#tv.tv-port .tv-bar{top:calc(var(--mt) + 5.2rem);bottom:auto;flex-direction:column;align-items:stretch;padding:0 .5rem;background:none}'+
'#tv.tv-port .tv-r2{margin:0;justify-content:space-between}'+
'#tv.tv-port .tv-nudge,#tv.tv-port .tv-spin{top:calc(var(--pt) + var(--ph) / 2)}'+
'@media (prefers-reduced-motion:reduce){.tv-pic img,.tv-plain i{-webkit-animation:none!important;animation:none!important}.tv-pic{transition-duration:.4s}}';

var stage=null,audio,cap,capIn,capBox,seek,layers,el={};
var S={open:false,serial:0,ready:false,ui:false,top:0,scene:-1,card:-1,word:-1,verse:-2,words:[],seps:[],T:[],cards:[],scenes:[],verses:[],saved:0};
var C={on:false,id:null,paused:true,run:false,t0:0,at:0,name:''};
var N={busy:false,n:0,t:0,el:null,unlocked:false};   // a family-list notice being said (Story only)   // casting to a TV: the TV's state, as last heard
var manifests={},cache={},order=[],wake=null,raf=0,idleT=0,toastT=0,nudgeT=0,cw=null,lastType='mouse',tapAt=0,tapZone=0,mx=-1,my=-1;

function get(k,v){try{var x=localStorage.getItem(k);return x==null?v:JSON.parse(x)}catch(e){return v}}
function put(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function fmt(s){if(!isFinite(s)||s<0)s=0;s=Math.floor(s);var m=Math.floor(s/60),x=s%60;return m+':'+(x<10?'0':'')+x}
function rate(){var r=parseFloat(get('tvRate',1));return RATES.indexOf(r)<0?1:r}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')}
function noop(){}
function json(u){return fetch(u).then(function(r){if(!r.ok)throw new Error('load');return r.json()})}
function grab(u){   // a download that stalls (a weak signal in the car) is given up after a minute
  var ac=window.AbortController?new AbortController():null,t=setTimeout(function(){ if(ac) ac.abort(); },60000);
  return fetch(u,ac?{signal:ac.signal}:{}).then(function(r){ if(!r.ok)throw new Error('load'); return r.blob(); })
    .then(function(b){ clearTimeout(t); if(!b.size)throw new Error('load'); return b; },function(e){ clearTimeout(t); throw e; });
}
function recording(u){
  // downloaded whole and tried once more if it fails; failing that, played straight from the site
  return grab(u).catch(function(){ return new Promise(function(ok){ setTimeout(ok,1500); }).then(function(){ return grab(u); }); })
    .then(function(b){ return URL.createObjectURL(b); },function(){ return u; });
}
function forget(c){ if(!c)return; var key=c.id+(c.script?'.'+c.script:''),k=order.indexOf(key); delete cache[key]; if(k>=0) order.splice(k,1); }
function retry(){
  // The chapter did not load, or its recording stopped loading: try again by itself a few times, keeping
  // the place, before showing "Try again".
  var o=S.o||{},n=o.again||0; if(RECV||C.on||n>=3||!S.me)return false;
  var playing=S.ready?!stage.classList.contains('tv-paused'):!!(o.play||o.auto);
  var t=S.ready&&audio.currentTime>0?audio.currentTime:(o.auto?0:o.t),id=S.id,mine=++S.serial;
  forget(S.me); S.ready=false; spin(true); clearTimeout(S.waitT);
  setTimeout(function(){ if(mine===S.serial&&S.open) load(id,{play:playing,t:t,again:n+1}); },1000*(n+1));
  return true;
}
function name(c){return c.title||c.book+' '+c.chapter}
function home(){return !!(d.getElementById('tv-resume')||d.getElementById('tv-list'))}   // a Watch page, not a chapter page
function listPage(c){   // the Watch page that lists a chapter: its book's (the Bible), or the surahs in English or Arabic
  var id=(c&&c.id)||'';
  return ROOT+(/^ar-/.test(id)?'ar/watch.html':/^en-/.test(id)||!c?'watch/':'watch/'+c.slug+'/');
}
function coarse(){return !!(win.matchMedia&&win.matchMedia('(pointer:coarse)').matches)}

/* ---- what a chapter needs: fetched once, the next chapter ahead of time ---- */
function manifest(id){
  // the Quran's whole surahs have their own lists, in Arabic and in English
  var f=/^ar-/.test(id||'')?(script()==='uthmani'?'manifest-ar-uthmani.json':'manifest-ar.json'):/^en-/.test(id||'')?'manifest-en.json':'manifest.json';
  f=ROOT+f;   // the TV's page plays both sites
  if(!manifests[f]){ manifests[f]=json(f); manifests[f].catch(function(){ delete manifests[f]; }); }
  return manifests[f];
}
function script(){   // the Arabic's spelling: the page's own, else the reader's choice
  if(RECV) return S.castScript||'modern';
  var ch=d.getElementById('ch'); return ch&&ch.getAttribute('data-script')||get('arScript','modern');
}
function bundle(c){
  var key=c.id+(c.script?'.'+c.script:'');   // one surah in two spellings
  if(cache[key])return cache[key];
  // The recording is downloaded whole and played from memory, as Listen + Read does: it can then be
  // moved around in at once, and the next chapter starts without a gap.
  var p=Promise.all([
    json(ROOT+(c.tv||'tv/'+c.slug+'/'+c.chapter+'.json')).catch(function(){return {verses:[],scenes:[]}}),
    fetch(ROOT+c.text).then(function(r){if(!r.ok)throw new Error('load');return r.text()}),
    c.sync?json(ROOT+c.sync).catch(function(){return null}):null,
    c.stream||RECV?ROOT+c.audio:recording(ROOT+c.audio)
  ]).then(function(g){return {tv:g[0],text:g[1],sync:g[2],src:g[3]}});
  cache[key]=p; order.push(key);
  p.catch(function(){ if(cache[key]===p){ delete cache[key]; order.splice(order.indexOf(key),1); } });
  while(order.length>3){
    var old=order[0]; if(S.me&&old===S.me.id+(S.me.script?'.'+S.me.script:'')){ if(order.length<2)break; order.push(order.shift()); continue; }
    order.shift(); (function(q){ if(q) q.then(function(b){ if(b.src.indexOf('blob:')===0) URL.revokeObjectURL(b.src); },noop); })(cache[old]); delete cache[old];
  }
  return p;
}

/* ---- the screen ---- */
function build(){
  if(stage)return;
  var st=d.createElement('style'); st.textContent=CSS; d.head.appendChild(st);
  stage=d.createElement('div'); stage.id='tv'; stage.className='tv-paused'; stage.hidden=true; stage.tabIndex=-1;
  stage.setAttribute('role','dialog'); stage.setAttribute('aria-label','Watch');
  function b(id,label,inner,cls){ return '<button type="button" id="tv-'+id+'" aria-label="'+label+'" title="'+label+'"'+(cls?' class="'+cls+'"':'')+'>'+inner+'</button>'; }
  stage.innerHTML=
    '<div class="tv-pic"><img alt=""></div><div class="tv-pic"><img alt=""></div>'+
    '<div class="tv-plain"><i></i><i></i><div><b id="tv-ptitle"></b><em id="tv-pverse"></em><small>Pictures for this chapter are on the way</small></div></div>'+
    '<div class="tv-scrim"></div>'+
    '<div class="tv-tag" id="tv-tag"></div>'+
    '<div class="tv-cap tv-out" id="tv-cap" aria-live="off"><i class="tv-box"></i><span></span></div>'+
    '<div class="tv-nudge tv-l" id="tv-nl">&minus;10 s</div><div class="tv-nudge tv-r" id="tv-nr">+10 s</div>'+
    '<div class="tv-ctl tv-mid">'+
      b('back','Back 10 seconds',svg(I.back)+'<span>10</span>')+
      b('play','Play',svg(I.play),'tv-big')+
      b('fwd','Forward 10 seconds',svg(I.fwd)+'<span>10</span>')+
    '</div>'+
    '<div class="tv-ctl tv-bar">'+
      '<div class="tv-r1"><span class="tv-t" id="tv-cur">0:00</span>'+
        '<div class="tv-seekw"><div class="tv-ticks" id="tv-ticks"></div><input class="tv-seek" id="tv-seek" type="range" min="0" max="100" step="1" value="0" aria-label="Position in chapter"></div>'+
        '<span class="tv-t" id="tv-rem">0:00</span></div>'+
      '<div class="tv-r2">'+
        b('prev','Chapter before',svg(I.prev))+
        b('next','Next chapter',svg(I.next))+
        b('rate','Speed','1&times;','tv-rate')+
        b('fam','Family lists','Family lists','tv-fam')+
        b('words','Hide the words',svg(I.words))+
        b('full','Full screen',svg(I.full))+
      '</div>'+
    '</div>'+
    '<div class="tv-ctl tv-x">'+b('cast','Play on a TV',svg(I.cast))+b('close','Close',svg(I.x))+'</div>'+
    '<div class="tv-cover" id="tv-cover" hidden>'+
      '<div class="tv-kick" id="tv-kick">Watch</div><div class="tv-title" id="tv-title">&nbsp;</div><div class="tv-msg" id="tv-msg"></div>'+
      '<button class="tv-go" id="tv-go" type="button">'+svg(I.play)+'<span id="tv-go-t">Play</span></button>'+
      '<div class="tv-alt"><button type="button" id="tv-again" hidden>Start from the beginning</button><button type="button" id="tv-famon" hidden>Turn on Family lists</button><a id="tv-all" href="'+ROOT+'watch/" hidden>Choose another chapter</a><button type="button" id="tv-leave">Close</button></div>'+
    '</div>'+
    '<div class="tv-spin" id="tv-spin" hidden></div>'+
    '<div class="tv-toast" id="tv-toast" role="status"><span></span><button type="button" hidden></button></div>';
  d.body.appendChild(stage);
  // on the TV's page, the player plays what the Cast framework loads into the page's own audio element
  audio=RECV&&d.getElementById('cast-audio');
  if(!audio){ audio=d.createElement('audio'); audio.preload='auto'; stage.appendChild(audio); }
  if(RECV) stage.classList.add('tv-recv');
  ['cast','tag','cap','seek','ticks','cur','rem','play','back','fwd','prev','next','rate','fam','famon','words','full','close','cover','kick','title','msg','go','go-t','again','all','leave','spin','toast','nl','nr','ptitle','pverse']
    .forEach(function(k){ el[k]=d.getElementById('tv-'+k); });
  cap=el.cap; capBox=cap.firstChild; capIn=cap.lastChild; seek=el.seek; layers=stage.querySelectorAll('.tv-pic');

  // while casting, this audio stays silent and the TV's own state drives the screen (castPaused())
  audio.addEventListener('play',function(){ if(N.busy){ audio.pause(); return; } if(!S.ready||C.on)return; stage.classList.remove('tv-paused'); icons(); loop(); awake(true); poke(); });
  audio.addEventListener('pause',function(){ heard(); if(!S.ready||C.on||N.busy)return; stage.classList.add('tv-paused'); icons(); awake(false); if(!audio.ended){ savePos(true); poke(); } });
  audio.addEventListener('timeupdate',function(){ if(!S.ready||C.on)return; paint(); mark(); savePos(false); famCheck(); heard();
    if(!S.near&&isFinite(audio.duration)&&audio.duration-audio.currentTime<90){ S.near=S.serial; ahead(S.serial,true); } });
  audio.addEventListener('seeked',function(){ if(!S.ready)return; paint(); mark(); if(RECV) poke(); famCheck(); });
  audio.addEventListener('ratechange',posState);
  audio.addEventListener('ended',ended);
  audio.addEventListener('error',function(){ if(!S.open||RECV||C.on||!audio.getAttribute('src')||audio.src===SILENT||!S.me)return; if(!retry()&&S.id){ S.ready=false; fail('load'); } });

  el.cast.hidden=true; el.cast.onclick=castClick;
  el.play.onclick=toggle;
  el.back.onclick=function(){ nudge(-10); };
  el.fwd.onclick=function(){ nudge(10); };
  el.prev.onclick=function(){ var p=prevOf(); if(p) load(p.id,{play:true,t:0}); };
  el.next.onclick=function(){ if(S.next) load(S.next.id,{play:true,t:0}); };
  el.fam.onclick=famToggle;
  el.famon.onclick=function(){ put('familyLists',true); icons(); if(!S.ready)return; cover(null); play(); autoFull(); };
  el.rate.onclick=function(){ var r=RATES[(RATES.indexOf(rate())+1)%RATES.length]; put('tvRate',r); audio.defaultPlaybackRate=r; audio.playbackRate=r; paint(); icons(); };
  el.words.onclick=function(){ put('tvWords',!get('tvWords',true)); icons(); };
  el.full.onclick=function(){ if(fsEl()){ S.leaving=true; leaveFull(); } else goFull(port()); };
  el.close.onclick=close; el.leave.onclick=close;
  el.go.onclick=function(){
    if(S.cover==='error'){ load(S.id,{play:true}); return; }
    if(!S.ready)return;
    if(S.cover==='end') audio.currentTime=0;
    play(); autoFull();   // the voice first: asking for the full screen uses up the tap
  };
  el.again.onclick=function(){ if(!S.ready)return; jump(0); play(); autoFull(); };
  el.toast.lastChild.onclick=function(){ var f=S.toastDo; toast(null); if(f) f(); };

  seek.addEventListener('input',function(){ S.drag=true; paint(); mark(); poke(); });
  seek.addEventListener('change',function(){ var v=parseFloat(seek.value); S.drag=false; jump(v,1); });

  stage.addEventListener('pointerdown',function(e){ lastType=e.pointerType||'mouse'; },true);
  stage.addEventListener('touchstart',function(){ lastType='touch'; },{passive:true,capture:true});
  stage.addEventListener('mousemove',function(e){ if(e.clientX===mx&&e.clientY===my)return; mx=e.clientX; my=e.clientY; if(lastType!=='touch') poke(); });
  stage.addEventListener('click',function(e){
    var t=e.target;
    // (a button that has just redrawn its icon leaves the tap's target outside the page)
    if(!stage.contains(t)||t.closest('.tv-ctl')||t.closest('.tv-cover')||t.closest('.tv-toast')){ poke(); return; }
    if(!S.ready||S.cover)return;
    if(lastType==='touch'){
      // a tap brings the controls up or sends them away; a double tap at either side moves 10 seconds
      var now=Date.now(),x=e.clientX/stage.clientWidth,zone=x<0.34?-1:x>0.66?1:0,up=stage.classList.contains('tv-port');
      // upright, only the picture takes taps (the words and the controls under it are left alone)
      if(up&&e.clientY>layers[0].getBoundingClientRect().bottom)return;
      if(zone&&zone===tapZone&&now-tapAt<340){ tapAt=0; nudge(zone*10,true); if(!audio.paused&&!up) ui(false); return; }
      tapAt=now; tapZone=zone;
      if(up){ if(!zone) toggle(); return; }   // the controls always show there, so a tap in the middle plays or pauses
      if(S.ui&&!audio.paused) ui(false); else poke();
    }else{ toggle(); poke(); }
  });
  stage.addEventListener('dblclick',function(e){
    var t=e.target; if(lastType==='touch'||t.closest('.tv-ctl')||t.closest('.tv-cover')||t.closest('.tv-toast'))return;
    if(fsEl()){ S.leaving=true; leaveFull(); } else goFull(port());
  });
  if(!RECV) d.addEventListener('keydown',key,true);
  d.addEventListener('focusin',function(e){ if(S.open&&!stage.contains(e.target)) focusStage(); });
  ['fullscreenchange','webkitfullscreenchange'].forEach(function(ev){ d.addEventListener(ev,fsChange); });
  d.addEventListener('visibilitychange',function(){ if(!S.open)return; if(d.hidden) savePos(true); else if(!audio.paused) awake(true); });
  win.addEventListener('pagehide',function(){ if(S.open) savePos(true); });
  win.addEventListener('resize',function(){ if(S.open) layout(); });
  // turning the phone: sideways goes to the whole screen, upright comes back to the picture on top
  var so=screen.orientation;
  if(so&&so.addEventListener) so.addEventListener('change',turned); else win.addEventListener('orientationchange',turned);
  if(d.fonts&&d.fonts.addEventListener) d.fonts.addEventListener('loadingdone',function(){ if(S.open) fit(); });   // e.g. the Arabic font arriving after the first words
  castInit();
}
function focusStage(){ try{ stage.focus({preventScroll:true}); }catch(e){ stage.focus(); } }
function icons(){
  var paused=isPaused()||!S.ready,words=get('tvWords',true),full=!!fsEl();
  el.play.innerHTML=svg(paused?I.play:I.pause); label(el.play,paused?'Play':'Pause');
  el.words.innerHTML=svg(words?I.words:I.wordsOff); el.words.className=words?'':'tv-off'; label(el.words,words?'Hide the words':'Show the words');
  stage.classList.toggle('tv-nowords',!words);
  el.full.innerHTML=svg(full?I.small:I.full); label(el.full,full?'Leave full screen':'Full screen');
  el.rate.innerHTML=String(rate())+'&times;';
  var fam=!!(S.list&&S.list.some(function(c){ return c.family||c.familyAll; })),on=lists();
  el.fam.hidden=!fam||RECV; el.fam.className='tv-fam'+(on?'':' tv-off'); el.fam.textContent='Family lists'+(on?'':' off');
  label(el.fam,on?'Family lists play. Press to skip them':'Family lists are skipped. Press to hear them');
  el.prev.disabled=!prevOf(); el.next.disabled=!S.next;
  label(el.prev,S.prev?name(S.prev):'Chapter before'); label(el.next,S.next?name(S.next):'Next chapter');
  castIcon();
}
function label(b,t){ b.setAttribute('aria-label',t); b.title=t; }
function ui(on){
  S.ui=on; stage.classList.toggle('tv-ui',on); clearTimeout(idleT);
  if(!on){ stage.classList.add('tv-idle'); if(stage.contains(d.activeElement)&&d.activeElement!==stage) focusStage(); }
  else stage.classList.remove('tv-idle');
}
function poke(){
  if(!S.open)return;
  ui(true);
  if(S.ready&&!isPaused()) idleT=setTimeout(function(){ if(S.ready&&!isPaused()&&!S.drag&&!S.cover) ui(false); },3200);
}
function spin(on){ el.spin.hidden=!on; stage.classList.toggle('tv-busy',!!on); }
function toast(text,action,fn,ms){
  clearTimeout(toastT); var t=el.toast;
  if(!text){ t.classList.remove('tv-on'); S.toastDo=null; return; }
  t.firstChild.textContent=text; t.lastChild.hidden=!action; t.lastChild.textContent=action||''; S.toastDo=fn||null;
  t.classList.add('tv-on'); toastT=setTimeout(function(){ toast(null); },ms||7000);
}
function cover(kind,pos){
  S.cover=kind||null; el.cover.hidden=!kind; stage.classList.toggle('tv-covered',!!kind);
  if(!kind)return;
  var c=S.me,plain=S.ready&&!S.scenes.length,go='Play',msg='',kick='Watch',title=c?name(c):'Watch',again=false,all=false;
  var famon=false;
  if(kind==='start'&&wholeSkip(c)){
    msg='This chapter is a list of family names, so it is skipped. Turn on Family lists to watch it.'; famon=true;
  }else if(kind==='start'){
    if(pos>5){ go='Carry on from '+fmt(pos); again=true; }
    if(plain) msg='Pictures for this chapter are on the way. Until then it plays with its words alone.';
  }else if(kind==='end'){
    kick='End of '+name(c); title='You are all caught up'; msg='More chapters arrive every day.'; go='Play '+name(c)+' again'; all=!home();
  }else{
    go=kind==='error'?'Try again':'';
    msg=kind==='noaudio'?'This chapter has no recording yet. It will be added soon.':
        kind==='unknown'?'That chapter was not found.':'This chapter could not be loaded. Check your connection and try again.';
    all=!home();
  }
  el.kick.textContent=kick; el.title.textContent=title; el.msg.textContent=msg;
  el.go.hidden=!go; el['go-t'].textContent=go; el.again.hidden=!again; el.famon.hidden=!famon; el.all.hidden=!all; el.all.href=listPage(c);
  el.leave.textContent=d.getElementById('ch')?'Back to the chapter':home()?'Back to the list':'Close';
  ui(false); stage.classList.remove('tv-idle'); spin(false);
  if(stage.contains(d.activeElement)||d.activeElement===d.body) (go?el.go:el.leave).focus();
}
function fail(why){ S.ready=false; cover(why==='unknown'||why==='noaudio'?why:'error'); }

/* ---- loading a chapter ---- */
function load(id,o){
  var mine=++S.serial; o=o||{}; S.o=o; S.near=0; clearTimeout(S.waitT);
  if(S.ready) savePos(true);
  S.ready=false; S.id=id; S.drag=false; S.castMax=0; hush(); clearTimeout(S.famT); S.famNow=false; stage.classList.remove('tv-famplain');
  if(!RECV){ try{ audio.pause(); }catch(e){} }   // on the TV's page the Cast framework runs the audio
  S.scene=S.card=S.word=-1; S.verse=-2; cap.classList.add('tv-out'); cover(null); toast(null); spin(true);
  stage.classList.add('tv-paused'); ui(false); stage.classList.remove('tv-idle');
  manifest(id).then(function(m){
    var i=-1,k; for(k=0;k<m.length;k++) if(m[k].id===id){ i=k; break; }
    S.me=i<0?null:m[i]; S.prev=S.next=null; S.list=m;
    if(!S.me) throw new Error('unknown');
    // the chapter before and the next one that have a recording, with or without pictures
    for(k=i-1;k>=0;k--) if(m[k].audio){ S.prev=m[k]; break; }
    for(k=i+1;k<m.length;k++) if(m[k].audio){ S.next=m[k]; break; }
    el.tag.innerHTML=esc(name(S.me)); el.ptitle.textContent=name(S.me); el.pverse.textContent=''; icons();
    if(!S.me.audio) throw new Error('noaudio');
    return bundle(S.me);
  }).then(function(b){ if(mine===S.serial) setup(b,o,mine); })
  .catch(function(e){ if(mine!==S.serial)return; var why=e&&e.message; if(why!=='unknown'&&why!=='noaudio'&&retry())return; fail(why); });
}
function setup(b,o,mine){
  var text=b.text,m,last=0,c=S.me;
  S.words=[]; S.seps=[]; WORD.lastIndex=0;
  while((m=WORD.exec(text))){ S.seps.push(text.slice(last,m.index)); S.words.push(m[0]); last=m.index+m[0].length; }
  // a scene with no picture (a surah whose later parts are not pictured yet) shows the quiet background there
  S.scenes=(b.tv.scenes||[]).map(function(s){ return {w:s.w,img:s.img?ROOT+s.img:''}; }); S.verses=b.tv.verses||[];
  S.rtl=c.lang==='ar'; S.modern=S.rtl&&c.script==='modern'; S.brk={};
  (b.tv.breaks||[]).forEach(function(k){ S.brk[k]=1; });   // the modern words a pause sign follows (it is not shown)
  stage.classList.toggle('tv-noimg',!S.scenes.length||!S.scenes[0].img); stage.classList.toggle('tv-rtl',S.rtl); stage.classList.toggle('tv-modern',S.modern);
  if(!S.scenes.length){ layers[0].classList.remove('tv-on'); layers[1].classList.remove('tv-on'); }
  function go(){
    audio.removeEventListener('loadedmetadata',go); audio.removeEventListener('durationchange',check); clearTimeout(S.waitT);
    if(mine!==S.serial)return;
    var dur=audio.duration,sync=b.sync;
    S.T=(sync&&sync.t&&sync.t.length===S.words.length)?sync.t.map(function(x){return x/100}):spread(dur);
    makeCards(); S.scenes.forEach(function(s){ s.at=s.w>0?Math.max(0,S.T[s.w]-0.35):0; });
    var h='',k,at=S.scenes.map(function(s){ return s.at; });
    if(!at.length&&b.tv.sections) at=b.tv.sections.map(function(s){ return S.T[s[0]]; });   // no pictures: where each section starts
    for(k=1;k<at.length;k++) if(isFinite(at[k])) h+='<i style="left:'+(at[k]/dur*100).toFixed(2)+'%"></i>'; el.ticks.innerHTML=h;
    if(RECV){   // the TV's page: the Cast framework has the recording playing already
      S.ready=true; S.ended=false; seek.max=Math.floor(dur); spin(false); icons(); paint(); mark();
      stage.classList.toggle('tv-paused',audio.paused); if(!audio.paused) loop(); else poke();
      return;
    }
    var pos=o.t!=null?o.t:(o.auto?0:(get('listenPos',{})[c.id]||0)),back=false;
    if(C.on){   // casting: the TV plays it and the phone follows
      if(o.t==null&&C.id===c.id) pos=castNow();
      if(pos>0&&pos<dur-1) audio.currentTime=pos;
      S.ready=true; S.ended=false; seek.max=Math.floor(dur); spin(false); icons(); paint(); mark(); posState();
      put('listenAt',c.id); media();
      if(C.id!==c.id&&(o.play||o.auto)) castLoad(c,pos>5&&pos<dur-8?pos:0);
      else if(C.id!==c.id) cover('start',pos);
      castPaused(); return;
    }
    if(pos>5&&pos<dur-8){ audio.currentTime=pos; back=o.t==null; } else pos=0;
    S.ready=true; S.ended=false; seek.max=Math.floor(dur); spin(false); icons(); paint(); mark(); posState();
    put('listenAt',c.id); media();
    if(o.play){
      play();
      if(back) toast('Carrying on from '+fmt(pos)+'.','Start from the beginning',function(){ jump(0); });
    }else cover('start',pos);
    // have the next chapter ready, so it follows without a gap
    // (its recording, words and first pictures; near the end, a recording whose download fell back to the
    // site is fetched again)
    if(!RECV) setTimeout(function(){ ahead(mine,false); },5000);
  }
  function check(){ if(audio.readyState>=1&&isFinite(audio.duration)&&(!c.duration||Math.abs(audio.duration-c.duration)<4)) go(); }
  if(RECV){
    // the Cast framework loads the recording itself: wait until the audio element has this one's
    audio.addEventListener('loadedmetadata',check); audio.addEventListener('durationchange',check);
    S.waitT=setTimeout(function(){ if(audio.readyState>=1) go(); else audio.addEventListener('loadedmetadata',go); },5000);
    check(); return;
  }
  audio.addEventListener('loadedmetadata',go);
  // a recording that has not even started loading after a while is tried again
  S.waitT=setTimeout(function(){ if(mine===S.serial&&!S.ready){ audio.removeEventListener('loadedmetadata',go); if(!retry()) fail('load'); } },c.stream?30000:20000);
  audio.src=b.src; audio.defaultPlaybackRate=rate(); audio.playbackRate=rate(); audio.load();
}
function ahead(mine,again){
  if(mine!==S.serial||!S.next||RECV)return; var nx=S.next;
  function pics(n){ (n.tv.scenes||[]).slice(0,again?3:1).forEach(function(s){ if(s.img) (new Image()).src=ROOT+s.img; }); }
  bundle(nx).then(function(n){
    if(again&&!nx.stream&&n.src.indexOf('blob:')!==0){ forget(nx); bundle(nx).then(pics,noop); return; }
    pics(n);
  },noop);
}
function spread(dur){   // no measured timings: spread the words evenly by their length
  var total=0,run=0,out=[],k; for(k=0;k<S.words.length;k++) total+=S.words[k].length+2;
  for(k=0;k<S.words.length;k++){ out.push(dur*run/total); run+=S.words[k].length+2; } return out;
}
function makeCards(){
  // A card is what is on screen at once: a sentence, or a phrase of a long one. A new picture always starts a new card.
  var words=S.words,seps=S.seps,starts={},cards=[],from=0,len=0,k;
  S.scenes.forEach(function(s){ starts[s.w]=1; }); S.verses.forEach(function(v){ if(!starts[v[1]]) starts[v[1]]=2; });
  function cut(to){ if(to>from){ cards.push({a:from,b:to}); from=to; len=0; } }
  if(S.rtl){
    // Arabic: a new card at every verse; a long verse is cut after a pause mark, or else after about a line
    for(k=0;k<words.length;k++){
      if(starts[k]) cut(k);
      len+=words[k].length+1;
      if((len>=46&&(/[\u06d6-\u06dc]$/.test(words[k])||S.brk[k]))||len>=110) cut(k+1);
    }
    cut(words.length);
    S.cards=cards; return;
  }
  for(k=0;k<words.length;k++){
    if(starts[k]===1) cut(k);
    else if(starts[k]===2&&len>=34) cut(k);
    var w=words[k],dash=/[—–]/.test(seps[k+1]||''); len+=w.length+1;
    if(/[.?!]["'”’)]*$/.test(w)) cut(k+1);
    else if(len>=40&&(/[,;:]["'”’)]*$/.test(w)||dash)) cut(k+1);
    else if(len>=84) cut(k+1);
  }
  cut(words.length);
  // a card of one or two words joins the one before it, unless a picture starts there
  for(k=cards.length-1;k>0;k--){ var c=cards[k],p=cards[k-1];
    if(c.b-c.a<3&&starts[c.a]!==1&&textOf(p.a,c.b).length<=96){ p.b=c.b; cards.splice(k,1); } }
  S.cards=cards;
}
function textOf(a,b){ var s='',k; for(k=a;k<b;k++) s+=(k>a?S.seps[k]:'')+S.words[k]; return s; }

/* ---- drawing ---- */
function find(arr,t,key){ var lo=0,hi=arr.length-1,k=-1; while(lo<=hi){ var mid=(lo+hi)>>1,v=key==null?arr[mid]:arr[mid][key]; if(v<=t){k=mid;lo=mid+1}else hi=mid-1 } return k; }
function preload(i){ var s=S.scenes[i]; if(s&&s.img&&!s.pre){ s.pre=new Image(); s.pre.src=s.img; } }
function show(i){
  if(i===S.scene||!S.scenes[i])return; S.scene=i; preload(i+1);
  var s=S.scenes[i],lay=layers[S.top^1],img=lay.firstChild,end=S.scenes[i+1]?S.scenes[i+1].at:audio.duration,mine=S.serial;
  if(!s.img){ stage.classList.add('tv-noimg'); layers[0].classList.remove('tv-on'); layers[1].classList.remove('tv-on'); return; }
  function up(){
    if(S.scene!==i||mine!==S.serial)return;
    stage.classList.remove('tv-noimg');
    img.style.animationName='none'; void img.offsetWidth;
    img.style.animationDuration=Math.max(8,(end-s.at)/audio.playbackRate+3)+'s'; img.style.animationName='tvkb'+(i%4);
    lay.classList.add('tv-on'); layers[S.top].classList.remove('tv-on'); S.top^=1;
  }
  img.onload=img.onerror=null; img.src=s.img;
  if(img.decode) img.decode().then(up,function(){ if(img.complete&&img.naturalWidth) up(); });   // a picture that will not load: the one before it stays
  else if(img.complete) up(); else img.onload=up;
}
function card(i){
  if(i===S.card)return; S.card=i; S.word=-1;
  if(i<0){ cap.classList.add('tv-out'); return; }
  var c=S.cards[i],h='',k;
  for(k=c.a;k<c.b;k++){
    // only the words: the verse is named in the top-left corner (Obay, 2026-11-23)
    h+=(k>c.a?esc(S.seps[k]):'')+'<span class="tv-w">'+esc(S.words[k])+'</span>';
  }
  if(c.b<S.words.length&&/[—–]/.test(S.seps[c.b])) h+='—';
  capIn.innerHTML=h; cap.classList.remove('tv-out'); fit();
}
function fit(){
  // the dark box hugs the lines of words: as wide as the longest line, as tall as the lines, and no bigger
  if(!capBox)return;
  capIn.style.fontSize='';
  if(stage.classList.contains('tv-port')){
    // upright: a long phrase is made a little smaller, so it fits the room between the picture and the controls
    var room=cap.clientHeight,sz=parseFloat(win.getComputedStyle(capIn).fontSize)||20,n=0;
    while(room&&capIn.offsetHeight>room&&n++<8){ sz*=0.9; capIn.style.fontSize=sz+'px'; }
    return;
  }
  var r=d.createRange(),rs,c=cap.getBoundingClientRect(),l=1e9,t=1e9,rt=-1e9,b=-1e9,k,f=parseFloat(win.getComputedStyle(cap).fontSize)||16;
  r.selectNodeContents(capIn); rs=r.getClientRects();
  for(k=0;k<rs.length;k++){ if(!rs[k].width)continue; l=Math.min(l,rs[k].left); rt=Math.max(rt,rs[k].right); t=Math.min(t,rs[k].top); b=Math.max(b,rs[k].bottom); }
  var bs=capBox.style; if(rt<l){ bs.width=bs.height='0'; return; }
  bs.left=(l-c.left-.6*f)+'px'; bs.top=(t-c.top-.22*f)+'px'; bs.width=(rt-l+1.2*f)+'px'; bs.height=(b-t+.52*f)+'px';
}
function mark(){
  if(!S.ready||N.busy)return;   // while a notice is said, its words stay on the screen
  var t=S.drag?parseFloat(seek.value):clock(),T=S.T,cards=S.cards,k;
  var w=find(T,t+LEAD),ci=0,fp=famPlain(w);
  if(fp!==S.famNow){   // with Family lists on, their verses show the words on the quiet background, without pictures
    S.famNow=fp; stage.classList.toggle('tv-famplain',fp); S.scene=-1;
    if(fp){ stage.classList.add('tv-noimg'); layers[0].classList.remove('tv-on'); layers[1].classList.remove('tv-on'); }
    else if(!S.scenes.length||!S.scenes[0].img) stage.classList.add('tv-noimg');
    fit();
  }
  if(S.scenes.length&&!fp){ var s=find(S.scenes,t,'at'); show(s<0?0:s); }
  if(w>=0){
    for(ci=Math.max(S.card,0);ci<cards.length;ci++) if(w<cards[ci].b)break;
    if(ci>=cards.length||w<cards[ci].a){ for(ci=0;ci<cards.length-1;ci++) if(w<cards[ci].b)break; }
  }
  // bring the next card up just before its first word, so the eye is ready for it
  if(cards[ci+1]&&T[cards[ci+1].a]-t<0.18) ci++;
  if(!cards.length)return;
  card(ci);
  if(w!==S.word){ var sp=capIn.querySelectorAll('.tv-w'),a=cards[ci].a; for(k=0;k<sp.length;k++) sp[k].className=a+k<=w?'tv-w tv-on':'tv-w'; S.word=w; }
  var v=find(S.verses,w<0?0:w,1);
  if(v!==S.verse){ S.verse=v; el.tag.innerHTML=esc(name(S.me))+(v>=0?'<span>verse '+S.verses[v][0]+'</span>':''); el.pverse.textContent=v>=0&&S.verses[v][0]>0?'verse '+S.verses[v][0]:''; }
}
function paint(){
  var dur=isFinite(audio.duration)?audio.duration:0,t=S.drag?parseFloat(seek.value):(clock()||0);
  if(!S.drag) seek.value=t;
  seek.style.setProperty('--p',(dur?Math.min(100,t/dur*100):0)+'%');
  el.cur.textContent=fmt(t); el.rem.textContent='-'+fmt((dur-t)/(audio.playbackRate||1));
}
function loop(){ if(raf)return; raf=requestAnimationFrame(function step(){ raf=0; if(!S.open)return; mark(); if(C.on) paint(); famCheck(); if(!isPaused()) raf=requestAnimationFrame(step); }); }
function clock(){ return C.on&&C.id===S.id?Math.min(castNow(),isFinite(audio.duration)?audio.duration:1e9):audio.currentTime; }
function isPaused(){ return C.on?(C.id!==S.id||C.paused):audio.paused; }

/* ---- Story only: the family lists (Obay, 2026-11-28) ---- */
function lists(){ return !!get('familyLists',false); }   // true: the family lists play too (shared with the Listen page)
function wholeSkip(c){ return !!(c&&c.familyAll&&!lists()&&!RECV); }
function famOf(){ return !RECV&&S.me&&S.me.family&&!lists()?S.me.family:null; }
function inFam(t){ var f=famOf(),k; if(!f)return null;
  for(k=0;k<f.length;k++){ var r=f[k]; if(r.t&&t>=r.t[0]&&(r.t[1]==null||t<r.t[1]-0.25)) return r; } return null; }
function famPlain(w){   // with Family lists on, their verses show the words on the quiet background
  var f=S.me&&S.me.family,k; if(!f||!lists()||w<0)return false;
  for(k=0;k<f.length;k++) if(w>=f[k].w[0]&&w<f[k].w[1]) return true; return false;
}
function prevOf(){   // the chapter before, past any that is only a family list
  var m=S.list||[],k=m.indexOf(S.me); if(k<0)return S.prev;
  for(k--;k>=0;k--) if(m[k].audio&&!wholeSkip(m[k])) return m[k]; return null;
}
function unlock(){   // inside a tap: lets the notice play later, with the screen off
  if(N.unlocked||N.busy||RECV)return; N.unlocked=true;
  try{ N.el=N.el||new Audio(); N.el.src=SILENT; var p=N.el.play(); if(p&&p.catch) p.catch(noop); }catch(e){}
}
function say(item,then){
  // the notice in the chapters' own voice, else the phone's own voice; never more than 9 seconds
  var mine=++N.n,fin=false,spoke=false,syn=win.speechSynthesis; N.busy=true; clearTimeout(N.t);
  function end(){ if(fin||mine!==N.n)return; fin=true; clearTimeout(N.t); N.busy=false; then(); }
  function speak(){
    if(spoke||fin||mine!==N.n)return; spoke=true;
    if(!syn||!win.SpeechSynthesisUtterance){ N.t=setTimeout(end,600); return; }
    try{ syn.cancel(); var u=new win.SpeechSynthesisUtterance(item.say); u.rate=Math.min(rate(),1.5); u.onend=u.onerror=end; syn.speak(u); }catch(e){ end(); }
  }
  N.t=setTimeout(end,9000);
  if(item.clip){
    var a=N.el=N.el||new Audio(); a.onended=end; a.onerror=speak; a.src=ROOT+item.clip; a.playbackRate=rate();
    try{ var p=a.play(); if(p&&p.catch) p.catch(speak); }catch(e){ speak(); }
  }else speak();
}
function hush(){ var was=N.busy; N.n++; N.busy=false; clearTimeout(N.t); if(N.el){ try{ N.el.pause(); }catch(e){} }
  if(was&&win.speechSynthesis){ try{ win.speechSynthesis.cancel(); }catch(e){} } }
function notice(text){   // the notice's words where the chapter's words go
  S.card=-2; S.word=-1; capIn.innerHTML=esc(text); cap.classList.remove('tv-out'); fit();
}
function famHint(){
  if(get('familyHint',false))return; put('familyHint',true);
  toast('Family lists are skipped.','Turn on',function(){ famToggle(); },9000);
}
function famCheck(){   // at a family list, say so and go on after it (from timeupdate, the frame loop and its own timer)
  clearTimeout(S.famT);
  if(!S.open||!S.ready||N.busy||S.drag||isPaused())return;
  var t=clock(),r=inFam(t),f=famOf(),k;
  if(r){ skipOver(r); return; }
  if(f) for(k=0;k<f.length;k++) if(f[k].t&&f[k].t[0]>t){ S.famT=setTimeout(famCheck,Math.max(20,(f[k].t[0]-t)/(C.on?1:audio.playbackRate||1)*1000)); break; }
}
function skipOver(r){
  var mine=S.serial,to=r.t[1];
  function on(){
    if(mine!==S.serial||!S.ready)return;
    if(to==null||to>=audio.duration-0.3){ if(C.on){ if(S.next) load(S.next.id,{play:true,auto:true}); } else ended(); return; }
    jump(to); if(!C.on){ var p=audio.play(); if(p&&p.catch) p.catch(function(){ cover('start',audio.currentTime); }); }
  }
  if(C.on){ toast(r.say,null,null,4000); on(); return; }   // the TV cannot say it: it just moves on
  N.to=to; N.from=r.t[0]; N.whole=false;
  audio.pause(); notice(r.say); famHint();
  say(r,on);
}
function skipWhole(){   // a chapter that is a family list from start to end: said, and on to the next
  var c=S.me,mine=S.serial;
  function next(){ if(mine!==S.serial)return; N.whole=false; if(S.next) load(S.next.id,{play:true,auto:true}); else { awake(false); cover('end'); } }
  if(C.on){ toast(c.familyAll.say,null,null,4000); next(); return; }
  N.whole=true; N.to=null; N.from=0;
  stage.classList.remove('tv-paused'); stage.classList.add('tv-noimg'); layers[0].classList.remove('tv-on'); layers[1].classList.remove('tv-on');
  el.pverse.textContent='A list of family names'; notice(c.familyAll.say); famHint(); awake(true);
  say(c.familyAll,next);
}
function noticeStop(){   // paused while a notice is said: stop there, just after the family list
  var whole=N.whole; hush(); N.whole=false;
  stage.classList.add('tv-paused'); icons(); poke();
  if(whole){ cover('start',0); return; }
  if(N.to!=null&&isFinite(audio.duration)&&N.to<audio.duration-0.3) audio.currentTime=N.to;
  S.card=-1; mark(); paint(); savePos(true);
}
function famToggle(){
  put('familyLists',!lists()); icons();
  toast(lists()?'Family lists on: every verse plays.':'Family lists off: they are skipped.',null,null,3000);
  if(!S.ready)return;
  if(lists()&&N.busy){   // turned on while a notice is said: play what it was skipping
    var whole=N.whole,from=N.from; hush(); N.whole=false;
    if(whole){ load(S.id,{play:true,t:0}); return; }
    audio.currentTime=from; S.card=-1; mark(); play(); return;
  }
  if(S.cover==='start'&&S.me&&S.me.familyAll) cover('start',0);
  S.card=-1; mark(); famCheck();
}

/* ---- playing ---- */
function play(){
  if(!S.ready)return; S.ended=false; cover(null); unlock();
  if(N.busy)return;
  if(wholeSkip(S.me)){ skipWhole(); return; }
  if(C.on){ if(C.id!==S.me.id) castLoad(S.me,clock()); else if(C.paused) castDo('playOrPause'); return; }
  audio.playbackRate=rate();
  var p=audio.play();
  if(p&&p.then) p.then(function(){
    // once in this browser: how to get the whole-screen picture from the upright one
    if(!get('tvHint',false)&&!fsEl()&&port()&&coarse()&&!el.toast.classList.contains('tv-on')){
      put('tvHint',true); toast('Turn your phone sideways for the full screen.',null,null,5000); }
  },function(){ if(S.ready&&audio.paused) cover('start',audio.currentTime); });   // the browser wants a tap first
}
function pause(){ if(N.busy){ noticeStop(); return; } if(C.on){ if(C.id===S.id&&!C.paused) castDo('playOrPause'); } else audio.pause(); }
function toggle(){ if(!S.ready)return; if(N.busy){ noticeStop(); return; } if(isPaused()) play(); else pause(); }
function jump(t,dir){
  if(!S.ready)return; if(N.busy) noticeStop(); t=Math.max(0,Math.min(audio.duration-0.2,t));
  var r=inFam(t);   // over a family list, not into it: back to just before it, or on to just after it
  if(r&&dir) t=dir<0?Math.max(0,r.t[0]-5):(r.t[1]==null?audio.duration-0.2:r.t[1]);
  if(C.on&&C.id===S.id){ C.t0=t; C.at=Date.now(); try{ C.player.currentTime=t; C.ctl.seek(); }catch(e){} }
  else audio.currentTime=t;
  paint(); mark(); posState(); savePos(true);
}
function nudge(by,flash){
  if(!S.ready)return; jump(clock()+by,by);
  if(flash){ var n=by<0?el.nl:el.nr; n.classList.add('tv-on'); clearTimeout(nudgeT); nudgeT=setTimeout(function(){ el.nl.classList.remove('tv-on'); el.nr.classList.remove('tv-on'); },450); }
}
function ended(){
  if(!S.ready)return; S.ended=true;
  if(RECV){   // the TV goes on to the next in its list by itself; at the end of the list, the closing card
    var mine=S.serial; setTimeout(function(){ if(mine===S.serial&&S.ended&&audio.paused) cover('end'); },5000); return; }
  logged(false);
  var done=get('listenDone',{}),pos=get('listenPos',{}); done[S.me.id]=1; delete pos[S.me.id]; put('listenDone',done); put('listenPos',pos);
  if(S.next){ load(S.next.id,{play:true,auto:true}); return; }
  awake(false); cover('end');
}
/* the listening log (scripts/history.js): a chapter played to its end, with when and how */
function heard(){ if(win.PlayLog&&S.ready&&S.me&&!RECV&&!C.on) win.PlayLog.tick(S.me.id,audio.currentTime,!audio.paused); }
function logged(tv){
  if(!win.PlayLog||!S.me||RECV)return;
  var dur=isFinite(audio.duration)?audio.duration:(S.me.duration||0),f=famOf(),skipped=0;
  if(f) f.forEach(function(r){ if(r.t) skipped+=Math.max(0,(r.t[1]==null?dur:r.t[1])-r.t[0]); });
  // on a TV this phone does not hear it: the TV reaching the end of it is enough (castMedia())
  win.PlayLog.done({id:S.me.id,label:name(S.me),url:S.me.url,how:'watch',dur:dur,skipped:skipped,tv:tv,force:tv});
}
function savePos(force){
  if(!S.ready||!S.me)return; var now=Date.now(); if(!force&&now-S.saved<4000)return; S.saved=now;
  if(RECV)return;
  var pos=get('listenPos',{}),id=S.me.id,t=clock();
  if(t>3&&(!audio.duration||t<audio.duration-3)) pos[id]=Math.floor(t); else delete pos[id];
  put('listenPos',pos);
  // the one place the site reopens to (see scripts/read.js), and the Watch page's "Keep watching"
  var spot={mode:'tv',id:id,url:S.me.url,label:name(S.me),t:pos[id]||0,at:now};
  put('lastSpot',spot); put('tvLast',spot);
}
function awake(on){
  if(!('wakeLock' in navigator))return;
  if(on){ if(!wake&&!d.hidden) navigator.wakeLock.request('screen').then(function(w){ wake=w; w.addEventListener('release',function(){ if(wake===w) wake=null; }); if(!S.open||audio.paused) w.release(); }).catch(noop); }
  else if(wake){ var w=wake; wake=null; w.release().catch(noop); }
}
function posState(){
  if(!S.ready||!('mediaSession' in navigator)||!navigator.mediaSession.setPositionState||!isFinite(audio.duration))return;
  try{ navigator.mediaSession.setPositionState({duration:audio.duration,playbackRate:C.on?1:audio.playbackRate,position:Math.min(clock(),audio.duration)}); }catch(e){}
}
function media(){
  if(!('mediaSession' in navigator))return;
  try{ navigator.mediaSession.metadata=new MediaMetadata({title:name(S.me),artist:SITE,album:'Watch',
    artwork:S.me.poster?[{src:ROOT+S.me.poster,sizes:'640x362',type:'image/jpeg'}]:[]}); }catch(e){}
}
function hooks(on){
  // The lock screen's buttons. Listen + Read sets its own again whenever it starts.
  if(!('mediaSession' in navigator))return;
  var set=function(a,f){ try{ navigator.mediaSession.setActionHandler(a,on?f:null); }catch(e){} };
  set('play',play); set('pause',pause);
  set('seekbackward',function(){ nudge(-10); }); set('seekforward',function(){ nudge(10); });
  set('seekto',function(x){ if(x&&isFinite(x.seekTime)) jump(x.seekTime); });
  set('previoustrack',function(){ var p=prevOf(); if(p) load(p.id,{play:true,t:0}); });
  set('nexttrack',function(){ if(S.next) load(S.next.id,{play:true,t:0}); });
}

/* ---- casting to a TV (Google Cast, in Chrome) ---- */
function castInit(){
  // Chrome only (on a phone or a computer); elsewhere the button never shows. Google's script is loaded once.
  if(RECV||C.tried)return; C.tried=true;
  if(!win.chrome||/iPhone|iPad|iPod/.test(navigator.userAgent||''))return;
  if(win.cast&&win.cast.framework){ castReady(); return; }
  var before=win.__onGCastApiAvailable;
  win.__onGCastApiAvailable=function(ok){ if(before){ try{ before(ok); }catch(e){} } if(ok) castReady(); };
  var sc=d.createElement('script'); sc.async=true; sc.src='https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
  d.head.appendChild(sc);
}
function castReady(){
  if(C.ctx)return;
  try{
    var f=win.cast.framework,ctx=f.CastContext.getInstance(),R=f.RemotePlayerEventType;
    ctx.setOptions({receiverApplicationId:CAST_APP||win.chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,
                    autoJoinPolicy:win.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED});
    C.ctx=ctx; C.f=f; C.player=new f.RemotePlayer(); C.ctl=new f.RemotePlayerController(C.player);
    ctx.addEventListener(f.CastContextEventType.CAST_STATE_CHANGED,castIcon);
    C.ctl.addEventListener(R.IS_CONNECTED_CHANGED,castConn);
    C.ctl.addEventListener(R.CURRENT_TIME_CHANGED,function(){ castTime(); if(C.on&&S.open&&S.ready){ paint(); mark(); } });
    C.ctl.addEventListener(R.IS_PAUSED_CHANGED,castPaused);
    C.ctl.addEventListener(R.PLAYER_STATE_CHANGED,castPaused);
    C.ctl.addEventListener(R.MEDIA_INFO_CHANGED,castMedia);
    castIcon(); castConn();
  }catch(e){ C.ctx=null; }
}
function castIcon(){
  // the button shows only while a TV is there to cast to; filled in while casting, as on video sites
  if(!stage||!el.cast)return;
  var st=C.ctx?C.ctx.getCastState():'',CS=C.f&&C.f.CastState||{};
  el.cast.hidden=!C.ctx||!st||st===CS.NO_DEVICES_AVAILABLE;
  el.cast.innerHTML=svg(C.on?I.casting:I.cast);
  el.cast.className=C.on?'tv-cast-on':st===CS.CONNECTING?'tv-cast-wait':'';
  label(el.cast,C.on?'Playing on '+(C.name||'the TV'):'Play on a TV');
}
function castClick(){
  if(!C.ctx)return; poke();
  if(C.on){ toast('Playing on '+(C.name||'the TV')+'.','Stop casting',function(){ try{ C.ctx.endCurrentSession(true); }catch(e){} },8000); return; }
  C.asked=Date.now();
  // Chrome's own list of the TVs on this Wi-Fi
  try{ var p=C.ctx.requestSession(); if(p&&p.then) p.then(noop,function(){ C.asked=0; }); }catch(e){ C.asked=0; }
}
function castTime(){ if(!C.player)return; C.t0=C.player.currentTime||0; C.at=Date.now(); if(C.id&&C.id===S.id) S.castMax=Math.max(S.castMax||0,C.t0); }
function castNow(){ var t=C.t0+(C.run?(Date.now()-C.at)/1000:0); return t<0?0:t; }
function castId(){
  // which of this site's chapters the TV is playing: from the details sent with it, else from its address
  var mi=C.player&&C.player.mediaInfo; if(!mi)return null;
  var cd=mi.customData||{},u=mi.contentUrl||mi.contentId||'',k;
  if(cd.id&&(!cd.root||cd.root===ROOT)) return cd.id;
  if(cd.id) return null;   // the other site's
  for(k=0;S.list&&k<S.list.length;k++) if(S.list[k].audio&&ROOT+S.list[k].audio===u) return S.list[k].id;
  return null;
}
function castConn(){
  var on=!!(C.player&&C.player.isConnected);
  if(on===C.on){ castIcon(); return; }
  C.on=on;
  if(stage) stage.classList.toggle('tv-casting',on);
  if(on){
    try{ var se=C.ctx.getCurrentSession(),dv=se&&se.getCastDevice(); C.name=dv&&dv.friendlyName||''; }catch(e){ C.name=''; }
    C.id=castId(); castTime(); C.paused=!!C.player.isPaused; C.run=C.player.playerState==='PLAYING';
    try{ audio.pause(); }catch(e){}
    if(S.open){
      // the button just pressed: this one goes to the TV, from where it is; already casting: follow the TV
      var asked=C.asked&&Date.now()-C.asked<120000; C.asked=0;
      if(C.id&&C.id!==S.id) load(C.id,{follow:true});
      else if(!C.id&&asked&&S.ready) castLoad(S.me,audio.currentTime);
      toast('Playing on '+(C.name||'the TV')+'. This screen is the remote now.',null,null,5000);
    }
  }else{
    // back on this screen, at the place the TV had reached, paused
    var t=castNow(),same=C.id===S.id; C.id=null; C.run=false;
    if(S.open&&S.ready){
      if(same&&t>0) audio.currentTime=Math.min(t,audio.duration-0.2);
      stage.classList.add('tv-paused'); paint(); mark(); poke();
      toast('Stopped casting.',null,null,3500);
    }
  }
  icons();
}
function castPaused(){
  if(!C.player||!C.on)return;
  castTime(); C.paused=!!C.player.isPaused; C.run=C.player.playerState==='PLAYING';
  if(!S.open||!S.ready)return;
  stage.classList.toggle('tv-paused',isPaused()); icons(); paint(); mark();
  if(!isPaused()) loop(); poke();
}
function castMedia(){
  if(!C.player||!C.on)return;
  var id=castId();
  // just sent: the TV still names the one before until the new one has loaded
  if(C.want&&id){ if(id===C.want) C.want=null; else if(Date.now()-C.sent<6000)return; }
  // the TV went on by itself from this one to the next after reaching its end: it was watched (the listening log)
  if(S.open&&S.ready&&S.me&&id&&id!==S.id&&S.next&&id===S.next.id&&isFinite(audio.duration)&&(S.castMax||0)>=audio.duration-20) logged(true);
  C.id=id; castTime();
  if(!S.open)return;
  if(id&&id!==S.id) load(id,{follow:true});   // the TV went on to the next one
  else castPaused();
}
function castLoad(c,t){
  // the TV gets this one and the ones after it, so it carries on by itself as Watch does here
  var se=C.ctx&&C.ctx.getCurrentSession(),m=S.list||[],i=m.indexOf(c),items=[],k,q,ch=win.chrome.cast;
  if(!se)return;
  if(i<0) m=[c],i=0;
  for(k=i;k<m.length&&items.length<25;k++){
    q=m[k]; if(!q.audio||(k>i&&wholeSkip(q)))continue;
    var mi=new ch.media.MediaInfo(ROOT+q.audio,'audio/mpeg'),md=new ch.media.GenericMediaMetadata();
    mi.contentUrl=ROOT+q.audio; mi.streamType=ch.media.StreamType.BUFFERED; if(q.duration) mi.duration=q.duration;
    md.title=name(q); md.subtitle=SITE; md.images=q.poster?[new ch.Image(ROOT+q.poster)]:[];
    mi.metadata=md; mi.customData={id:q.id,root:ROOT,script:q.script||null};
    var it=new ch.media.QueueItem(mi); it.autoplay=true; it.preloadTime=20;
    if(!items.length&&t>1) it.startTime=t;
    items.push(it);
  }
  if(!items.length)return;
  C.want=c.id; C.sent=Date.now(); C.id=c.id; C.t0=t||0; C.at=Date.now(); C.paused=false; C.run=false;
  stage.classList.remove('tv-paused'); icons(); spin(true);
  function done(){ spin(false); }
  function failed(){ spin(false); C.id=castId(); toast('The TV could not play this. Try again.',null,null,6000); icons(); }
  try{
    var req=new ch.media.QueueLoadRequest(items); req.startIndex=0;
    se.getSessionObj().queueLoad(req,done,failed);
  }catch(e){
    try{ var lr=new ch.media.LoadRequest(items[0].media); lr.currentTime=items[0].startTime||0; lr.autoplay=true;
      se.loadMedia(lr).then(done,failed); }catch(x){ failed(); }
  }
}
function castDo(what){ try{ C.ctl[what](); }catch(e){} }

/* ---- full screen ---- */
function fsEl(){ return d.fullscreenElement||d.webkitFullscreenElement||null; }
function port(){ return win.innerHeight>win.innerWidth; }   // taller than wide: a phone held upright
function layout(){ if(!stage)return; stage.classList.toggle('tv-port',port()); fit(); }
function goFull(turn){
  // turn: from an upright phone, also turn the screen sideways (the pictures are wide). It stays that way until
  // the full screen is left (the button, or the phone's back gesture), which brings back the upright view.
  var req=stage.requestFullscreen||stage.webkitRequestFullscreen; if(!req||fsEl()||S.asking)return;
  S.asking=true; S.locked=false;
  function done(){ S.asking=false; }
  function lock(){ done(); if(!turn)return; try{ var o=screen.orientation; if(o&&o.lock) o.lock('landscape').then(function(){ S.locked=!!fsEl(); },noop); }catch(e){} }
  try{ var p=req.call(stage,{navigationUI:'hide'}); if(p&&p.then) p.then(lock,done); else lock(); }catch(e){ done(); }
}
function autoFull(){ if(!(coarse()&&port())) goFull(false); }   // starting to play: the whole screen, unless the phone is upright
function turned(){
  // Chrome lets a page take the full screen as the phone is turned, with no tap, as video players do
  if(!S.open||!coarse())return;
  var o=screen.orientation,t=o&&o.type||'',side=t?t.indexOf('landscape')===0:Math.abs(win.orientation||0)===90;
  if(side) goFull(false);
  else if(fsEl()&&!S.locked){ S.leaving=true; leaveFull(); }
  setTimeout(layout,250);
}
function leaveFull(){ var x=d.exitFullscreen||d.webkitExitFullscreen; if(x&&fsEl()){ try{ var p=x.call(d); if(p&&p.catch) p.catch(noop); }catch(e){} } }
function fsChange(){
  if(!stage)return; var on=!!fsEl(); S.leaving=false;
  // Leaving the full screen (the button, or the phone's back gesture) stays in Watch: upright, the picture goes
  // back on top. A second back closes Watch (CloseWatcher in open()).
  if(!on){ S.locked=false; try{ var o=screen.orientation; if(o&&o.unlock) o.unlock(); }catch(e){} }
  icons(); layout();
}

/* ---- keys: a keyboard, or a TV remote's arrows and OK ---- */
function controls(){ return [el.close,el.back,el.play,el.fwd,seek,el.prev,el.next,el.rate,el.fam,el.words,el.full].filter(function(b){ return !b.disabled&&!b.hidden; }); }
function key(e){
  if(!S.open||e.altKey||e.ctrlKey||e.metaKey)return;
  var k=e.key,c=e.keyCode,t=e.target,on=t&&t!==stage&&stage.contains(t),isSeek=t===seek,used=true,list,i;
  if(k==='Tab'){ poke(); return; }
  if(S.cover){   // the opening and closing card: only its own buttons
    if(k==='Escape'||k==='Esc'||c===461||c===10009) close();
    else if(/^Arrow|^(Left|Right|Up|Down)$/.test(k)){ list=[el.go,el.again,el.famon,el.all,el.leave].filter(function(b){ return !b.hidden; }); i=list.indexOf(t);
      i=i<0?0:(i+(/Left|Up/.test(k)?-1:1)+list.length)%list.length; list[i].focus(); }
    else if((k==='Enter'||k===' ')&&!on&&!el.go.hidden) el.go.click();
    else used=false;
    if(used){ e.preventDefault(); e.stopPropagation(); }
    return;
  }
  if(k==='Escape'||k==='Esc'||c===461||c===10009){ if(on&&S.ui&&!isPaused()){ focusStage(); ui(false); e.preventDefault(); e.stopPropagation(); return; } if(fsEl()){ S.leaving=true; leaveFull(); } else close(); }
  else if(k===' '||k==='Spacebar'||k==='Enter'){ if(on&&!isSeek) used=false; else toggle(); }
  else if(k==='k'||k==='K'||k==='MediaPlayPause'||c===179) toggle();
  else if(k==='MediaPlay'||c===415) play();
  else if(k==='MediaPause'||k==='MediaStop'||c===19||c===413) pause();
  else if(k==='MediaFastForward'||c===417) nudge(10);
  else if(k==='MediaRewind'||c===412) nudge(-10);
  else if(k==='MediaTrackNext'||k==='n'||k==='N'){ if(S.next) el.next.click(); }
  else if(k==='MediaTrackPrevious'||k==='p'||k==='P'){ if(prevOf()) el.prev.click(); }
  else if(k==='ArrowLeft'||k==='Left'||k==='ArrowRight'||k==='Right'){
    var fwd=k==='ArrowRight'||k==='Right';
    if(on&&!isSeek&&S.ui){ list=controls(); i=list.indexOf(t); list[(i+(fwd?1:-1)+list.length)%list.length].focus(); }   // along the controls
    else nudge(fwd?10:-10,!S.ui);
  }
  else if(k==='ArrowUp'||k==='Up'||k==='ArrowDown'||k==='Down'){
    // up and down step between the picture, the middle buttons, the bar and the close button
    var down=k==='ArrowDown'||k==='Down',mid=t===el.back||t===el.play||t===el.fwd,bar=on&&!mid&&t!==el.close&&!isSeek,shown=S.ui;
    poke();   // the controls have to be up before one of them can take the focus
    if(!on||!shown) el.play.focus();
    else if(t===el.close) (down?el.play:seek).focus();
    else if(mid) (down?seek:el.close).focus();
    else if(isSeek) (down?el.rate:el.play).focus();
    else if(bar) (down?el.close:seek).focus();
  }
  else if(k==='f'||k==='F') el.full.click();
  else if(k==='c'||k==='C') el.words.click();
  else if(k==='0'||k==='Home') jump(0);
  else used=false;
  if(used){ e.preventDefault(); e.stopPropagation(); }
  poke();
}

/* ---- opening and closing ---- */
function open(id,o){
  o=o||{}; build();
  if(!S.open){
    S.open=true; S.opener=o.opener||null; stage.hidden=false; d.documentElement.classList.add('tv-open'); layout();
    if(RECV){ load(id,{}); return; }
    // Listen + Read hands over: it stops and keeps its place, and Watch carries on from that same second
    var lr=d.getElementById('lr-close'); if(lr&&d.body.classList.contains('lr')) lr.click();
    if('CloseWatcher' in win){ try{ cw=new win.CloseWatcher(); cw.onclose=function(){ cw=null; close(); }; }catch(e){ cw=null; } }
    hooks(true); focusStage();
  }
  if(RECV){ load(id,{}); return; }
  if(o.gesture&&!C.on){
    // inside the tap itself: a silent start, so the browser lets the voice begin once it has loaded, then the
    // full screen (in that order: asking for the full screen uses up the tap). A phone held upright stays
    // upright, with the picture on top (Obay, 2026-11-25).
    try{ audio.src=SILENT; var p=audio.play(); if(p&&p.catch) p.catch(noop); }catch(e){}
    unlock(); autoFull();
  }
  load(id,{play:!!o.gesture});
}
function close(){
  if(!S.open)return;
  var c=S.me,v=S.verse>=0&&S.verses[S.verse]?S.verses[S.verse][0]:1,done=S.ended;
  savePos(true); S.open=false; S.serial++; S.ready=false; hush(); clearTimeout(S.famT);
  try{ audio.pause(); audio.removeAttribute('src'); audio.load(); }catch(e){}
  awake(false); hooks(false); clearTimeout(idleT); toast(null); leaveFull();
  if(cw){ try{ cw.destroy(); }catch(e){} cw=null; }
  stage.hidden=true; stage.className='tv-paused'; d.documentElement.classList.remove('tv-open');
  layers[0].classList.remove('tv-on'); layers[1].classList.remove('tv-on');
  var ch=d.getElementById('ch');
  if(ch&&c){
    // back in the text at the verse the voice had reached
    if(ch.getAttribute('data-id')!==c.id){ location.href=ROOT+c.url+(v>1&&!done?'#v'+v:''); return; }
    var s=!done&&v>1&&d.getElementById('v'+v),top=0,t=d.querySelector('.top'),sb=d.getElementById('secbar');
    if(t&&getComputedStyle(t).position==='sticky') top+=t.offsetHeight;   // the Quran site's bars that stay at the top
    if(sb) top+=sb.offsetHeight;
    if(s) win.scrollTo(0,s.getBoundingClientRect().top+win.pageYOffset-Math.max(64,top+16));
  }
  if(home()){ resume(); if(/[?&]c=/.test(location.search)){ try{ history.replaceState(null,'',location.pathname); }catch(e){} } }
  if(S.opener&&S.opener.focus&&d.body.contains(S.opener)){ try{ S.opener.focus({preventScroll:true}); }catch(e){} }
}

/* ---- the pages ---- */
function resume(){   // the Watch page's "Keep watching"
  var a=d.getElementById('tv-resume'),s=get('tvLast',null); if(!a||!s||!s.id)return;
  var t=get('listenPos',{})[s.id]||0;
  a.href='?c='+encodeURIComponent(s.id); a.setAttribute('data-tv',s.id);
  a.querySelector('b').textContent=s.label+(t>3?' · at '+fmt(t):''); a.hidden=false;
}
d.addEventListener('click',function(e){
  if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!e.target.closest)return;
  var a=e.target.closest('[data-tv]'); if(!a||(stage&&stage.contains(a)))return;
  e.preventDefault(); open(a.getAttribute('data-tv'),{gesture:true,opener:a});
});
win.TVMode={open:open,close:close,
  // the TV's page (site/cast/): show the chapter the Cast framework is playing, from either site
  receive:function(id,root,script){ ROOT=root; S.castScript=script||null; build(); stage.classList.toggle('tv-q',/quran/.test(root)); open(id,{}); }};
if(RECV)return;
resume();
var asked=home()&&/[?&]c=([^&#]+)/.exec(location.search);
if(asked) open(decodeURIComponent(asked[1]),{});   // a link straight to a chapter: its opening card, one tap from playing
})();
