const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 const page=await browser.newPage({viewport:{width:360,height:800}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.setDefaultTimeout(6000);
 await page.goto(require('node:url').pathToFileURL(path.resolve('Aula-UAS.html')).href);
 const click=selector=>page.locator(selector).first().click();
 for(const [width,id] of [[320,'a1'],[360,'a2'],[390,'sts'],[430,'radio'],[1366,'sts']]){
   await page.setViewportSize({width,height:800});
   await click('#courses [data-id="'+id+'"]');
   await page.locator('.hero-drone').evaluate(el=>el.decode());
   assert(await page.locator('.hero-drone').isVisible());
   assert(await page.locator('#tabs button').evaluateAll(nodes=>nodes.every(el=>el.getBoundingClientRect().right<=innerWidth+1)));
   await page.screenshot({path:'screen-'+width+'.png'});
 }
 await page.setViewportSize({width:360,height:800});
 await click('#courses [data-id="radio"]');
 await click('[data-act="listen"]');
 await click('[data-act="check"]');
 await click('[data-act="endDrill"]');
 await click('[data-act="flash"]');
 await click('#drill summary');
 await click('#drill [data-act="evidence"]');
 await click('[data-act="closeEvidence"]');
 await click('[data-act="endDrill"]');
 await click('.launch');
 await click('[data-choice="0"]');
 await click('[data-id="maybe"]');
 await page.screenshot({path:'screen-test.png'});
 await click('[data-act="leave"]');
 await page.reload();
 await click('.launch');
 assert(await page.locator('.explanation').isVisible());
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
