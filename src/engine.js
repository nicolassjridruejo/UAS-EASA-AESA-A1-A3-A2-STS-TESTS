const Training = (() => {
  const day=86400000;
  const clone=x=>JSON.parse(JSON.stringify(x));
  function profile(p={}) {p=p&&typeof p==='object'?p:{};return {a1:!!(p.a1||p.a2),a2:!!p.a2,configured:!!p.configured};}
  const isCourse=(data,id)=>Object.prototype.hasOwnProperty.call(data.courses,id);
  function fresh(){return {version:3,plans:{},studied:{},appearance:'ion',motion:true,profile:profile(),items:{},history:[],stars:[],read:[],active:null,lastCourse:'sts'};}
  function stat(state,id){return state.items[id]||{seen:0,correct:0,wrong:0,streak:0,last:0,due:0,lastWrong:false};}
  function topics(data,course,p,all=false){return data.topics.filter(t=>t.course===course&&(all||course!=='sts'||!p.a2||Number(t.id.split('.')[1])<=5));}
  function config(data,course,p){const c=data.courses[course];const n=course==='sts'&&p.a2?30:c.exam;return {count:n,minutes:n,pass:Math.ceil(n*.75),topicIds:topics(data,course,p).map(t=>t.id)};}
  function pool(data,course,p,opts={}){const ids=new Set(topics(data,course,p,!!opts.all).map(t=>t.id));return data.questions.filter(q=>q.topics.some(t=>ids.has(t))&&(!opts.topic||q.topics.includes(opts.topic)));}
  function shuffled(a,rng=Math.random){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  const fingerprint=q=>(q.group||q.q).toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f\W_]/g,'');
  function weighted(qs,n,state,now,rng){return qs.map(q=>{const s=stat(state,q.id);const weight=1+(s.seen?0:4)+(s.lastWrong?6:0)+(s.due&&s.due<=now?3:0)+(s.seen?2*s.wrong/s.seen:0);return {q,v:Math.pow(Math.max(1e-10,rng()),1/weight)};}).sort((a,b)=>b.v-a.v).filter(({q},i,arr)=>!q.group||!arr.slice(0,i).some(x=>x.q.group===q.group)).slice(0,n).map(x=>x.q);}
  function examSample(qs,ids,n,rng){
    const out=[],used=new Set(),prints=new Set(),family={alphabet:0,acronym:0,phrase:0},caps={alphabet:2,acronym:3,phrase:3};
    const groups=ids.map(t=>shuffled(qs.filter(q=>q.topics.includes(t)),rng));
    function add(q,cap=true){const fp=fingerprint(q);if(used.has(q.id)||prints.has(fp)||(cap&&caps[q.family]&&family[q.family]>=caps[q.family]))return false;used.add(q.id);prints.add(fp);family[q.family]=(family[q.family]||0)+1;out.push(q);return true;}
    let moved=true;
    while(out.length<n&&moved){moved=false;for(const group of groups){while(group.length){const q=group.shift();if(add(q)){moved=true;break;}}if(out.length===n)break;}}
    if(out.length<n)for(const q of shuffled(qs,rng)){if(out.length===n)break;add(q);}
    return shuffled(out,rng);
  }
  function start(data,state,course,opts={},now=Date.now(),rng=Math.random){
    if(!isCourse(data,course))throw Error('Curso desconocido.');
    const mode=opts.mode||'adaptive',cfg=config(data,course,state.profile);
    let qs=pool(data,course,state.profile,mode==='exam'?{}:opts),n=mode==='exam'?cfg.count:Math.max(1,Math.min(80,Number(opts.count)||10));
    if(mode==='wrong')qs=qs.filter(q=>stat(state,q.id).lastWrong);
    if(mode==='new')qs=qs.filter(q=>!stat(state,q.id).seen);
    if(mode==='due')qs=qs.filter(q=>{const s=stat(state,q.id);return s.lastWrong||(s.due&&s.due<=now);});
    if(mode==='star')qs=qs.filter(q=>state.stars.includes(q.id));
    if(!qs.length)throw Error('No hay preguntas con estos filtros. Cambia de modo o materia.');
    const selected=mode==='exam'?examSample(qs,cfg.topicIds,n,rng):weighted(qs,Math.min(n,qs.length),state,now,rng);
    if(mode==='exam'&&selected.length!==n)throw Error('El banco no permite completar este simulacro con sus reglas.');
    const s={id:`${now}-${Math.floor(rng()*1e9)}`,course,mode,profile:clone(state.profile),index:0,started:now,deadline:mode==='exam'?now+cfg.minutes*60000:null,ended:false,result:null,
      entries:selected.map(q=>({id:q.id,order:shuffled([0,1,2,3],rng),choice:null,flag:false,recorded:false})),topicIds:mode==='exam'?cfg.topicIds:topics(data,course,state.profile,!!opts.all).map(t=>t.id)};
    state.active=s;state.lastCourse=course;return s;
  }
  function record(state,id,correct,now,course){
    (state.studied[course]??={})[id]=true;
    const s=clone(stat(state,id));s.seen++;s[correct?'correct':'wrong']++;s.streak=correct?s.streak+1:0;s.last=now;s.lastWrong=!correct;s.due=now+(correct?[1,3,7,21,45][Math.min(s.streak-1,4)]*day:600000);state.items[id]=s;}
  function expired(s,now=Date.now()){return !!(s&&!s.ended&&s.deadline&&now>=s.deadline);}
  function answer(state,s,index,choice,now=Date.now()){
    if(!s||s.ended||expired(s,now)||!Number.isInteger(choice)||choice<0||choice>3)return false;
    const e=s.entries[index];if(!e||(s.mode!=='exam'&&e.recorded))return false;
    e.choice=choice;
    if(s.mode!=='exam'){record(state,e.id,choice===0,now,s.course);e.recorded=true;}
    return true;
  }
  function finish(data,state,s,now=Date.now()){
    if(s.ended)return s.result;
    const counted=s.mode==='exam'?s.entries:s.entries.filter(e=>e.choice!==null);
    for(const e of counted)if(!e.recorded){record(state,e.id,e.choice===0,now,s.course);e.recorded=true;}
    const correct=counted.filter(e=>e.choice===0).length,total=counted.length;
    const result={id:s.id,course:s.course,mode:s.mode,date:now,correct,total,blank:s.entries.filter(e=>e.choice===null).length,pass:total>0&&correct/total>=.75,elapsed:Math.max(0,Math.min(now-s.started,s.deadline?s.deadline-s.started:Infinity)),entries:clone(s.entries),profile:clone(s.profile)};
    s.ended=true;s.result=result;
    if(!state.history.some(x=>x.id===s.id)){state.history.push(result);state.history=state.history.slice(-80);}
    return result;
  }
  function restore(data,input){
    const raw=input?.format==='aula-uas'?input.state:input;if(!raw||typeof raw!=='object'||!raw.items||typeof raw.items!=='object'||Array.isArray(raw.items))throw Error('No es una copia de progreso compatible.');
    const state=fresh(),known=new Set(data.questions.map(q=>q.id)),tids=new Set(data.topics.map(t=>t.id));
    const num=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?Math.min(n,1e14):0;
    state.profile=profile(raw.profile);
    state.motion=raw.motion!==false;
    state.appearance=['ion','amber','violet'].includes(raw.appearance)?raw.appearance:'ion';
    for(const [id,s] of Object.entries(raw.items)){if(!known.has(id)||!s||typeof s!=='object')continue;const correct=Math.floor(num(s.correct)),wrong=Math.floor(num(s.wrong));state.items[id]={seen:correct+wrong,correct,wrong,streak:Math.min(correct,Math.floor(num(s.streak))),last:num(s.last),due:num(s.due),lastWrong:typeof s.lastWrong==='boolean'?s.lastWrong:wrong>0};}
    state.stars=Array.isArray(raw.stars)?[...new Set(raw.stars.filter(id=>known.has(id)))]:[];
    state.read=Array.isArray(raw.read)?[...new Set(raw.read.filter(id=>tids.has(id)))]:[];
    if(isCourse(data,raw.lastCourse))state.lastCourse=raw.lastCourse;
    for(const h of (Array.isArray(raw.history)?raw.history:Array.isArray(raw.sessions)?raw.sessions:[]).slice(-80)){
      if(!h||typeof h!=='object')continue;const total=Math.floor(num(h.total)),correct=Math.floor(num(h.correct));if(total<1||total>1000||correct>total)continue;
      const entries=Array.isArray(h.entries)?h.entries.filter(e=>e&&known.has(e.id)&&Array.isArray(e.order)&&e.order.length===4&&new Set(e.order).size===4&&e.order.every(x=>[0,1,2,3].includes(x))&&(e.choice===null||[0,1,2,3].includes(e.choice))).map(e=>({id:e.id,choice:e.choice,order:[...e.order],flag:!!e.flag,recorded:true})):[];
      state.history.push({id:typeof h.id==='string'?h.id.slice(0,100):`import-${state.history.length}`,course:isCourse(data,h.course)?h.course:'a2',mode:h.mode==='exam'?'exam':'adaptive',date:num(h.date),correct,total,blank:num(h.blank),elapsed:num(h.elapsed),pass:correct/total>=.75,entries,profile:profile(h.profile)});
    }
    // Active sessions are accepted only from a version-3 backup with valid, unique question IDs.
    const a=raw.active;
    if(raw.version===3&&a&&!a.ended&&isCourse(data,a.course)&&['exam','adaptive','wrong','new','due','star'].includes(a.mode)&&Array.isArray(a.entries)&&a.entries.length>0&&a.entries.length<=80){
      const valid=a.entries.every(e=>e&&known.has(e.id)&&Array.isArray(e.order)&&e.order.length===4&&new Set(e.order).size===4&&e.order.every(x=>[0,1,2,3].includes(x))&&(e.choice===null||[0,1,2,3].includes(e.choice)))&&new Set(a.entries.map(e=>e.id)).size===a.entries.length;
      if(valid&&typeof a.id==='string'&&num(a.started)>0&&(a.mode!=='exam'||num(a.deadline)>num(a.started))){
        state.active={id:a.id.slice(0,100),course:a.course,mode:a.mode,profile:profile(a.profile),index:Math.min(a.entries.length-1,Math.floor(num(a.index))),started:num(a.started),deadline:a.mode==='exam'?num(a.deadline):null,ended:false,result:null,topicIds:topics(data,a.course,profile(a.profile),a.mode!=='exam').map(t=>t.id),entries:a.entries.map(e=>({id:e.id,order:[...e.order],choice:e.choice,flag:!!e.flag,rated:!!e.rated,recorded:a.mode!=='exam'&&e.choice!==null}))};
      }
    }
    for(const c of Object.keys(data.courses)){
      const plan=raw.plans?.[c];
      if(typeof plan==='string' && /^\d{4}-\d\d-\d\d$/.test(plan)&&Number.isFinite(Date.parse(plan))) state.plans[c]=plan;
      const map=state.studied[c]={};
      for(const id of known)if(raw.studied?.[c]?.[id]===true&&state.items[id])map[id]=true;
      for(const h of [...state.history,state.active]){
        if(!h||h.course!==c||h===state.active&&h.mode==='exam')continue;
        for(const e of h.entries)if(state.items[e.id]&&(h.mode==='exam'||e.choice!==null))map[e.id]=true;
      }
    }
    return state;
  }
  return {fresh,profile,stat,topics,config,pool,shuffled,start,answer,finish,expired,restore};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Training;
