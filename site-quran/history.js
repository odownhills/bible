/* The listening log (Obay, 2026-11-30: "I would want to know when I listened to it and how many times and when each
   time was. It's fine for full chapters only"). Every chapter played to its end in Watch, Listen or Listen + Read is
   written down with the date and time and how it was played. scripts/build.py copies this file to the top of site/
   and site-quran/ as history.js, and every page loads it.

   It is kept in this browser's own storage, like the reader's place (scripts/read.js): no account, no server.
     playLog    every finished chapter, oldest first: [{id, l (its name), u (its page), m (how: watch, listen, lr or
                hand), tv (1 when it played on a TV), t (when, in milliseconds)}]
     playHeard  the seconds actually heard of each chapter that was left partway, so that a chapter finished over two
                sittings still counts
   A chapter counts when its recording reaches the end and at least half of it was heard (the family lists that
   Story only skips are left out of that half), so jumping to the end of a chapter does not count it. While casting,
   the TV going on to the next chapter by itself counts the one before.

   The players call PlayLog.tick() as the recording plays and PlayLog.done() when it ends. This file also
   - fills the History page (history/: what to play next, every chapter with how many times and when, the recent
     plays by day, and the buttons to save the log to a file and bring it back, on this device or another one),
   - marks the chapters already heard on the books' lists of chapters and the Watch pages,
   - says under a chapter's buttons how many times it was heard and when last, and
   - adds a link to the History page on the home page.
   Sharing the log between devices by itself (sync) would need an account and a server: not built. */
