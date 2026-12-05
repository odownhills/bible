/* Search by the original word (scripts/words_site.py builds the files this reads). Runs in the reader's browser. */
(function(){
'use strict';
var d=document,cfg=JSON.parse(d.getElementById('wcfg').textContent);
var q=d.getElementById('wq'),res=d.getElementById('wres'),note=d.getElementById('wnote');
var M='bible',LEX=null,BY={},cache={},list=[],shown=0,cur=null,hits=[],done=0;
var HE=/[֐-׿]/,GR=/[Ͱ-Ͽἀ-῿]/,AR=/[؀-ۿݐ-ݿࢠ-ࣿ]/;

function el(t,c,x){ var e=d.createElement(t); if(c) e.className=c; if(x!=null) e.textContent=x; return e; }
function bare(s){
  return String(s).normalize('NFD').replace(/[̀-֑ͯ-ׇً-ٰٟۖ-ۭـʼʻʾʿ’'`]/g,'')
    .toLowerCase().replace(/ς/g,'σ').replace(/[ٱأإآ]/g,'ا').replace(/ى/g,'ي')
    .replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي').trim();
}
function get(url,kind){
  if(!cache[url]) cache[url]=fetch(url).then(function(r){ if(!r.ok) throw new Error(r.status); return kind==='text'?r.text():r.json(); })
    .catch(function(e){ delete cache[url]; throw e; });
  return cache[url];
}
function loadLex(){
  if(LEX) return Promise.resolve(LEX);
  return get('lex.json?v='+cfg.v,'json').then(function(rows){
    LEX=rows; rows.forEach(function(r){ BY[r[0]]=r; r.b=bare(r[1]); r.x=bare(r[2]); r.t=(r[3]+' ; '+r[4]).toLowerCase(); });
    return LEX;
  });
}
function side(k){ return k[0]==='A'||k[0]==='R'?'quran':'bible'; }
function setM(m){ M=m; d.querySelectorAll('.tswitch button').forEach(function(b){ b.className=b.dataset.in===m?'on':''; }); }
function hash(h){ try{ history.replaceState(null,'',h); }catch(e){} }

/* ------------------------------------------------------------------ finding words */
function find(text){
  var v=text.trim(); if(!v) return;
  if(/^[HGAR]\d+$/i.test(v)) return open(v.toUpperCase());
  if(AR.test(v)) setM('quran'); else if(HE.test(v)||GR.test(v)) setM('bible');
  hash('#q='+encodeURIComponent(v)+(M==='quran'?'&in=quran':''));
  res.textContent='Looking…';
  loadLex().then(function(){
    var bq=bare(v),out=[];
    if(M==='quran'&&!AR.test(v)){
      res.innerHTML='';
      var p=el('p','sub');
      p.innerHTML='The Quran’s words have no English dictionary here. Type the word in Arabic, or find it in the '+
        'English of the Quran with <a href="../../search/?q='+encodeURIComponent(v)+'&in=quran">Search</a>, then tap a word of a verse here.';
      res.appendChild(p); return;
    }
    if(AR.test(v)){
      LEX.forEach(function(r){
        if(side(r[0])!=='quran') return;
        var s=r.b===bq?10:(r.b.indexOf(bq)===0?5:0);
        if(s) out.push([s+(r[0][0]==='R'?1:0),r]);
      });
    }else if(HE.test(v)||GR.test(v)){
      var he=HE.test(v);
      LEX.forEach(function(r){
        if(r[0][0]!==(he?'H':'G')) return;
        var s=r.b===bq?10:(r.b.indexOf(bq)===0?5:0);
        if(s) out.push([s,r]);
      });
    }else{
      var ws=v.toLowerCase().split(/\s+/).filter(Boolean).map(function(w){ return new RegExp('(^|[^a-z])'+w.replace(/[^a-z0-9]/g,''),''); });
      LEX.forEach(function(r){
        if(side(r[0])!=='bible') return;
        var s=0;
        if(r.x===bq) s=12; else if(bq.length>=3&&r.x.indexOf(bq)===0) s=6;
        // how the word is rendered elsewhere (a finding aid) counts most; a match in the meaning adds to it
        var g=r[3].toLowerCase(),k=r[4].toLowerCase(),m=0;
        // a very common word that only sometimes comes out this way (soul, lift, seek) goes lower
        var kk=ws.every(function(w){ return w.test(k); }),gg=ws.every(function(w){ return w.test(g); });
        if(kk&&gg) m=9; else if(kk) m=r[5]>100?4:6; else if(gg) m=3;
        else if(ws.every(function(w){ return w.test(g+' '+k); })) m=2;
        s=Math.max(s,m);
        if(s) out.push([s,r]);
      });
    }
    out.sort(function(a,b){ return b[0]-a[0]||b[1][5]-a[1][5]; });
    list=out.map(function(x){ return x[1]; }); shown=0;
    res.innerHTML='';
    var h=el('p','sub',list.length?list.length+' word'+(list.length>1?'s':'')+' of the '+(M==='quran'?'Arabic':'Hebrew and Greek')+
      ' fit, the closest first. Tap one to see every verse that uses it.':'No word of the '+(M==='quran'?'Arabic':'Hebrew or Greek')+' fits that.');
    res.appendChild(h); moreWords();
  },function(){ res.textContent='The word list could not be loaded just now.'; });
}
function label(r){
  var k=r[0][0];
  if(k==='R') return 'Root';
  if(k==='A') return 'Word';
  return k==='H'?'Hebrew':'Greek';
}
function wordButton(r){
  var b=el('button','wl'); b.type='button';
  var w=el('b',null,r[1]); w.lang=r[0][0]==='G'?'el':(r[0][0]==='H'?'he':'ar'); b.appendChild(w);
  var x=el('span','x',(r[0][0]==='H'||r[0][0]==='G'?r[2]+' · ':'')+label(r)+' · '+r[5]+' time'+(r[5]===1?'':'s'));
  b.appendChild(x);
  if(r[3]) b.appendChild(el('span','m',r[3]));
  b.onclick=function(){ open(r[0]); window.scrollTo(0,0); };
  return b;
}
function moreWords(){
  var end=Math.min(list.length,shown+40);
  for(;shown<end;shown++) res.appendChild(wordButton(list[shown]));
  var old=d.getElementById('wmore'); if(old) old.remove();
  if(shown<list.length){ var b=el('button','tmore','Show more ('+(list.length-shown)+' left)'); b.id='wmore'; b.onclick=moreWords; res.appendChild(b); }
}

/* ------------------------------------------------------------------ one word: its verses */
function shardOf(k){ return k[0]+Math.floor(+k.slice(1)/100); }
function open(k){
  hash('#k='+k); setM(side(k)); cur=k; res.textContent='Finding every verse…';
  Promise.all([loadLex(),get('i/'+shardOf(k)+'.json?v='+cfg.v,'json')]).then(function(x){
    var r=BY[k],refs=x[1][k];
    if(!r||!refs){ res.textContent='That word is not in the text.'; return; }
    hits=[]; refs.split(';').forEach(function(p){ var i=p.indexOf(':'),u=+p.slice(0,i); p.slice(i+1).split(',').forEach(function(v){ hits.push([u,+v]); }); });
    done=0; res.innerHTML='';
    var h=el('div','whead'),big=el('p','big',r[1]); big.lang=r[0][0]==='G'?'el':(r[0][0]==='H'?'he':'ar'); h.appendChild(big);
    var t=k[0]==='R'?'A root of the Arabic: every word built on it':(k[0]==='A'?'A word of the Arabic':(r[2]+' · '+(k[0]==='H'?'Hebrew':'Greek')+' · '+k));
    h.appendChild(el('p','sub',t));
    if(r[3]) h.appendChild(el('p',null,'Dictionary hint: '+r[3]));
    h.appendChild(el('p','sub',r[5]+' time'+(r[5]===1?'':'s')+' in '+hits.length+' verse'+(hits.length===1?'':'s')+'.'));
    if(k[0]==='A'&&r[2]&&BY[r[2]]){
      var rb=el('button','tmore','Its root, '+BY[r[2]][1]+': all its words'); rb.style.margin='.4rem 0 0'; rb.onclick=function(){ open(r[2]); };
      h.appendChild(rb);
    }
    if(k[0]==='R'){
      var fam=LEX.filter(function(x){ return x[0][0]==='A'&&x[2]===k; });
      var row=el('div','tsug'); row.style.marginTop='.5rem';
      fam.slice(0,30).forEach(function(x){ var b=el('button',null,x[1]+' ('+x[5]+')'); b.type='button'; b.lang='ar'; b.onclick=function(){ open(x[0]); }; row.appendChild(b); });
      h.appendChild(row);
    }
    res.appendChild(h);
    moreVerses();
  },function(){ res.textContent='This word could not be loaded just now.'; });
}
function chapterOf(u){
  if(side(cur)==='quran') return {name:'Quran '+u,slug:'quran',c:u,file:'t/quran/'+u+'.txt',
    pub:(cfg.pub.quran||[]).indexOf(u)>=0,en:cfg.quran+'/search/t/'+u+'.json',link:cfg.quran+'/quran-'+u+'/#v'};
  var b=cfg.books[Math.floor(u/1000)-1],c=u%1000;
  return {name:b[0]+' '+c,slug:b[1],c:c,file:'t/'+b[1]+'/'+c+'.txt',pub:(cfg.pub[b[1]]||[]).indexOf(c)>=0,
    en:cfg.bible+'/search/t/'+b[1]+'/'+c+'.json',link:cfg.bible+'/'+b[1]+'/'+c+'.html#v'};
}
function original(ch){
  return get(ch.file+'?v='+cfg.v,'text').then(function(t){
    var m={}; t.split('\n').forEach(function(l){ if(!l) return; var i=l.indexOf('\t'); m[+l.slice(0,i)]=l.slice(i+1); }); return m;
  });
}
function english(ch){
  /* ours first, asked of the Bible site every time, so a chapter shows our wording as soon as it is published;
     until then the World English Bible and the King James Version (public domain, ../en/, labeled) */
  if(!ch.pub&&ch.slug==='quran') return Promise.resolve(null);
  function stand(){
    if(ch.slug==='quran') return null;
    return get('../en/'+ch.slug+'/'+ch.c+'.json','json').then(function(rows){ var m={}; rows.forEach(function(r){ m[r[0]]={kjv:r[1],web:r[2]}; }); return {s:m}; },function(){ return null; });
  }
  return get(ch.en,'json').then(function(rows){ var m={}; rows.forEach(function(r){ m[r[0]]=r[r.length-1]; }); return m; },stand);
}
function moreVerses(){
  var my=cur,slice=hits.slice(done,done+30);
  var old=d.getElementById('wmore'); if(old) old.remove();
  Promise.all(slice.map(function(h){
    var ch=chapterOf(h[0]);
    return Promise.all([original(ch).catch(function(){ return {}; }),english(ch)]).then(function(x){ var en=x[1]; return {ch:ch,v:h[1],o:x[0][h[1]]||'',e:en&&!en.s&&en[h[1]],s:en&&en.s&&en.s[h[1]]}; });
  })).then(function(items){
    if(my!==cur) return;
    items.forEach(function(it){
      var box=el('div','thit'),top=el('p','ref'),ref=it.ch.name+':'+it.v;
      if(it.e){ var a=el('a',null,ref); a.href=it.ch.link+it.v; top.appendChild(a); } else top.appendChild(el('span',null,ref));
      box.appendChild(top);
      if(it.e) box.appendChild(el('p','en',it.e));
      else if(it.s&&(it.s.web||it.s.kjv)){
        box.appendChild(el('p','nt','Not translated here yet. World English Bible (WEB), until translated:'));
        if(it.s.web) box.appendChild(el('p','en',it.s.web));
        box.appendChild(el('p','nt','King James Version (KJV), until translated:'));
        if(it.s.kjv) box.appendChild(el('p','en',it.s.kjv));
      }
      else box.appendChild(el('p','nt','Not translated yet.'));
      var o=el('p','orig'),q2=side(cur)==='quran';
      o.lang=q2?'ar':(cur[0]==='H'?'he':'el'); if(q2||cur[0]==='H') o.dir='rtl';
      it.o.split(' ').forEach(function(w,i){
        if(!w) return;
        var p=w.split('|'),ks=p[1]?p[1].split('+'):[],sp;
        sp=ks.indexOf(cur)>=0?el('mark',null,p[0]):el('span',null,p[0]);
        if(ks.length){ sp.title=ks.map(function(k){ return BY[k]?BY[k][1]+' ('+k+')':k; }).join(', ');
          sp.onclick=function(){ open(ks[0]); window.scrollTo(0,0); }; }
        if(i) o.appendChild(d.createTextNode(' '));
        o.appendChild(sp);
      });
      box.appendChild(o); res.appendChild(box);
    });
    done+=slice.length;
    if(done<hits.length){ var b=el('button','tmore','Show more ('+(hits.length-done)+' left)'); b.id='wmore'; b.onclick=moreVerses; res.appendChild(b); }
  });
}

d.querySelectorAll('.tswitch button').forEach(function(b){ b.addEventListener('click',function(){ setM(b.dataset.in); if(q.value.trim()) find(q.value); }); });
d.getElementById('wform').addEventListener('submit',function(e){ e.preventDefault(); q.blur(); find(q.value); });
q.addEventListener('focus',function(){ loadLex().catch(function(){}); });
function fromHash(){
  var m=location.hash.match(/^#k=([HGAR]\d+)$/);
  if(m){ if(cur!==m[1]) open(m[1]); return; }
  m=location.hash.match(/^#q=([^&]+)(&in=quran)?$/);
  if(m){ setM(m[2]?'quran':'bible'); q.value=decodeURIComponent(m[1]); find(q.value); }
}
fromHash(); window.addEventListener('hashchange',fromHash);
})();
