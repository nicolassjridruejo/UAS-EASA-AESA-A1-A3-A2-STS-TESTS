const assert=require('node:assert/strict'),fs=require('fs');
const T=require('../src/engine'),D=require('../src/courses.json');
const qs=D.questions=fs.readdirSync('src/questions').filter(f=>f.endsWith('.json')).flatMap(f=>require('../src/questions/'+f));
const byId=new Map(qs.map(q=>[q.id,q]));
assert.equal(qs.length,byId.size);
assert.equal(qs.length,new Set(qs.map(q=>q.q.toLowerCase().trim())).size);
for(const q of qs){
 assert.equal(new Set([q.ans,...q.wrongs]).size,4,q.id);
 assert(q.exp&&q.pages&&q.sources.length&&q.sources.every(k=>D.sources[k]),q.id);
 assert(q.topics.length&&q.topics.every(k=>D.topics.some(t=>t.id===k)),q.id);
}
for(const r of require('../src/evidence.json')) for(const id of r.ids)assert(byId.has(id));
const legacy=JSON.parse(require('child_process').execSync('base64 -d index.source.xz.b64 | xz -dc').toString().split('const DATA=')[1].split(';\n')[0]);
for(const q of legacy.questions)assert(byId.has(q.id),q.id);
let seed=97531;
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(const [course,a2,total] of [['a1',false,40],['a2',false,30],['sts',false,40],['sts',true,30],['radio',true,40]]){
 let passes=0,avg=0;
 for(let i=0;i<200;i++){
  const s=T.fresh();s.profile=T.profile({a1:true,a2});
  const e=T.start(D,s,course,{mode:'exam'},100,rng);
  assert.equal(e.entries.length,total);
  assert.equal(e.deadline,100+total*60000);
  assert.equal(new Set(e.entries.map(x=>byId.get(x.id).group||byId.get(x.id).q)).size,total);
  for(const id of e.topicIds)assert(e.entries.some(x=>byId.get(x.id).topics.includes(id)));
  e.entries.forEach((v,j)=>{
   const q=byId.get(v.id),a=[q.ans,...q.wrongs];
   T.answer(s,e,j,v.order.reduce((x,y)=>a[x].length>=a[y].length?x:y),101);
  });
  const result=T.finish(D,s,e,120);avg+=result.correct/total;passes+=Number(result.pass);
  assert.equal(T.finish(D,s,e,130),result);assert.equal(s.history.length,1);
 }
 console.log(course,a2,'longest',avg/2,'passes',passes);
 assert(avg/2<40 && passes===0);
}
const s=T.fresh(),e=T.start(D,s,'a2',{},123,rng);
T.answer(s,e,0,0,150);s.stars=[e.entries[0].id];delete s.studied;delete s.plans;
const restored=T.restore(D,JSON.parse(JSON.stringify({format:'aula-uas',state:s})));
assert.equal(T.answer(restored,restored.active,0,1,160),false);
assert(restored.studied.a2[s.stars[0]]);
assert.deepEqual(restored.items,s.items);
assert.deepEqual(restored.stars,s.stars);
const ex=T.start(D,restored,'radio',{mode:'exam'},200,rng);
assert.equal(T.answer(restored,ex,0,0,ex.deadline+1),false);
console.log('Migration, scoring, references and timing OK');
