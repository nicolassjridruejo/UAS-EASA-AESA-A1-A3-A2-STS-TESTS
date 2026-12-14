// Runs in the browser adapter's closure. Text is escaped before it reaches HTML.
let libraryQuery='', libraryScope='', readingTerm='', libraryLimit=8;
const searchCache=new Map();
const compact=text=>String(text).replace(/\s+/g,' ').trim();
function markFragment(text,term,before=92,after=150){
  const pos=norm(text).indexOf(norm(term));
  if(!term||pos<0)return '';
  const end=pos+term.length, lo=Math.max(0,pos-before);
  return (lo?'…':'')+esc(text.slice(lo,pos))+'<mark>'+esc(text.slice(pos,end))+'</mark>'+
         esc(text.slice(end,end+after))+(end+after<text.length?'…':'');
}
function highlightQuote(hit){
  return hit.match?markFragment(hit.quote,hit.match,500,500):esc(hit.quote);
}
function documentMatch(text){
  const excerpt=markFragment(compact(text),readingTerm,130,220);
  return excerpt?'<aside class="study-focus"><strong>Pasaje localizado</strong><p>'+excerpt+'</p></aside>':'';
}
function caseDocuments(){
  return DATA.questions.filter(q=>q.evidence).map(q=>({
    id:q.id,anchor:q.id,title:q.concept+' · '+MANUALS[q.sources[0]].title+' · p. '+q.evidence.page,
    text:q.exp+' '+q.q+' '+q.ans,topic:q.concept,course:DATA.courses[q.topics[0].split('.')[0]].name
  }));
}
function openCaseSource(id){
  const q=Q.get(id);
  if(!q?.evidence||view==='quiz'&&state.active?.mode==='exam')return false;
  openEvidence(q);
  return true;
}
function libraryPanel(){
  const n=currentPool().filter(q=>q.family==='case').length;
  return `<section class="card library-panel">
    <div class="split"><h2>Buscar en los documentos</h2>${chip(Object.keys(MANUALS).length+' PDF · sin conexión','green')}</div>
    <div class="study-search">
      <input id="librarySearch" type="search" aria-label="Buscar en los PDF" value="${esc(libraryQuery)}" placeholder="Ej. isobaras, UAS.OPEN.030, artículo 34">
      <select id="libraryScope" aria-label="Documento de búsqueda"><option value="">Todos los documentos</option>
      ${Object.entries(MANUALS).map(([k,d])=>`<option value="${k}" ${libraryScope===k?'selected':''}>${esc(d.title)}</option>`).join('')}</select>
    </div>
    <div class="actions">${['Artículo 34','UAS.STS-02.020','Punto de rocío','EOBT'].map(t=>`<button class="miniButton" data-study="term" data-term="${t}">${t}</button>`).join('')}</div>
    <p class="help">El texto de EASA está en inglés. Prueba un código normativo o una frase breve. Para tablas e imágenes abre el PDF.</p>
    <div id="libraryResults" aria-live="polite"></div>
    <div class="split study-practice"><span>${n} casos prácticos con fuente en tu ruta</span><button data-study="cases">Practicar casos</button></div>
  </section>`;
}
function libraryResults(){
  const target=$('#libraryResults');
  if(!target)return;
  const needle=norm(compact(libraryQuery));
  if(needle.length<2){target.textContent=needle?'Escribe al menos dos caracteres.':'';return;}
  const rows=[];
  for(const [k,d] of Object.entries(MANUALS)){
    if(libraryScope&&libraryScope!==k)continue;
    if(!searchCache.has(k))searchCache.set(k,d.pages.map(p=>norm(compact(p))));
    searchCache.get(k).forEach((text,i)=>{
      const at=text.indexOf(needle);
      if(at<0)return;
      const contents=/\.{4,}/.test(text);
      rows.push({k,i,rank:(contents?2:0)+(docsForCourse().includes(k)?0:1),at});
    });
  }
  rows.sort((a,b)=>a.rank-b.rank||a.at-b.at);
  target.innerHTML=`<p class="small muted">${rows.length} páginas con coincidencias</p>`+
    rows.slice(0,libraryLimit).map(({k,i})=>`<button class="study-hit" data-study="read" data-doc="${k}" data-p="${i}"><b>${esc(MANUALS[k].title)} · p. ${i+1}</b><span>${markFragment(compact(MANUALS[k].pages[i]),needle)}</span></button>`).join('')+
    (rows.length>libraryLimit?'<button data-study="more">Ver más resultados</button>':'');
}
let libraryTimer;
document.addEventListener('input',e=>{
  if(e.target.id!=='librarySearch')return;
  libraryQuery=e.target.value; libraryLimit=8;
  clearTimeout(libraryTimer);libraryTimer=setTimeout(libraryResults,120);
});
document.addEventListener('change',e=>{
  if(e.target.id==='libraryScope'){libraryScope=e.target.value;libraryLimit=8;libraryResults();}
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-study]');
  if(!b)return;
  switch(b.dataset.study){
    case 'term':
      libraryScope=$('#libraryScope').value='';
      libraryQuery=$('#librarySearch').value=b.dataset.term;
      libraryLimit=8;libraryResults();break;
    case 'read':
      docKey=b.dataset.doc;docPage=Number(b.dataset.p);readingTerm=compact(libraryQuery);
      evidenceReturn='theory';go('reader');$('.study-focus')?.scrollIntoView({block:'center'});break;
    case 'more': libraryLimit+=8;libraryResults();break;
    case 'cases':startSession({mode:'cases',count:40});break;
  }
});