(function(){
'use strict';
var d=document,w=window;
if(w.PlayLog)return;
var KEY='playLog',HEARD='playHeard';
var here=d.currentScript&&d.currentScript.src,ROOT=here?new URL('.',here).href:new URL('/',location.href).href;
function get(k,v){try{var x=localStorage.getItem(k);return x==null?v:JSON.parse(x)}catch(e){return v}}
function put(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')}
function all(){ var L=get(KEY,[]); return Array.isArray(L)?L:[]; }

/* ---- writing it down ---- */
var H={id:null,s:0,last:-1,saved:0};
function begin(id){
  if(H.id===id)return;
  if(H.id) keep();
  // carried on from a chapter left partway: what was heard of it before counts too
  H.id=id; H.last=-1; H.s=get('listenPos',{})[id]?(get(HEARD,{})[id]||0):0;
}
function keep(){
  H.saved=Date.now(); if(!H.id||H.s<1)return;
  var m=get(HEARD,{}); m[H.id]=Math.round(H.s);
  var k=Object.keys(m); while(k.length>200) delete m[k.shift()];
  put(HEARD,m);
}
function tick(id,t,playing){
  // the recording's time t, as it plays: steps of a few seconds at most are heard; a jump is not
  if(!id||!isFinite(t))return; begin(id);
  if(playing&&H.last>=0){ var dt=t-H.last; if(dt>0&&dt<4) H.s+=dt; }
  H.last=playing?t:-1;
  if(Date.now()-H.saved>5000) keep();
}
function done(o){
  // o: {id, label, url, how: 'watch'|'listen'|'lr', dur (seconds), skipped (seconds Story only left out), tv, force}
  if(!o||!o.id)return false;
  begin(o.id);
  var heard=H.s,need=0.5*Math.max(0,(o.dur||0)-(o.skipped||0)),m=get(HEARD,{});
  delete m[o.id]; put(HEARD,m); H.s=0; H.last=-1;
  if(!o.force&&heard<need)return false;
  var L=all(),last=L[L.length-1],now=Date.now();
  if(last&&last.id===o.id&&now-last.t<10000)return false;   // the same ending told twice
  var e={id:o.id,l:o.label||o.id,u:o.url||'',m:o.how||'listen',t:now}; if(o.tv) e.tv=1;
  L.push(e); put(KEY,L);
  return true;
}
w.PlayLog={tick:tick,done:done,all:all,keep:keep};
w.addEventListener('pagehide',keep);
d.addEventListener('visibilitychange',function(){ if(d.hidden) keep(); });

/* ---- reading it ---- */
var HOW={watch:'Watch',listen:'Listen',lr:'Listen + Read',hand:'Added by hand'};
function how(e){ return (HOW[e.m]||'Listen')+(e.tv?' on a TV':''); }
function counts(L){ var c={}; L.forEach(function(e){ var x=c[e.id]||(c[e.id]={n:0,last:null}); x.n++; if(!x.last||e.t>x.last.t) x.last=e; }); return c; }
var Y=new Date().getFullYear();
function when(t,o){
  var x=new Date(t),f={weekday:'short',month:'short',day:'numeric'};
  if(x.getFullYear()!==Y) f.year='numeric';
  var s=x.toLocaleDateString(undefined,f);
  return o==='day'?s:s+', '+x.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
}
function clockOf(t){ return new Date(t).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}); }
function dayName(t){
  var a=new Date(t),b=new Date(); a.setHours(0,0,0,0); b.setHours(0,0,0,0);
  var n=Math.round((b-a)/864e5);
  return n===0?'Today':n===1?'Yesterday':when(t,'day');
}
function times(n){ return n===1?'once':n===2?'twice':n+' times'; }

/* ---- the marks on other pages ---- */
function marks(){
  var L=all(); if(!L.length)return;
  var c=counts(L),ch=d.getElementById('ch');
  // a chapter page: under its buttons
  if(ch&&ch.getAttribute('data-id')&&c[ch.getAttribute('data-id')]){
    var x=c[ch.getAttribute('data-id')],sub=ch.previousElementSibling;
    while(sub&&!(sub.classList&&sub.classList.contains('sub'))) sub=sub.previousElementSibling;
    var p=d.createElement('p'); p.className='heard-line';
    p.innerHTML='&#10003; Heard '+times(x.n)+', last on '+esc(when(x.last.t))+' &middot; <a href="'+ROOT+'history/#'+encodeURIComponent(ch.getAttribute('data-id'))+'">History</a>';
    if(sub&&sub.parentNode) sub.parentNode.insertBefore(p,sub.nextSibling);
  }
  // the Watch pages' chapters and surahs
  Array.prototype.forEach.call(d.querySelectorAll('[data-tv]'),function(a){
    var x=c[a.getAttribute('data-tv')]; if(!x||!a.closest('#tv-list,.grid,.tvh'))return;
    if(a.querySelector('.heard'))return;
    var s=d.createElement('span'); s.className='heard'; s.textContent='✓ Heard'+(x.n>1?' '+x.n+'×':''); s.title='Heard '+times(x.n);
    a.appendChild(s); a.classList.add('was-heard');
  });
  // a book's list of chapters (the Bible): links "<n>.html" next to the chapter pages
  var grid=d.querySelector('.grid.ch'),slug=location.pathname.replace(/\/(index\.html)?$/,'').split('/').pop();
  if(grid&&slug) Array.prototype.forEach.call(grid.querySelectorAll('a[href]'),function(a){
    var m=/^(\d+)\.html$/.exec(a.getAttribute('href')),x=m&&c[slug+'-'+m[1]]; if(!x)return;
    a.classList.add('was-heard'); a.title='Heard '+times(x.n);
    var s=d.createElement('span'); s.className='heard'; s.textContent=x.n>1?'✓'+x.n:'✓'; a.appendChild(s);
  });
  // the home page: a way to the History page under "Pick up where you left off"
  var res=d.getElementById('resume');
  if(res&&!d.getElementById('history-link')){
    var last=L[L.length-1],a2=d.createElement('a'); a2.className='continue'; a2.id='history-link'; a2.href=ROOT+'history/';
    a2.innerHTML='<small>Your history &middot; '+Object.keys(c).length+' heard</small><b>Last: '+esc(last.l)+', '+esc(dayName(last.t))+'</b>';
    res.parentNode.insertBefore(a2,res.nextSibling);
  }
}

/* ---- the History page ---- */
var lists=null,byId={};
function links(c){
  // where a chapter plays: Watch, Listen, Listen + Read
  var id=c.id,ar=/^ar-/.test(id),en=/^en-/.test(id),out=[];
  if(c.audio){
    out.push(['Watch',ROOT+(ar?'ar/watch.html':en?'watch/':'watch/'+c.slug+'/')+'?c='+encodeURIComponent(id)]);
    out.push(['Listen',ROOT+(ar?'ar/listen.html':'listen/')+'?from='+encodeURIComponent(id)]);
    out.push(['Listen + Read',ROOT+c.url+'#listen-read']);
  }else out.push(['Read',ROOT+c.url]);
  return out;
}
function btns(c){
  return links(c).map(function(l,k){ return '<a class="btn'+(k?' ghost':'')+'" href="'+esc(l[1])+'">'+esc(l[0])+'</a>'; }).join(' ');
}
function name(c){ return c.title||(c.book+' '+c.chapter); }
function chip(c){ return c.chapter; }
function render(){
  var box=d.getElementById('hist'); if(!box||!lists)return;
  var L=all(),c=counts(L),h='';
  // what to play next: the chapter after the last one finished, and the first one not heard yet
  var last=L[L.length-1];
  if(last){
    var lc=byId[last.id],nx=null;
    if(lc){ var arr=lc._list,k=arr.indexOf(lc)+1; while(k<arr.length&&arr[k].familyAll&&!get('familyLists',false)) k++; nx=arr[k]||null; }
    h+='<section class="next-card"><p class="eyebrow">Up next</p>';
    if(nx) h+='<h2>'+esc(name(nx))+'</h2><p class="sub">After '+esc(last.l)+', finished '+esc(when(last.t))+' in '+esc(how(last))+'.</p><p class="btns">'+btns(nx)+'</p>';
    else h+='<h2>All caught up</h2><p class="sub">'+esc(last.l)+', finished '+esc(when(last.t))+', is the newest one. More arrive as they are added.</p>';
    var gap=null; lists.some(function(g){ return g.items.some(function(x){ if(x.audio&&!c[x.id]&&!x.familyAll){ gap=x; return true; } return false; }); });
    if(gap&&gap!==nx) h+='<p class="gap">Not heard yet: <a href="#'+esc(gap.id)+'">'+esc(name(gap))+'</a> is the first one you have not finished.</p>';
    h+='</section>';
  }else{
    h+='<section class="next-card"><p class="eyebrow">Nothing yet</p><p class="sub">Play a '+(/quran/.test(location.host)||d.querySelector('[data-lists*="manifest-en"]')?'surah':'chapter')+' to the end in Watch, Listen or Listen + Read, and it shows here with the date and time.</p></section>';
  }
  // every chapter: heard ones lit, with how many times; a tap shows each time
  h+='<h3 class="group">By chapter</h3>';
  lists.forEach(function(g){
    var heard=g.items.filter(function(x){ return c[x.id]; }).length;
    h+='<div class="bk"><div class="bk-h"><b>'+esc(g.name)+'</b><small>'+heard+' of '+g.items.length+' heard</small></div><div class="chips">';
    g.items.forEach(function(x){
      var n=c[x.id]?c[x.id].n:0;
      h+='<button type="button" class="chip-c'+(n?' on':'')+(x.audio?'':' quiet')+'" data-id="'+esc(x.id)+'" aria-label="'+esc(name(x))+(n?', heard '+times(n):'')+'">'+esc(chip(x))+(n>1?'<i>'+n+'</i>':'')+'</button>';
    });
    h+='</div><div class="detail" hidden></div></div>';
  });
  // the recent plays, by day
  h+='<h3 class="group">Recent</h3>';
  if(!L.length) h+='<p class="sub">Nothing yet.</p>';
  else{
    var shown=+box.getAttribute('data-more')||40,day='',rows=L.slice(-shown).reverse();
    rows.forEach(function(e){
      var dn=dayName(e.t);
      if(dn!==day){ if(day) h+='</ul>'; h+='<p class="day">'+esc(dn)+'</p><ul class="plays">'; day=dn; }
      h+='<li><a href="#'+esc(e.id)+'">'+esc(e.l)+'</a><span>'+esc(how(e))+'</span><time>'+esc(clockOf(e.t))+'</time></li>';
    });
    h+='</ul>';
    if(L.length>shown) h+='<button type="button" class="btn ghost" id="h-more">Show more</button>';
  }
  // keeping it safe
  h+='<h3 class="group">Keep your history</h3><p class="sub">Your history is kept on this device only. Save it to a file now and then, so it is not lost if this browser&rsquo;s data is cleared. Open the file on another phone or computer to bring it there; plays already there are not doubled.</p>'+
    '<p class="btns"><button type="button" class="btn" id="h-save">Save to a file</button> <button type="button" class="btn ghost" id="h-load">Open a saved file</button>'+
    '<input type="file" id="h-file" accept=".json,application/json" hidden></p><p class="sub" id="h-msg" role="status"></p>';
  box.innerHTML=h;
  var open=decodeURIComponent((location.hash||'').slice(1));
  if(open&&byId[open]) show(open,false);
}
function show(id,scroll){
  var x=byId[id]; if(!x)return;
  var btn=d.querySelector('.chip-c[data-id="'+id.replace(/"/g,'')+'"]'); if(!btn)return;
  var bk=btn.closest('.bk'),det=bk.querySelector('.detail');
  Array.prototype.forEach.call(d.querySelectorAll('.chip-c.sel'),function(b){ b.classList.remove('sel'); });
  Array.prototype.forEach.call(d.querySelectorAll('.detail'),function(o){ if(o!==det){ o.hidden=true; o.innerHTML=''; } });
  if(det.getAttribute('data-id')===id&&!det.hidden&&scroll!==false){ det.hidden=true; det.removeAttribute('data-id'); return; }
  btn.classList.add('sel');
  var L=all(),mine=[];
  L.forEach(function(e,k){ if(e.id===id) mine.push([e,k]); });
  var h='<div class="det-h"><b>'+esc(name(x))+'</b><span>'+(mine.length?'Heard '+times(mine.length):'Not heard yet')+'</span></div>';
  if(mine.length){
    h+='<ol class="ptimes">';
    mine.slice().reverse().forEach(function(p){ h+='<li><span>'+esc(when(p[0].t))+'</span><small>'+esc(how(p[0]))+'</small><button type="button" class="x" data-k="'+p[1]+'" data-t="'+p[0].t+'" aria-label="Remove this time">&#10005;</button></li>'; });
    h+='</ol>';
  }
  h+='<p class="btns">'+btns(x)+'</p><p class="hand"><button type="button" class="linkish" data-add="'+esc(id)+'">I heard it somewhere else: add a time now</button></p>';
  det.innerHTML=h; det.hidden=false; det.setAttribute('data-id',id);
  try{ history.replaceState(null,'','#'+encodeURIComponent(id)); }catch(e){}
  if(scroll!==false||location.hash) setTimeout(function(){ var r=det.getBoundingClientRect(); if(r.top<0||r.bottom>w.innerHeight) btn.scrollIntoView({block:'start',behavior:'smooth'}); },30);
}
function message(t){ var m=d.getElementById('h-msg'); if(m) m.textContent=t; }
function save(){
  var L=all(),day=new Date(),p=function(n){return (n<10?'0':'')+n};
  var stamp=day.getFullYear()+'-'+p(day.getMonth()+1)+'-'+p(day.getDate());
  var data={kind:'listening-log',site:location.host,saved:day.toISOString(),
    plays:L.map(function(e){ var o={id:e.id,name:e.l,page:e.u,how:e.m,at:new Date(e.t).toISOString()}; if(e.tv) o.tv=true; return o; })};
  var blob=new Blob([JSON.stringify(data,null,1)],{type:'application/json'}),url=URL.createObjectURL(blob);
  var a=d.createElement('a'); a.href=url; a.download=(/quran/.test(location.host)?'quran':'bible')+'-history-'+stamp+'.json';
  d.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(url); },4000);
  message('Saved '+L.length+' play'+(L.length===1?'':'s')+' to '+a.download+' (in your Downloads).');
}
function load(file){
  var r=new FileReader();
  r.onload=function(){
    var data; try{ data=JSON.parse(r.result); }catch(e){ message('That file could not be read. Choose a history file saved from this page.'); return; }
    var plays=data&&Array.isArray(data.plays)?data.plays:null;
    if(!plays){ message('That is not a history file. Choose a file saved with "Save to a file".'); return; }
    var L=all(),have={},added=0,other=0;
    L.forEach(function(e){ have[e.id+'|'+e.t]=1; });
    plays.forEach(function(p){
      var t=Date.parse(p.at); if(!p.id||!isFinite(t))return;
      if(!byId[p.id]){ other++; return; }   // the other site's (the Bible's or the Quran's)
      if(have[p.id+'|'+t])return; have[p.id+'|'+t]=1;
      var e={id:p.id,l:p.name||name(byId[p.id]),u:p.page||byId[p.id].url,m:HOW[p.how]?p.how:'listen',t:t}; if(p.tv) e.tv=1;
      L.push(e); added++;
    });
    L.sort(function(a,b){ return a.t-b.t; });
    if(!put(KEY,L)){ message('This device has no room left to keep the history.'); return; }
    render();
    message('Added '+added+' play'+(added===1?'':'s')+'.'+(plays.length-added-other?' '+(plays.length-added-other)+' were already here.':'')+
      (other?' '+other+' belong to the '+(/quran/.test(location.host)?'Bible':'Quran')+' site; open the file there to add them.':''));
  };
  r.readAsText(file);
}
function page(){
  var box=d.getElementById('hist'); if(!box)return;
  var files=(box.getAttribute('data-lists')||'manifest.json').split(' '),names={};
  try{ names=JSON.parse(box.getAttribute('data-names')||'{}'); }catch(e){}
  Promise.all(files.map(function(f){ return fetch(ROOT+f).then(function(r){ return r.json(); }).catch(function(){ return []; }); })).then(function(got){
    lists=[];
    got.forEach(function(m){ m.forEach(function(c){
      var key=c.slug,g=null;
      for(var k=0;k<lists.length;k++) if(lists[k].key===key) g=lists[k];
      if(!g){ g={key:key,name:names[c.slug]||c.book,items:[]}; lists.push(g); }
      if(byId[c.id])return;
      c._list=g.items; g.items.push(c); byId[c.id]=c;
    }); });
    render();
  });
  box.addEventListener('click',function(e){
    var t=e.target;
    var b=t.closest('.chip-c'); if(b){ show(b.getAttribute('data-id'),true); return; }
    var a=t.closest('a[href^="#"]'); if(a){ e.preventDefault(); show(decodeURIComponent(a.getAttribute('href').slice(1)),true); return; }
    var x=t.closest('.ptimes .x');
    if(x){
      var L=all(),k=+x.getAttribute('data-k'),e2=L[k];
      if(!e2||String(e2.t)!==x.getAttribute('data-t'))return;
      if(!w.confirm('Remove '+e2.l+', '+when(e2.t)+', from your history?'))return;
      L.splice(k,1); put(KEY,L); var id=e2.id; render(); show(id,false); return;
    }
    var add=t.closest('[data-add]');
    if(add){
      var c=byId[add.getAttribute('data-add')],L2=all(); if(!c)return;
      L2.push({id:c.id,l:name(c),u:c.url,m:'hand',t:Date.now()}); put(KEY,L2); render(); show(c.id,false); return;
    }
    if(t.id==='h-more'){ box.setAttribute('data-more',String((+box.getAttribute('data-more')||40)+80)); render(); return; }
    if(t.id==='h-save'){ save(); return; }
    if(t.id==='h-load'){ d.getElementById('h-file').click(); return; }
  });
  box.addEventListener('change',function(e){ if(e.target.id==='h-file'&&e.target.files&&e.target.files[0]){ load(e.target.files[0]); e.target.value=''; } });
  w.addEventListener('hashchange',function(){ var id=decodeURIComponent(location.hash.slice(1)); if(byId[id]) show(id,true); });
}

if(d.readyState==='loading') d.addEventListener('DOMContentLoaded',function(){ marks(); page(); }); else { marks(); page(); }
})();
