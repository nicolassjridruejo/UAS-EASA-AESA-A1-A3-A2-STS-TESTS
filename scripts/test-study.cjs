const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('app/src/main/assets/index.html','utf8');
const read = name => JSON.parse(html.split('const '+name+'=')[1].split(';\n')[0]);
const data = read('DATA'), docs = read('MANUALS');
const training = vm.runInNewContext(html.slice(html.indexOf('const Training ='),html.indexOf("if(typeof module!=='undefined'"))+'\nTraining;');
const byID = new Map(data.questions.map(q=>[q.id,q]));
assert.equal(byID.size, data.questions.length);
assert.equal(data.questions.filter(q=>q.family==='case').length,36);
for (const [k,d] of Object.entries(docs)) {
  assert(html.includes('id="pdf-'+k+'">JVBER'));
  assert(d.pages.length>0);
}
for (const q of data.questions.filter(x=>x.evidence)) {
  const page=docs[q.sources[0]].pages[q.evidence.page-1].replace(/\s+/g,' ').trim();
  assert(page.includes(q.evidence.match),q.id);
}
for (const [route,hasA2,n] of [['a1',false,40],['a2',false,30],['sts',false,40],['sts',true,30],['radio',true,40]]) {
  const state=training.fresh();
  state.profile=training.profile({a2:hasA2,configured:true});
  for(let i=0;i<30;i++) {
    const s=training.start(data,state,route,{mode:'exam'});
    assert.equal(s.entries.length,n);
    assert.equal(s.deadline-s.started,n*60000);
    assert.equal(new Set(s.entries.map(x=>byID.get(x.id).q)).size,n);
    if(route==='sts'&&hasA2)assert(s.entries.every(e=>byID.get(e.id).topics.some(t=>/^sts\.[1-5]$/.test(t))));
    for(let j=0;j<Math.ceil(.75*n)-(i%2);j++)training.answer(state,s,j,0);
    assert.equal(training.finish(data,state,s).pass,i%2===0);
  }
  const session=training.start(data,state,route,{mode:'cases',count:40});
  assert(session.entries.every(e=>byID.get(e.id).evidence));
  assert(session.entries.length>0);
  training.answer(state,session,0,0);
  state.stars=['A2-158'];
  const old=training.restore(data,JSON.parse(JSON.stringify(state)));
  assert.equal(old.active.entries[0].choice,0);
  assert.equal(old.active.mode,'cases');
  assert.equal(old.stars[0],'A2-158');
}
console.log('OK',byID.size,'questions,',Object.keys(docs).length,'PDFs, 150 exams and 5 restored sessions');
