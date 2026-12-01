// Real isolated Cloudflare room runtime with the current local game frontend.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/home/joe/Work/nuvren-studio/node_modules/playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const API=process.env.PVP_API_URL||'https://nuvren-spot-it-test-pvp.josephsanjari1996.workers.dev';
const root=path.resolve(__dirname,'..');let server,browser;
async function phase(page,value){await page.waitForFunction(value=>pvp?.state?.phase===value,value,{timeout:20000})}
(async()=>{
 server=http.createServer((req,res)=>{let name=new URL(req.url,'http://localhost').pathname;if(name.endsWith('/'))name+='index.html';const file=path.resolve(root,'.'+name);if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(error,data)=>{if(error)return res.writeHead(404).end();res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':'text/html');res.end(file.endsWith('/pvp.js')?data.toString().replace('https://spot-it-pvp.josephsanjari1996.workers.dev',API):data)})});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=process.env.BASE_URL||'http://127.0.0.1:'+server.address().port+'/';
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const a=await browser.newContext({reducedMotion:'reduce'}),b=await browser.newContext({reducedMotion:'reduce',viewport:{width:390,height:844},isMobile:true,hasTouch:true}),host=await a.newPage(),guest=await b.newPage(),errors=[];
 for(const page of [host,guest])page.on('pageerror',e=>errors.push(e.message));
 await host.goto(base+'samples/spot-it/');await host.locator('#menu-pvp').click();await host.locator('#player-name').fill('Nix monitor test');await host.locator('#room-submit').click();await phase(host,'waiting');
 const link=await host.locator('#room-link').inputValue(),room=new URL(link).searchParams.get('room');await guest.goto(link);await guest.locator('#player-name').fill('Guest <img>');await guest.locator('#join-room').click();await phase(guest,'waiting');
 assert.equal(await host.evaluate(()=>pvp.state.card.length),0);assert.equal(await guest.evaluate(()=>pvp.state.table.length),0);
 await host.locator('#start-button').click();await guest.locator('#start-button').click();await host.waitForFunction(()=>pvp.state.players.every(p=>p.ready));await host.locator('#start-button').click();await phase(host,'countdown');assert.equal(await host.evaluate(()=>pvp.state.card.length),0);await phase(host,'playing');await phase(guest,'playing');
 await host.waitForTimeout(300);const symbol=await host.evaluate(()=>pvp.state.card.find(s=>pvp.state.table.includes(s)));await host.locator('#p1-card [data-s="'+symbol+'"]').click();await host.locator('#table-card [data-s="'+symbol+'"]').click();await phase(host,'reveal');await phase(host,'playing');assert.equal(await host.evaluate(()=>pvp.state.players[0].score),1);
 for(const page of [host,guest])await page.evaluate(()=>{window.alarmCount=0;addEventListener('spotit:cue',e=>{if(e.detail==='alarm')alarmCount++})});
 await guest.evaluate(()=>{for(let n=0;n<40;n++)pvp.socket.send(JSON.stringify({type:'sync',name:'Innocent host'}))});await guest.waitForTimeout(600);assert.equal(await host.evaluate(()=>pvp.state.phase),'playing','One burst must not stop play: '+JSON.stringify(await host.evaluate(()=>pvp.state.monitoring)));await guest.waitForTimeout(3000);await guest.evaluate(()=>{for(let n=0;n<40;n++)pvp.socket.send(JSON.stringify({type:'sync',name:'Innocent host'}))});await phase(host,'review');await phase(guest,'review');
 for(const page of [host,guest]){assert.equal(await page.evaluate(()=>roundActive),false);assert.equal(await page.locator('#fair-play-player').textContent(),'Activity flagged from Guest <img>');assert.equal(await page.locator('#fair-play-player img').count(),0);assert.match(await page.locator('#fair-play-reason').innerText(),/Repeated abnormal request bursts/);assert.equal(await page.evaluate(()=>alarmCount),1)}
 assert.equal(await guest.locator('#fair-play-resume').isVisible(),false);assert.equal(await host.locator('#fair-play-resume').isVisible(),true);
 const scores=await host.evaluate(()=>pvp.state.players.map(p=>p.score));await host.evaluate(()=>pvp.socket.send(JSON.stringify({type:'claim',round:pvp.state.round,symbol:pvp.state.card.find(s=>pvp.state.table.includes(s))})));await host.waitForTimeout(250);assert.deepEqual(await host.evaluate(()=>pvp.state.players.map(p=>p.score)),scores);
 await host.locator('.player-chip:not(.self)').click();assert.equal(await host.evaluate(()=>alarmCount),1,'Repeated state renders must not repeat alarm');
 assert.equal(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 fs.mkdirSync(path.join(root,'qa/spot-it-monitor'),{recursive:true});await guest.screenshot({path:path.join(root,'qa/spot-it-monitor/mobile-review.png'),fullPage:true});
 await guest.reload();await phase(guest,'review');assert.equal(await guest.evaluate(()=>roundActive),false,'Reconnect cannot clear server review');
 await guest.evaluate(()=>pvp.socket.send(JSON.stringify({type:'review_resume'})));await guest.waitForTimeout(250);assert.equal(await guest.evaluate(()=>pvp.state.phase),'review');
 await host.locator('#fair-play-resume').click();await phase(host,'playing');await phase(guest,'playing');assert.equal(await host.locator('#fair-play-alert').isVisible(),false);assert.deepEqual(await host.evaluate(()=>pvp.state.players.map(p=>p.score)),scores);
 await host.locator('#leave-room').click();assert.equal(await host.locator('#fair-play').isVisible(),false);assert.deepEqual(errors,[]);
 console.log('PASS: hidden unopened cards, normal scoring, one-burst tolerance, separated-burst review and single alarm, spoof-resistant attribution, escaped names, frozen scores, refresh persistence, host-only resume, mobile layout and leaving. Audit room: '+room);
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server?.close()});
