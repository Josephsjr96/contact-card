const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/home/joe/Work/nuvren-studio/node_modules/playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');let server,browser;
(async()=>{
 server=http.createServer((req,res)=>{const file=path.join(root,new URL(req.url,'http://localhost').pathname);fs.readFile(file,(e,b)=>{if(e)return res.writeHead(404).end();res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(b)})});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 const context=await browser.newContext({permissions:['microphone'],viewport:{width:390,height:844},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/samples/spot-it/index.html');
 await page.evaluate(()=>{SPOT_MENU.showGame();document.getElementById('room-strip').hidden=false;window.voicePackets=[];window.voiceSession={socket:{readyState:1,bufferedAmount:0,send(data){voicePackets.push(data.byteLength)}},state:{you:0,players:[{name:'Me'},{name:'Friend <script>'}]}};SPOT_VOICE.setSession(voiceSession)});
 await page.locator('#voice-enable').click();await page.waitForFunction(()=>SPOT_VOICE.stats().enabled);
 assert.equal(await page.evaluate(()=>SPOT_VOICE.stats().micLive),false);
 await page.keyboard.down('c');await page.waitForFunction(()=>voicePackets.length>=2);assert.equal(await page.evaluate(()=>SPOT_VOICE.stats().micLive),true);
 await page.keyboard.up('c');assert.equal(await page.evaluate(()=>SPOT_VOICE.stats().micLive),false);const count=await page.evaluate(()=>voicePackets.length);await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>voicePackets.length),count);assert.equal(await page.evaluate(()=>voicePackets.every(n=>n===2560)),true);
 await page.keyboard.down('c');await page.evaluate(()=>dispatchEvent(new Event('blur')));assert.equal(await page.evaluate(()=>SPOT_VOICE.stats().micLive),false);await page.keyboard.up('c');
 await page.evaluate(()=>{const input=document.createElement('input');input.id='typing-test';document.body.appendChild(input);input.focus()});await page.keyboard.down('c');assert.equal(await page.evaluate(()=>SPOT_VOICE.stats().held),false);await page.keyboard.up('c');await page.locator('#typing-test').evaluate(el=>el.remove());
 await page.evaluate(()=>{const b=new ArrayBuffer(2561);new Uint8Array(b)[0]=1;SPOT_VOICE.receive(b)});await page.waitForFunction(()=>document.querySelector('.voice-speaker'));assert.equal(await page.locator('.voice-speaker').textContent(),'● Friend <script>');assert.equal(await page.locator('.voice-speaker script').count(),0);
 const bounds=await page.locator('#voice-chat').boundingBox();assert(bounds.x>=0&&bounds.x+bounds.width<=390);
 await page.locator('#voice-talk').hover();await page.mouse.down();assert.equal(await page.evaluate(()=>SPOT_VOICE.stats().held),true);await page.mouse.up();assert.equal(await page.evaluate(()=>SPOT_VOICE.stats().held),false);
 await page.keyboard.down('c');await page.evaluate(()=>SPOT_VOICE.setSession(null));assert.deepEqual(await page.evaluate(()=>SPOT_VOICE.stats()),{enabled:false,held:false,micLive:false,receiving:0});await page.keyboard.up('c');assert.equal(await page.locator('#voice-chat').isVisible(),false);
 // Re-enter and verify blocked microphone produces a retryable status.
 await page.evaluate(()=>{SPOT_VOICE.setSession(voiceSession);navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}});await page.locator('#voice-enable').click();await page.waitForFunction(()=>document.getElementById('voice-status').textContent.includes('blocked'));assert.equal(await page.locator('#voice-enable').isEnabled(),true);
 assert.deepEqual(errors,[]);console.log('PASS: mic opt-in, real worklet packets, hold/release C, blur safety, typing guard, playback, escaped names, touch hold, mobile bounds, cleanup and denied permission.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server?.close()});
