const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/home/joe/Work/nuvren-studio/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'qa','spot-it-difficulty');let server,browser;
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 server=require('node:http').createServer((req,res)=>{
  let name=new URL(req.url,'http://localhost').pathname;if(name.endsWith('/'))name+='index.html';
  const file=path.resolve(root,'.'+decodeURIComponent(name));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  fs.readFile(file,(error,data)=>{if(error)return res.writeHead(404).end();res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(data)});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url=process.env.GAME_URL||'http://127.0.0.1:'+server.address().port+'/samples/spot-it/';
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
 for(const [mode,count,pace] of [['easy',10,6500],['normal',10,4500],['crazy',20,2800]]){
  await page.locator('input[name="game-difficulty"][value="'+mode+'"]').check();
  await page.locator('#menu-solo').click();await page.evaluate(()=>stopTimers());
  assert.deepEqual(await page.evaluate(()=>[PER_CARD,aiTotal]),[count,pace]);
  assert.equal(await page.locator('.card .symbol').count(),count*3);
  assert.ok((await page.locator('#game-difficulty').innerText()).includes(count+' items'));
  assert.ok(await page.evaluate(()=>[p1CardEl,aiCardEl].every(card=>[...card.querySelectorAll('.symbol')].filter(el=>[...tableEl.querySelectorAll('.symbol')].some(other=>other.dataset.s===el.dataset.s)).length===1)));
  const match=await page.evaluate(()=>window.eval('match'));
  await page.locator('#p1-card [data-s="'+match+'"]').click();await page.locator('#table-card [data-s="'+match+'"]').click();
  assert.equal(await page.locator('#p1-score').innerText(),'1');await page.evaluate(()=>stopTimers());
  await page.locator('#menu-button').click();assert.equal(await page.locator('input[value="'+mode+'"]').isChecked(),true);
 }
 assert.equal(await page.evaluate(()=>{for(const count of [10,20])for(let i=0;i<1000;i++){const[a,b]=generatePair(SYMBOLS[i%SYMBOLS.length],count);if(a.length!==count||b.length!==count||new Set(a).size!==count||new Set(b).size!==count||a.filter(s=>b.includes(s)).length!==1)return false}return true}),true);
 const crazy=page.locator('.crazy-title .bloody-title');assert.equal(await crazy.evaluate(el=>getComputedStyle(el,'::after').content),'""');
 await page.screenshot({path:path.join(out,'menu.png'),fullPage:true});
 await page.locator('#menu-solo').click();await page.evaluate(()=>stopTimers());
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.card')].every(card=>{
   const c=card.getBoundingClientRect(),symbols=[...card.querySelectorAll('.symbol')].map(el=>el.getBoundingClientRect());
   return symbols.length===20&&symbols.every(b=>b.x>=c.x-1&&b.y>=c.y-1&&b.right<=c.right+1&&b.bottom<=c.bottom+1);
  })),'All 20 symbol targets fit within each card at '+width);
  if(width===390)await page.screenshot({path:path.join(out,'crazy-mobile.png'),fullPage:true});
 }
 // The selected mode must reach room creation rather than changing only the UI.
 await page.locator('#menu-button').click();let body;
 await page.route('**/rooms',route=>{body=route.request().postDataJSON();return route.fulfill({status:503,json:{error:'Isolated request check'}})});
 await page.locator('#menu-pvp').click();await page.locator('#player-name').fill('Mode test');await page.locator('#room-submit').click();
 await page.locator('#room-error').filter({hasText:'Isolated request check'}).waitFor();assert.equal(body.difficulty,'crazy');
 assert.deepEqual(errors,[]);
 console.log('PASS: three difficulty modes, card sizes and pacing, 2,000 pair invariants, real matching, dripping title, four responsive sizes, and host mode forwarding. Room creation mocked.');
})().catch(error=>{console.error(error);process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(server)await new Promise(resolve=>server.close(resolve))});
