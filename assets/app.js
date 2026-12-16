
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
function applyTheme(){ const t=LS.get('theme','light'); document.documentElement.setAttribute('data-theme',t); const b=$('#btnTheme'); if(b) b.classList.toggle('active',t==='dark'); }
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
  const r=await fetch(window.SITE_BASE+'data/titles.json',{cache:'force-cache'});
  TITLES=await r.json(); return TITLES;
}
async function loadIndex(){
  if(IDX) return IDX;
  if(IDX_STATE) return IDX_STATE;
  IDX_STATE=(async()=>{
    const r=await fetch(window.SITE_BASE+'data/search-index.json',{cache:'force-cache'});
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
function highlight(txt,q){
  if(!q) return txt;
  const t=AR_NORM(txt), nq=AR_NORM(q);
  const i=t.indexOf(nq);
  if(i<0) return txt;
  return txt.slice(0,i)+'<mark>'+txt.slice(i,i+nq.length)+'</mark>'+txt.slice(i+nq.length);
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
  const render=async()=>{
    const q=input.value.trim();
    if(q.length<2){ box.innerHTML='<div class="empty">اكتب كلمتين على الأقل للبحث في '+(window.TOTAL||'')+' مقال.</div>'; return; }
    box.innerHTML='<div class="empty">جاري البحث…</div>';
    if(!window.__idxReady){ box.innerHTML='<div class="empty">جاري تحميل فهرس البحث…</div>'; await loadIndex(); window.__idxReady=true; }
    const {res}=await searchAll(q,scope.value);
    if(!res.length){ box.innerHTML='<div class="empty">لا نتائج مطابقة لـ «'+q+'».</div>'; return; }
    box.innerHTML='<div class="empty" style="padding:6px">'+res.length+' نتيجة</div>'+res.map(r=>`<div class="res"><h3><a href="${window.SITE_BASE}articles/${r.id}.html">${highlight(r.title,q)}</a></h3><div class="m">${r.gname} · ${r.topicName}</div>${r.snip?'<p>'+highlight(r.snip,q)+'</p>':''}</div>`).join('');
  };
  input.addEventListener('input',()=>{ clearTimeout(t); t=setTimeout(render,220); });
  scope.addEventListener('change',render);
  render();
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
  const sp=$('#speed'); if(sp){ sp.value=LS.get('speed',3); sp.addEventListener('input',()=>{ LS.set('speed',+sp.value); }); }
  // stop autoscroll when the reader takes over
  ['wheel','touchstart','keydown'].forEach(ev=>window.addEventListener(ev,()=>{ if(Auto.on) stopAuto(); },{passive:true}));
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
/* pwa */
function initPWA(){
  if('serviceWorker' in navigator){ navigator.serviceWorker.register(window.SITE_BASE+'sw.js',{scope:window.SITE_BASE}).catch(()=>{}); }
  let deferred=null; const btn=$('#btnInstall');
  window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); deferred=e; if(btn){ btn.style.display='inline-flex'; } });
  btn?.addEventListener('click',async()=>{ if(!deferred){ toast('لتثبيت التطبيق: من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية»'); return; } deferred.prompt(); await deferred.userChoice; deferred=null; btn.style.display='none'; });
  $('#btnOffline')?.addEventListener('click',async()=>{
    const st=$('#offlineStatus'); if(st) st.textContent='جاري التحميل…';
    const T=await loadTitles(); let n=0;
    for(const r of T){ try{ await fetch(window.SITE_BASE+'articles/'+r[0]+'.html',{cache:'force-cache'}); }catch(e){} n++; if(st&&n%25===0) st.textContent=`تم تحميل ${n} من ${T.length}`; }
    try{ await loadIndex(); }catch(e){}
    if(st) st.textContent='تم تحميل كل المقالات للقراءة بدون إنترنت.';
    toast('الموقع جاهز للعمل بدون إنترنت');
  });
}
document.addEventListener('DOMContentLoaded',()=>{
  applyFont(); applyTheme(); initSuggest(); initSearchPage(); initArticle(); initFavPage(); initPWA(); syncFavButtons();
  initPosSave(); initResume(); initSelection(); initExcerptList();
});
