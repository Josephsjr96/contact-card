const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/home/joe/Work/nuvren-studio/node_modules/playwright');
const assert=require('node:assert/strict');let browser;
const base=process.env.BASE_URL||'https://nuvren-spot-it-test.josephsanjari1996.workers.dev/';
async function room(page,name,link){await page.goto(link||base+'samples/spot-it/');if(!link)await page.locator('#menu-pvp').click();await page.locator('#player-name').fill(name);await page.locator(link?'#join-room':'#room-submit').click();await page.waitForFunction(()=>pvp?.state&&pvp.socket.readyState===1)}
async function monitor(page){await page.evaluate(()=>{window.receivedVoice=0;window.nonzeroVoice=false;pvp.socket.addEventListener('message',e=>{if(e.data instanceof ArrayBuffer){receivedVoice++;const values=new Int16Array(e.data.slice(1));nonzeroVoice ||= values.some(v=>v!==0)}})})}
(async()=>{
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 const errors=[],pages=[];
 for(let i=0;i<3;i++){const ctx=await browser.newContext({permissions:['microphone'],viewport:{width:i===1?390:1280,height:900},reducedMotion:'reduce'}),page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));pages.push(page)}
 const [host,guest,outsider]=pages;
 await room(host,'Voice host');const link=await host.locator('#room-link').inputValue();await room(guest,'Voice friend',link);await room(outsider,'Other room');
 for(const page of pages)await monitor(page);
 for(const page of [host,guest]){await page.locator('#voice-enable').click();await page.waitForFunction(()=>SPOT_VOICE.stats().enabled);assert.equal(await page.evaluate(()=>SPOT_VOICE.stats().micLive),false)}
 await host.keyboard.down('c');await guest.waitForFunction(()=>receivedVoice>=3&&nonzeroVoice&&SPOT_VOICE.stats().receiving>0,{timeout:15000});assert.equal(await guest.locator('.voice-speaker').textContent(),'● Voice host');
 await host.keyboard.up('c');await guest.waitForTimeout(500);let count=await guest.evaluate(()=>receivedVoice);await guest.waitForTimeout(350);assert.equal(await guest.evaluate(()=>receivedVoice),count,'release stops network speech');
 assert.equal(await host.evaluate(()=>receivedVoice),0,'no echo');assert.equal(await outsider.evaluate(()=>receivedVoice),0,'rooms are isolated');
 await guest.locator('#voice-talk').hover();await guest.mouse.down();await host.waitForFunction(()=>receivedVoice>=2&&nonzeroVoice);await guest.mouse.up();assert.equal(await guest.evaluate(()=>SPOT_VOICE.stats().micLive),false);
 await host.keyboard.down('c');await host.evaluate(()=>dispatchEvent(new Event('blur')));assert.equal(await host.evaluate(()=>SPOT_VOICE.stats().micLive),false);await host.keyboard.up('c');
 await guest.reload();await guest.waitForFunction(()=>pvp?.state&&pvp.socket.readyState===1);assert.equal(await guest.evaluate(()=>SPOT_VOICE.stats().enabled),false,'refresh requires voice opt-in again');
 await host.locator('#leave-room').click();assert.equal(await host.evaluate(()=>SPOT_VOICE.stats().micLive),false);assert.equal(await host.locator('#voice-chat').isVisible(),false);
 assert.deepEqual(errors,[]);console.log('PASS hosted: bidirectional nonzero PCM captured and played through the room host, release stops traffic, no echo, room isolation, mobile Talk, blur cleanup, reconnect opt-in and leaving.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close()});
