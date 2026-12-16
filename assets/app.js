
/* ---------- helpers ---------- */
const $ = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>Array.from(r.querySelectorAll(s));
const LS = {
  get(k,d){ try{const v=localStorage.getItem(k); return v===null?d:JSON.parse(v);}catch(e){return d;} },
  set(k,v){ try{localStorage.setItem(k,JSON.stringify(v));}catch(e){} }
};
function toast(msg){ const t=$('.toast'); if(!t) return; t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),1900); }
const FS_STEPS=[16,17,18,19,20,22,24];
function applyFont(){ const i=LS.get('fs',3); document.documentElement.style.setProperty('--reading',FS_STEPS[Math.min(i,FS_STEPS.length-1)]+'px'); }
function applyTheme(){ const qp=new URLSearchParams(location.search).get('theme'); if(qp==='dark'||qp==='light') LS.set('theme',qp); const t=LS.get('theme','light'); document.documentElement.setAttribute('data-theme',t); const b=$('#btnTheme'); if(b) b.classList.toggle('active',t==='dark'); }
function stepFont(d){ let i=LS.get('fs',3)+d; i=Math.max(0,Math.min(FS_STEPS.length-1,i)); LS.set('fs',i); applyFont(); toast('حجم الخط: '+FS_STEPS[i]+'px'); }
function toggleTheme(){ const t=LS.get('theme','light')==='dark'?'light':'dark'; LS.set('theme',t); applyTheme(); }
/* favorites */
function favs(){ return LS.get('favs',[]); }
function isFav(id){ return favs().includes(id); }
function toggleFav(id,title){
  let f=favs();
  if(f.includes(id)){ f=f.filter(x=>x!==id); toast('أُزيل من المفضلة'); }
  else { f.push(id); toast('أُضيف إلى المفضلة'); }
  LS.set('favs',f); syncFavButtons();
  document.dispatchEvent(new CustomEvent('favchange'));
}
function syncFavButtons(){ $$('[data-fav]').forEach(b=>{ const id=b.getAttribute('data-fav'); const on=isFav(id); b.classList.toggle('active',on); const s=b.querySelector('.txt'); if(s) s.textContent=on?'في المفضلة':'المفضلة'; }); }
/* copy */
async function copyText(txt){
  try{ await navigator.clipboard.writeText(txt); toast('تم النسخ'); }
  catch(e){ const ta=document.createElement('textarea'); ta.value=txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('تم النسخ'); }
}
/* share */
async function shareArticle(){
  const title=document.title; const url=location.href;
  if(navigator.share){ try{ await navigator.share({title,url}); return; }catch(e){ if(e && e.name==='AbortError') return; } }
  await copyText(url); toast('تم نسخ رابط المقال');
}
/* autoscroll */
const Auto={on:false,raf:0,pos:0,acc:0,last:0};
function autoTick(ts){
  if(!Auto.on) return;
  if(!Auto.last) Auto.last=ts;
  const dt=(ts-Auto.last)/1000; Auto.last=ts;
  const speed=LS.get('speed',3); const pxPerSec=speed*22;
  Auto.acc+=pxPerSec*dt;
  const step=Math.floor(Auto.acc);
  if(step>0){ Auto.acc-=step; window.scrollBy(0,step); }
  if((window.innerHeight+window.scrollY) >= document.body.scrollHeight-2){ stopAuto(); toast('وصلت إلى آخر المقال'); return; }
  Auto.raf=requestAnimationFrame(autoTick);
}
function startAuto(){ if(Auto.on) return; Auto.on=true; Auto.last=0; Auto.acc=0; const b=$('#btnAuto'); if(b) b.classList.add('active'); const bar=$('#autobar'); if(bar) bar.classList.add('on'); Auto.raf=requestAnimationFrame(autoTick); }
function stopAuto(){ Auto.on=false; cancelAnimationFrame(Auto.raf); const b=$('#btnAuto'); if(b) b.classList.remove('active'); const bar=$('#autobar'); if(bar) bar.classList.remove('on'); }
function toggleAuto(){ Auto.on?stopAuto():startAuto(); }
/* search */
const AR_NORM = s => s.replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g,'')
  .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
