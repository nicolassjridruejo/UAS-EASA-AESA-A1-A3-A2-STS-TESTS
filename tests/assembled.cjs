const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
for(const file of ['app/src/main/assets/index.html','Aula-UAS.html']){
 const html=fs.readFileSync(file,'utf8');
 const scripts=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
 assert(scripts.length>=2);
 scripts.forEach(s=>new vm.Script(s));
 assert(html.includes('function coaching()')&&!html.includes('@@APP@@'));
 assert.equal((html.match(/id="pdf-/g)||[]).length,10);
 if(file==='Aula-UAS.html')assert(!html.includes('src="/assistant/'));
 console.log(file,scripts.length);
}
