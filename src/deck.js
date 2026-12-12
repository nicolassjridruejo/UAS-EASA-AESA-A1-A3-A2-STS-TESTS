const reviewed=new Map(DATA.evidence.flatMap(row=>row.ids.map(id=>[id,row])));
function verified(q){
 const r=reviewed.get(q.id);
 if(!r?.page)return r;
 const text=MANUALS[r.source]?.pages[r.page-1]||'';
 return norm(text).replace(/\s/g,'').includes(norm(r.anchor).replace(/\s/g,''))?r:null;
}
function citationLabel(q){
 return verified(q)?'Referencia revisada':evidenceSource(q)?'Localización automática':'Pendiente de cotejo';
}
function reviewedPanel(q,r){
 const manual=MANUALS[r.source], url=r.url||DATA.sources[r.source].url+'#page='+r.page;
 const location=r.where||manual.title+' · pág. '+r.page;
 const raw=r.page?manual.pages[r.page-1]:'';
 let pos=norm(raw).indexOf(norm(r.anchor||''));if(pos<0)pos=0;
 const start=Math.max(0,raw.lastIndexOf('\n',pos-1)+1);
 return `<p class="eyebrow">Referencia revisada · ${esc(q.id)}</p><h2>${esc(q.concept)}</h2>
 <p class="evidence-location">${esc(location)}</p>
 ${raw?`<blockquote class="evidence-quote">${esc(raw.slice(start,pos+340))}…</blockquote>`:''}
 <p>${esc(r.note)}</p><p><b>Respuesta:</b> ${esc(q.ans)}</p>
 <div class="actions">${raw?`<button data-act="evidencePage" data-id="${r.source}" data-page="${r.page-1}">Página completa</button>`:''}
 <a href="${esc(url)}" target="_blank" rel="noopener">Original ↗</a>
 <button class="primary" data-act="closeEvidence">Volver a la pregunta</button></div>`;
}
function reviewedSummary(){
 const n=DATA.questions.filter(verified).length;
 return `<section class="deck"><h2>Comprobación de fuentes</h2><p>${n} de ${DATA.questions.length} con referencia revisada individualmente. El resto ofrece orientación, no prueba documental verificada. El syllabus STS enumera objetivos; no siempre desarrolla las respuestas.</p>
 <details><summary>Identificación de los PDF · SHA-256</summary>${Object.values(MANUALS).map(d=>`<p>${esc(d.title)} · ${d.pages.length} págs.<br><code>${esc(d.sha256||'No integrado')}</code></p>`).join('')}</details></section>`;
}
function diagram(q){
 if(!q.plot)return '';
 const flags=Math.floor(q.plot/50),long=Math.floor(q.plot%50/10),short=q.plot%10/5;
 let x=272,paths='';
 if(flags){paths+='<path d="M272 78 L249 28 L231 78 Z" fill="currentColor"/>';x-=52;}
 for(let i=0;i<long;i++,x-=26)paths+='<path d="M'+x+' 78 l-23 -50"/>';
 if(short)paths+='<path d="M'+x+' 78 l-11.5 -25"/>';
 return '<svg viewBox="0 0 330 108" class="windplot" role="img" aria-label="Viento: '+flags+' triángulos, '+long+' barbas largas, '+short+' cortas"><g stroke="currentColor" fill="none" stroke-width="4" stroke-linecap="round"><circle cx="55" cy="78" r="11"/><path d="M66 78 H272"/>'+paths+'</g></svg>';
}
function coaching(){
 const pool=currentPool(), m=metrics(pool);
 const direct=pool.filter(q=>state.studied[course]?.[q.id]).length;
 const plan=state.plans[course],now=new Date(),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
 const days=Math.ceil((Date.parse(plan)-today)/86400000);
 const daily=Math.ceil((m.total-m.seen)/Math.max(1,days));
 const topic=currentTopics().map(t=>({t,miss:pool.filter(q=>q.topics.includes(t.id)&&state.items[q.id]?.lastWrong).length})).sort((a,b)=>b.miss-a.miss)[0];
 const stages=[0,0,0,0,0];
 for(const q of pool){
   const s=state.items[q.id];
   stages[!s?.seen?0:s.lastWrong||!s.streak?1:Math.min(4,1+s.streak)]++;
 }
 return `<section class="deck">
 <p class="eyebrow">Dragonfly / Plan de estudio</p>
 <div class="brief">${topic.miss?`<b>${esc(topic.t.title)}</b> · ${topic.miss} fallos pendientes <button data-act="focus" data-id="${topic.t.id}">Repasar fallos</button>`:m.due?`<button data-act="quick" data-mode="due">Repasar ${m.due} pendientes</button>`:'Sin fallos pendientes. Prueba una ronda sin opciones.'}</div>
 <div class="actions"><button data-act="flash">Tarjetas</button>${course==='radio'?'<button data-act="listen">Dictado de indicativos</button>':''}</div>
 <details ${view==='progress'?'open':''}><summary>Objetivo y dominio · ${direct} practicadas aquí</summary>
 <p>${m.seen-direct} vistas en otro curso o sin origen registrado en una copia anterior. El dominio se comparte entre cursos.</p>
 <div class="stages">${['Nuevas','Iniciadas','En curso','Consolidadas','Dominadas'].map((l,i)=>`<span>${l} <b>${stages[i]}</b></span>`).join('')}</div>
 <p>Tras el primer, segundo y tercer acierto consecutivo subes de nivel. Un fallo reinicia la racha.</p>
 <label>Fecha de examen <input id="targetDay" type="date" value="${esc(plan||'')}"></label>
 <p>${!plan?'Elige una fecha para calcular tu ritmo.':days<0?'Fecha pasada. Elige otra fecha.':`${days?days+' días':'Hoy'} · ${daily} nuevas al día + ${m.due} repasos pendientes.`}</p></details></section>`;
}
let cards=[],cardIndex=0,callSign='';
function showDrill(audio=false){
 let el=$('#drill');
 if(!el){el=document.createElement('dialog');el.id='drill';document.body.append(el);el.onclose=()=>window.speechSynthesis?.cancel();}
 const q=cards[cardIndex];
 el.innerHTML=`<p class="eyebrow">${audio?'Radio · Dictado':'Tarjetas · '+(cardIndex+1)+' / '+cards.length}</p>
 ${audio?'<p>Escucha el indicativo y escribe las cuatro letras, sin espacios.</p><button data-act="play">Reproducir</button> <input aria-label="Indicativo" id="callsign" maxlength="4" autocomplete="off"><button data-act="check">Comprobar</button><p id="voiceMsg" role="status"></p>':`<h2>${esc(q.q)}</h2>${diagram(q)}<details><summary>Ver respuesta</summary><p>${esc(q.ans)}</p><p>${esc(q.exp)}</p>${sourceLinks(q)}</details><p class="small">Autoestudio · no cambia el progreso del test.</p>`}
 <div class="actions"><button data-act="endDrill">Cerrar</button><button class="primary" data-act="${audio?'listen':'another'}">${!audio&&cardIndex===cards.length-1?'Finalizar':'Siguiente'}</button></div>`;
 if(!el.open)el.showModal();
}
function deckAction(a,id){
 if(a==='focus')startSession({mode:'wrong',topic:id,count:20});
 if(a==='flash'){cards=Training.shuffled(currentPool()).slice(0,10);cardIndex=0;showDrill();}
 if(a==='another'){if(++cardIndex===cards.length)$('#drill').close();else showDrill();}
 if(a==='endDrill')$('#drill').close();
 if(a==='listen'){
   window.speechSynthesis?.cancel();
   callSign=Training.shuffled(DATA.phonetic).slice(0,4);
   showDrill(true);
 }
 if(a==='play'){
   const msg=$('#voiceMsg'),speech=window.speechSynthesis;
   const voice=speech?.getVoices().find(v=>v.localService&&/^en/i.test(v.lang));
   const words=callSign.map(x=>x[1]).join(', ');
   if(!voice){msg.textContent='Sin voz inglesa local. Deletreo visual: '+words;return;}
   speech.cancel();const u=new SpeechSynthesisUtterance(words);u.voice=voice;u.rate=.8;
   u.onerror=()=>{msg.textContent='Deletreo visual: '+words;};speech.speak(u);
 }
 if(a==='check'){
   const expected=callSign.map(x=>x[0]).join('');
   $('#voiceMsg').textContent=$('#callsign').value.trim().toUpperCase()===expected?'Correcto · '+expected:'El indicativo era '+expected;
 }
 if(a==='confidence'){
   const e=state.active?.entries[state.active.index];
   if(!e?.recorded||state.active.mode==='exam'||e.choice!==0)return;
   const item=state.items[e.id];
   if(item.last>state.active.started && !e.rated){
     if(id!=='sure'){item.streak=0;item.due=item.last+(id==='guess'?600000:3600000);}
     e.rated=true;save();renderQuiz();
   }
 }
}
function confidence(e){
 if(e.choice!==0)return '';
 if(e.rated)return '<p>Confianza registrada.</p>';
 return '<p>¿Con qué seguridad respondiste?</p><div class="actions"><button data-act="confidence" data-id="guess">Azar · 10 min</button><button data-act="confidence" data-id="maybe">Dudas · 1 h</button><button data-act="confidence" data-id="sure">Seguro</button></div>';
}