let TITLES=null, IDX=null, IDX_STATE=null;
async function loadTitles(){
  if(TITLES) return TITLES;
  const r=await fetch(window.SITE_BASE+'data/titles.json',{cache:'no-cache'});
  TITLES=await r.json(); return TITLES;
}
async function loadIndex(){
  if(IDX) return IDX;
  if(IDX_STATE) return IDX_STATE;
  IDX_STATE=(async()=>{
    const r=await fetch(window.SITE_BASE+'data/search-index.json',{cache:'no-cache'});
    const j=await r.json();
    const map=new Map();
    for(let i=0;i<j.v.length;i++) map.set(j.v[i], j.p[i]);
    IDX=map; return IDX;
  })();
  return IDX_STATE;
}
function decodeIds(str){
  const out=[]; let prev=0;
  for(const part of str.split(' ')){ if(!part) continue; prev+=parseInt(part,36); out.push(prev); }
  return out;
}
function tokenize(q){
  return AR_NORM(q).split(/[^\u0621-\u064A\u0660-\u0669a-zA-Z0-9]+/).filter(w=>w.length>=3);
}
function escH(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function normMap(txt){
  let out='', map=[];
  for(let i=0;i<txt.length;i++){
    const ch=txt[i];
    if(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/.test(ch)) continue;
    let c=ch;
    if('\u0623\u0625\u0622\u0671'.indexOf(c)>=0) c='\u0627';
    else if(c==='\u0649') c='\u064A';
    else if(c==='\u0624') c='\u0648';
    else if(c==='\u0626') c='\u064A';
    else if(c==='\u0629') c='\u0647';
    out+=c; map.push(i);
  }
  return {norm:out, map:map};
}
function highlight(txt,q){
  if(!q||!txt) return escH(txt);
  const nm=normMap(txt), nq=normMap(q).norm;
  if(!nq) return escH(txt);
  const i=nm.norm.indexOf(nq);
  if(i<0) return escH(txt);
  const start=nm.map[i], end=nm.map[i+nq.length-1]+1;
  return escH(txt.slice(0,start))+'<mark>'+escH(txt.slice(start,end))+'</mark>'+escH(txt.slice(end));
}
async function searchAll(q, scope, limit){
  const toks=tokenize(q);
  if(!toks.length) return {res:[], pending:false};
  const T=await loadTitles();
  const keep=(row)=>{
    if(scope==='all'||!scope) return true;
    if(scope.indexOf('g:')===0) return String(row[4])===scope.slice(2);
    if(scope.indexOf('t:')===0) return String(row[2])===scope.slice(2);
    return true;
  };
  const out=new Map();
  // title hits first (works even before the index loads)
  const nq=AR_NORM(q);
  T.forEach((row,i)=>{ if(keep(row) && AR_NORM(row[1]).indexOf(nq)>=0) out.set(i,{score:100,snip:row[6]||''}); });
  const idx=await loadIndex();
  const sets=[];
  for(const t of toks){ const pl=idx.get(t); if(pl) sets.push(new Set(decodeIds(pl))); }
  if(sets.length){
    sets.sort((a,b)=>a.size-b.size);
    let inter=Array.from(sets[0]);
    for(let k=1;k<sets.length;k++){ inter=inter.filter(i=>sets[k].has(i)); if(!inter.length) break; }
    const use = inter.length ? inter : (()=>{ const c=new Map(); sets.forEach(st=>st.forEach(i=>c.set(i,(c.get(i)||0)+1))); return Array.from(c.entries()).sort((a,b)=>b[1]-a[1]).map(x=>x[0]); })();
    const score = inter.length ? 60 : 20;
    for(const i of use){
      const row=T[i]; if(!row||!keep(row)) continue;
      const cur=out.get(i);
      out.set(i,{score:Math.max(cur?cur.score:0,score),snip:row[6]||''});
    }
  }
  const res=Array.from(out.entries()).sort((a,b)=>b[1].score-a[1].score).slice(0,limit)
    .map(([i,v])=>({id:T[i][0],title:T[i][1],topicId:T[i][2],topicName:T[i][3],gid:T[i][4],gname:T[i][5],snip:v.snip}));
  return {res, pending:false};
}
/* search page */
function initSearchPage(){
  const input=$('#q'), box=$('#results'), scope=$('#scope');
  if(!input) return;
  const params=new URLSearchParams(location.search);
  if(params.get('q')) input.value=params.get('q');
  if(params.get('scope')) scope.value=params.get('scope');
  let t=0;
  const histBox=$('#hist');
  const renderHist=()=>{
    if(!histBox) return;
    const h=hist();
    histBox.innerHTML = h.length ? '<div class="sub" style="margin:14px 0 6px;color:var(--muted);font-size:13px">آخر عمليات البحث</div><div class="topic-chips">'+h.map(x=>'<button class="chip" type="button" data-q="'+x.replace(/"/g,'&quot;')+'">'+x+'</button>').join('')+'</div>' : '';
    histBox.querySelectorAll('button[data-q]').forEach(b=>b.onclick=()=>{ input.value=b.getAttribute('data-q'); render(); });
  };
  const render=async()=>{
    const q=input.value.trim();
    if(q.length<2){ box.innerHTML='<div class="empty">اكتب كلمتين على الأقل للبحث في '+(window.TOTAL||'')+' مقال.</div>'; return; }
    box.innerHTML='<div class="empty">جاري البحث…</div>';
    if(histBox && q.length>=2) histBox.innerHTML='';
    if(!window.__idxReady){ box.innerHTML='<div class="empty">جاري تحميل فهرس البحث…</div>'; await loadIndex(); window.__idxReady=true; }
    const {res}=await searchAll(q,scope.value);
    if(!res.length){ box.innerHTML='<div class="empty">لا نتائج مطابقة لـ «'+q+'».</div>'; return; }
    box.innerHTML='<div class="empty" style="padding:6px">'+res.length+' نتيجة</div>'+res.map(r=>`<div class="res"><h3><a href="${window.SITE_BASE}articles/${r.id}.html?q=${encodeURIComponent(q)}">${highlight(r.title,q)}</a></h3><div class="m">${r.gname} · ${r.topicName}</div>${r.snip?'<p>'+highlight(r.snip,q)+'</p>':''}</div>`).join('');
    pushHist(q);
    try{ history.replaceState(null,'','?q='+encodeURIComponent(q)+'&scope='+encodeURIComponent(scope.value)); }catch(e){}
    saveSearchState(q,scope.value,window.scrollY);
  };
  window.addEventListener('scroll',()=>{ saveSearchState(input.value,scope.value,window.scrollY); },{passive:true});
  input.addEventListener('input',()=>{ clearTimeout(t); t=setTimeout(render,180); });
  scope.addEventListener('change',render);
  const st=loadSearchState();
  if(!params.get('q') && st && st.q && !params.get('scope')){ input.value=st.q; if(st.scope) scope.value=st.scope; }
  renderHist();
  render().then(()=>{ if(st && st.q===input.value.trim() && st.y>0) setTimeout(()=>window.scrollTo(0,st.y),250); });
  window.addEventListener('pageshow',()=>{ const s2=loadSearchState(); if(s2 && s2.y>0) setTimeout(()=>window.scrollTo(0,s2.y),150); });
}
/* header search suggest */
function initSuggest(){
  const input=$('#hq'); if(!input) return;
  const box=document.createElement('div'); box.className='suggest'; box.style.display='none';
  input.parentNode.style.position='relative'; input.parentNode.appendChild(box);
  let t=0;
  const doIt=async()=>{
    const q=input.value.trim();
    if(q.length<2){ box.style.display='none'; return; }
    const T=await loadTitles(); const nq=AR_NORM(q);
    const hits=T.filter(r=>AR_NORM(r[1]).includes(nq)).slice(0,8);
    if(!hits.length){ box.innerHTML='<a href="'+window.SITE_BASE+'search.html?q='+encodeURIComponent(q)+'">بحث في كل المقالات عن «'+q+'»</a>'; }
    else box.innerHTML=hits.map(r=>`<a href="${window.SITE_BASE}articles/${r[0]}.html">${r[1]}<div class="t">${r[4]} · ${r[3]}</div></a>`).join('')+`<a href="${window.SITE_BASE}search.html?q=${encodeURIComponent(q)}"><b>كل النتائج…</b></a>`;
    box.style.display='block';
  };
  input.addEventListener('input',()=>{ clearTimeout(t); t=setTimeout(doIt,180); });
  input.addEventListener('keydown',e=>{ if(e.key==='Enter'){ location.href=window.SITE_BASE+'search.html?q='+encodeURIComponent(input.value); } });
  document.addEventListener('click',e=>{ if(!box.contains(e.target)&&e.target!==input) box.style.display='none'; });
}

/* ---------- fonts + settings ---------- */
const FONTS=['Noto Naskh Arabic','Noto Kufi Arabic','Amiri','Cairo','Tajawal','Almarai','Scheherazade New','Lateef','Aref Ruqaa','Reem Kufi','El Messiri','Changa','Harmattan','Mada','Markazi Text','Alexandria','Readex Pro','IBM Plex Sans Arabic','Noto Nastaliq Urdu','Rubik','Baloo Bhaijaan 2','Kufam'];
function applyFontFamily(){
  const f=LS.get('font',''); const r=document.documentElement;
  if(f){ r.style.setProperty('--font-body',"'"+f+"',serif"); r.style.setProperty('--font-head',"'"+f+"',sans-serif"); }
  else { r.style.removeProperty('--font-body'); r.style.removeProperty('--font-head'); }
}
function buildFontList(sel){
  const box=$(sel||'#fontlist'); if(!box) return;
  const cur=LS.get('font','');
  const rows=[['','الخط الافتراضي (نسخ + كوفي)']].concat(FONTS.map(f=>[f,f]));
  box.innerHTML=rows.map(([v,label])=>
    '<div class="fontopt'+(cur===v?' sel':'')+'" data-f="'+v+'"><div class="nm">'+label+'</div>'+
    '<div class="pv"'+(v?' style="font-family:\''+v+'\',serif"':'')+'>بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ — بيان الإسلام</div></div>').join('');
  box.querySelectorAll('.fontopt').forEach(el=>el.onclick=()=>{
    const f=el.getAttribute('data-f'); LS.set('font',f); applyFontFamily();
    $$('.fontopt').forEach(x=>{ if(x.getAttribute('data-f')===f) x.classList.add('sel'); else x.classList.remove('sel'); });
    toast(f?('الخط: '+f):'تم الرجوع للخط الافتراضي');
  });
}
function initSettings(){
  $$('#btnTheme').forEach(b=>{ if(!b.dataset.bound){ b.dataset.bound='1'; b.addEventListener('click',toggleTheme); } });
  const m=$('#settingsModal'); if(!m) return;
  const open=()=>{ m.classList.add('on'); buildFontList('#fontlist'); };
  const close=()=>m.classList.remove('on');
  $('#btnSettings')?.addEventListener('click',open);
  const fm=$('#fontModal');
  const openF=()=>{ if(!fm) return; buildFontList('#fontlist2'); fm.classList.add('on'); };
  const closeF=()=>{ if(fm) fm.classList.remove('on'); };
  $$('#btnFontPicker').forEach(b=>b.addEventListener('click',openF));
  $('#closeFontModal')?.addEventListener('click',closeF);
  if(fm){ fm.addEventListener('click',e=>{ if(e.target===fm) closeF(); }); }
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeF(); });
  $('#closeSettings')?.addEventListener('click',close);
  m.addEventListener('click',e=>{ if(e.target===m) close(); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') close(); });
}
/* ---------- search state + history ---------- */
function hist(){ return LS.get('hist',[]); }
function pushHist(q){
  if(!q || q.trim().length<2) return;
  let h=hist().filter(x=>x!==q.trim()); h.unshift(q.trim()); LS.set('hist',h.slice(0,12));
}
function saveSearchState(q,scope,y){
  try{ sessionStorage.setItem('sstate',JSON.stringify({q:q,scope:scope,y:y,t:Date.now()})); }catch(e){}
}
function loadSearchState(){ try{ return JSON.parse(sessionStorage.getItem('sstate')||'null'); }catch(e){ return null; } }
function highlightNode(root,q){
  if(!q) return 0;
  const nq=AR_NORM(q); if(nq.length<2) return 0;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(n){
    if(!n.parentNode) return NodeFilter.FILTER_REJECT;
    if(n.parentNode.nodeName==='SCRIPT'||n.parentNode.nodeName==='STYLE'||n.parentNode.nodeName==='MARK') return NodeFilter.FILTER_REJECT;
    return n.nodeValue.trim()?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;
  }});
  const nodes=[]; let n; while((n=walker.nextNode())) nodes.push(n);
  let count=0;
  nodes.forEach(node=>{
    const txt=node.nodeValue, norm=AR_NORM(txt);
    let idx=norm.indexOf(nq); if(idx<0) return;
    // map normalized index back to original by walking
    const frag=document.createDocumentFragment(); let rest=txt, pos=0;
    while(idx>=0){
      let orig=-1, j=0, k=0;
      for(let i=0;i<txt.length;i++){
        if(k===idx){ orig=i; break; }
        if(!/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/.test(txt[i])) k++;
      }
      if(orig<0) break;
      let end=orig, kk=0;
      for(let i=orig;i<txt.length;i++){ if(!/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/.test(txt[i])) kk++; if(kk===nq.length){ end=i+1; break; } }
      frag.appendChild(document.createTextNode(txt.slice(pos,orig)));
      const m=document.createElement('mark'); m.textContent=txt.slice(orig,end); frag.appendChild(m);
      count++; pos=end;
      idx=norm.indexOf(nq, idx+nq.length);
      if(count>200) break;
    }
    frag.appendChild(document.createTextNode(txt.slice(pos)));
    node.parentNode.replaceChild(frag,node);
  });
  return count;
}
function initArticleHighlight(){
  const c=$('#content'); if(!c) return;
  const q=new URLSearchParams(location.search).get('q');
  if(!q) return;
  const n=highlightNode(c,q);
  if(n){ const first=c.querySelector('mark'); if(first) setTimeout(()=>first.scrollIntoView({block:'center'}),300); }
}

/* reading position + excerpts */
function savePos(){
  const c=$('#content'); if(!c) return;
  const id=document.body.getAttribute('data-id'); if(!id) return;
  const h=c.querySelector('h1');
  LS.set('pos',{id:id,y:Math.round(window.scrollY),title:h?h.textContent.trim():document.title,t:Date.now()});
}
let posTimer=0;
function initPosSave(){
  if(!$('#content')) return;
  window.addEventListener('scroll',()=>{ clearTimeout(posTimer); posTimer=setTimeout(savePos,600); },{passive:true});
  window.addEventListener('beforeunload',savePos);
  const p=LS.get('pos',null);
  const id=document.body.getAttribute('data-id');
  if(p && p.id===id && p.y>250 && !location.search && !location.hash){
    setTimeout(()=>{ window.scrollTo(0,p.y); toast('رجعت للمكان اللي وقفت عنده'); },120);
  }
  const h=location.search.match(/[?&]h=(\d+)/);
  if(h){
    const el=document.querySelector('[data-b="'+h[1]+'"]');
    if(el){ setTimeout(()=>{ el.scrollIntoView({block:'center'}); el.classList.add('hl'); setTimeout(()=>el.classList.remove('hl'),4000); },200); }
  }
}
function initResume(){
  const box=$('#resume'); if(!box) return;
  const p=LS.get('pos',null);
  if(!p || !p.id || Date.now()-(p.t||0) > 1000*60*60*24*120) return;
  box.innerHTML='<div class="resume"><div><span class="t">كمّل من حيث وقفت</span><b>'+p.title+'</b></div>'+
    '<a class="iconbtn" style="background:var(--brand);color:#fff;border-color:var(--brand)" href="articles/'+p.id+'.html">أكمل القراءة</a></div>';
}
function excerpts(){ return LS.get('excerpts',[]); }
function addExcerpt(text, idx, title){
  const id=document.body.getAttribute('data-id');
  const list=excerpts();
  list.unshift({id:id,title:title,text:text.slice(0,600),b:idx,t:Date.now()});
  LS.set('excerpts',list.slice(0,300)); toast('أُضيف المقتطف للمفضلة');
}
function initSelection(){
  const c=$('#content'); if(!c) return;
  const btn=document.createElement('button'); btn.className='selbtn'; btn.type='button'; btn.textContent='أضف المقتطف للمفضلة';
  document.body.appendChild(btn);
  const hide=()=>{ btn.style.display='none'; };
  const show=()=>{
    const sel=window.getSelection();
    if(!sel || sel.isCollapsed) { hide(); return; }
    const txt=sel.toString().trim();
    if(txt.length<8) { hide(); return; }
    let node=sel.anchorNode; while(node && node.nodeType!==1) node=node.parentNode;
    if(!node || !c.contains(node)) { hide(); return; }
    const blk=node.closest('[data-b]');
    const r=sel.getRangeAt(0).getBoundingClientRect();
    btn.style.top=(r.bottom+window.scrollY+8)+'px';
    btn.style.left=Math.max(8,Math.min(window.innerWidth-220, r.left))+'px';
    btn.style.display='block';
    btn.onclick=()=>{ addExcerpt(txt, blk?blk.getAttribute('data-b'):'0', (c.querySelector('h1')||{}).textContent||document.title); hide(); sel.removeAllRanges(); };
  };
  document.addEventListener('mouseup',()=>setTimeout(show,10));
  document.addEventListener('touchend',()=>setTimeout(show,10));
  document.addEventListener('scroll',hide,{passive:true});
}
function initExcerptList(){
  const box=$('#exlist'); if(!box) return;
  const render=()=>{
    const list=excerpts();
    if(!list.length){ box.innerHTML='<div class="empty">لسه مفيش مقتطفات. حدد جزء من أي مقال واضغط «أضف المقتطف للمفضلة».</div>'; return; }
    box.innerHTML=list.map((e,i)=>'<div class="excerpt"><p class="q">«'+e.text+'»</p><div class="m"><a href="'+window.SITE_BASE+'articles/'+e.id+'.html?h='+e.b+'">'+e.title+'</a><span>·</span><button data-x="'+i+'">حذف</button></div></div>').join('');
    box.querySelectorAll('button[data-x]').forEach(b=>b.onclick=()=>{ const l=excerpts(); l.splice(+b.getAttribute('data-x'),1); LS.set('excerpts',l); render(); });
  };
  render();
}
/* article page */
function initArticle(){
  const art=$('#content'); if(!art) return;
  applyFont(); applyTheme(); syncFavButtons();
  const id=document.body.getAttribute('data-id');
  $('#btnCopy')?.addEventListener('click',()=>copyText(art.innerText.trim()));
  $('#btnPrint')?.addEventListener('click',()=>window.print());
  $('#btnShare')?.addEventListener('click',shareArticle);
  $('#btnFav')?.addEventListener('click',()=>toggleFav(id));
  $('#btnBig')?.addEventListener('click',()=>stepFont(1));
  $('#btnSmall')?.addEventListener('click',()=>stepFont(-1));
  $('#btnTheme')?.addEventListener('click',toggleTheme);
  $('#btnAuto')?.addEventListener('click',toggleAuto);
  const sp=$('#speed'); if(sp){ sp.value=LS.get('speed',3); sp.addEventListener('input',()=>{ LS.set('speed',+sp.value); }); sp.addEventListener('change',()=>{ LS.set('speed',+sp.value); }); }
  // stop autoscroll when the reader takes over
  const inBar=e=>{ const b=$('#autobar'); return b && e.target && b.contains(e.target); };
  ['wheel','touchstart','keydown'].forEach(ev=>window.addEventListener(ev,e=>{ if(Auto.on && !inBar(e)) stopAuto(); },{passive:true}));
}
/* favorites page */
function initFavPage(){
  const box=$('#favlist'); if(!box) return;
  const render=async()=>{
    const f=favs(); const T=await loadTitles();
    const rows=T.filter(r=>f.includes(r[0]));
    if(!rows.length){ box.innerHTML='<div class="empty">لا توجد مقالات في المفضلة بعد. اضغط زر «المفضلة» في أي مقال.</div>'; return; }
    box.innerHTML='<ol class="artlist">'+rows.map(r=>`<li><a href="${window.SITE_BASE}articles/${r[0]}.html">${r[1]}</a></li>`).join('')+'</ol>';
  };
  render(); document.addEventListener('favchange',render);
}
/* export + backup */
function download(name, text, type){
  const b=new Blob([text],{type:type||'text/plain;charset=utf-8'});
  const u=URL.createObjectURL(b); const a=document.createElement('a');
  a.href=u; a.download=name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),1500);
}
async function exportExcerptsTxt(){
  const list=excerpts(); const T=await loadTitles();
  let out='مقتطفات محفوظة — بيان الإسلام للرد على الافتراءات والشبهات\n\n';
  list.forEach((e,i)=>{ out+=(i+1)+') '+e.text+'\n   — '+e.title+'\n   '+window.SITE_BASE+'articles/'+e.id+'.html\n\n'; });
  if(!list.length) out+='(لا توجد مقتطفات)\n';
  download('bayan-excerpts.txt', out);
  toast('تم تنزيل الملف النصي');
}
function exportBackup(){
  const data={v:1,at:new Date().toISOString(),favs:favs(),excerpts:excerpts(),pos:LS.get('pos',null),hist:hist(),font:LS.get('font',''),fs:LS.get('fs',3),theme:LS.get('theme','light'),speed:LS.get('speed',3)};
  download('bayan-backup-'+new Date().toISOString().slice(0,10)+'.json', JSON.stringify(data,null,1), 'application/json');
  toast('تم تنزيل النسخة الاحتياطية');
}
function importBackup(file){
  const fr=new FileReader();
  fr.onload=()=>{
    try{
      const d=JSON.parse(fr.result);
      if(!d || typeof d!=='object') throw new Error('bad');
      if(Array.isArray(d.favs)) LS.set('favs',d.favs);
      if(Array.isArray(d.excerpts)) LS.set('excerpts',d.excerpts);
      if(d.pos) LS.set('pos',d.pos);
      if(Array.isArray(d.hist)) LS.set('hist',d.hist);
      if(d.font!==undefined) LS.set('font',d.font);
      if(d.fs!==undefined) LS.set('fs',d.fs);
      if(d.theme) LS.set('theme',d.theme);
      if(d.speed!==undefined) LS.set('speed',d.speed);
      applyFont(); applyTheme(); applyFontFamily();
      toast('تم استرجاع النسخة الاحتياطية');
      document.dispatchEvent(new CustomEvent('favchange'));
      setTimeout(()=>location.reload(),900);
    }catch(e){ toast('الملف غير صالح'); }
  };
  fr.readAsText(file);
}
function initPrint(){
  var art=document.querySelector('article.article'); if(!art) return;
  var mk=function(){
    var old=document.querySelector('.print-foot'); if(old) old.remove();
    var f=document.createElement('div'); f.className='print-foot';
    var src=document.querySelector('.srclink a');
    var d=new Date();
    var date=d.toLocaleDateString('ar-EG',{year:'numeric',month:'long',day:'numeric'});
    f.innerHTML='<div>'+(src?('المصدر: '+src.getAttribute('href')):'')+'</div><div style="margin-top:1mm">بيان الإسلام للرد على الافتراءات والشبهات — طُبع في '+date+'</div>';
    var art2=document.querySelector('article.article');
    if(art2) art2.appendChild(f); else document.body.appendChild(f);
  };
  mk();
  window.addEventListener('beforeprint',mk);
  if(window.matchMedia){ var mq=window.matchMedia('print'); if(mq.addEventListener) mq.addEventListener('change',function(e){ if(e.matches) mk(); }); }
}
function initBackupUI(){
  $('#btnExpTxt')?.addEventListener('click',exportExcerptsTxt);
  $('#btnPrintFav')?.addEventListener('click',()=>window.print());
  $('#btnBackup')?.addEventListener('click',exportBackup);
  $('#btnRestore')?.addEventListener('click',()=>$('#fileRestore')?.click());
  $('#fileRestore')?.addEventListener('change',e=>{ if(e.target.files && e.target.files[0]) importBackup(e.target.files[0]); });
}
/* offline warm-up + install banner */
function warmState(){ return LS.get('warm',{i:0,done:false}); }
function initWarm(){
  if(!('serviceWorker' in navigator)) return;
  var st=warmState(); if(st.done) return;
  if(!navigator.onLine) return;
  var started=false;
  var step=function(){
    if(!navigator.onLine) { setTimeout(step, 20000); return; }
    loadTitles().then(function(T){
      var s2=warmState(); var i=s2.i||0;
      if(i>=T.length){ LS.set('warm',{i:T.length,done:true}); return; }
      var batch=T.slice(i,i+4);
      batch.forEach(function(r){ fetch(window.SITE_BASE+'articles/'+r[0]+'.html').catch(function(){}); });
      i+=batch.length; LS.set('warm',{i:i,done:false});
      var wait=document.hidden?3000:1200;
      setTimeout(step, wait);
    }).catch(function(){ setTimeout(step, 15000); });
  };
  var kick=function(){ if(started) return; started=true; setTimeout(step, 4000); };
  if('requestIdleCallback' in window) requestIdleCallback(kick,{timeout:6000}); else setTimeout(kick,6000);
}
function initInstall(){
  var st=LS.get('inst',{n:0,last:0});
  if(st.n>=3) return;
  if(window.matchMedia('(display-mode: standalone)').matches) return;
  if(window.navigator.standalone) return;
  var gap = st.n===0 ? 20000 : (st.n===1 ? 2*86400000 : 5*86400000);
  if(Date.now()-(st.last||0) < gap) return;
  var isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  var deferred=null;
  window.addEventListener('beforeinstallprompt',function(e){ e.preventDefault(); deferred=e; });
  var show=function(){
    if(document.getElementById('installCard')) return;
    var c=document.createElement('div');
    c.id='installCard';
    c.style.cssText='position:fixed;inset-inline:12px;bottom:14px;z-index:150;background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:14px 16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;max-width:520px;margin:auto';
    c.innerHTML='<div style="flex:1 1 200px"><b style="display:block;font-size:15px">ثبّت التطبيق على الشاشة الرئيسية</b><span style="font-size:13px;color:var(--muted)">'+(isIOS?'من زر المشاركة في سفاري اختر «إضافة إلى الشاشة الرئيسية».':'يفتح أسرع ويشتغل بدون إنترنت.')+'</span></div>'+
      (isIOS?'':'<button class="iconbtn" type="button" id="installGo" style="background:var(--brand);color:#fff;border-color:var(--brand)">تثبيت</button>')+
      '<button class="iconbtn" type="button" id="installNo">لاحقًا</button>';
    document.body.appendChild(c);
    var close=function(){ LS.set('inst',{n:(LS.get('inst',{n:0}).n||0)+1,last:Date.now()}); c.remove(); };
    var no=c.querySelector('#installNo'); if(no) no.onclick=close;
    var go=c.querySelector('#installGo');
    if(go) go.onclick=async function(){ if(deferred){ deferred.prompt(); try{ await deferred.userChoice; }catch(e){} deferred=null; LS.set('inst',{n:3,last:Date.now()}); c.remove(); } else { toast('من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية»'); } };
  };
  setTimeout(show, st.n===0 ? 20000 : 4000);
}
/* pwa */
function initPWA(){
  if('serviceWorker' in navigator){ navigator.serviceWorker.register(window.SITE_BASE+'sw.js',{scope:window.SITE_BASE}).catch(()=>{}); }
  let deferred=null; const btn=$('#btnInstall');
  window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); deferred=e; if(btn){ btn.style.display='inline-flex'; } });
  btn?.addEventListener('click',async()=>{ if(!deferred){ toast('لتثبيت التطبيق: من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية»'); return; } deferred.prompt(); await deferred.userChoice; deferred=null; btn.style.display='none'; });
  $('#btnOffline')?.addEventListener('click',async()=>{
    const st=$('#offlineStatus'); if(st) st.textContent='جاري التحميل…';
    const T=await loadTitles(); let n=0;
    for(const r of T){ try{ await fetch(window.SITE_BASE+'articles/'+r[0]+'.html',{cache:'no-cache'}); }catch(e){} n++; if(st&&n%25===0) st.textContent=`تم تحميل ${n} من ${T.length}`; }
    try{ await loadIndex(); }catch(e){}
    if(st) st.textContent='تم تحميل كل المقالات للقراءة بدون إنترنت.';
    toast('الموقع جاهز للعمل بدون إنترنت');
  });
}
document.addEventListener('DOMContentLoaded',()=>{
  applyFont(); applyTheme(); initSuggest(); initSearchPage(); initArticle(); initFavPage(); initPWA(); syncFavButtons();
  initPosSave(); initResume(); initSelection(); initExcerptList(); initSettings(); applyFontFamily(); initArticleHighlight(); initBackupUI(); initPrint(); initWarm(); initInstall();
});
