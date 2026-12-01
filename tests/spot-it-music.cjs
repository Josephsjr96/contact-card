const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/home/joe/Work/nuvren-studio/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');let server,browser;
(async()=>{
 server=require('node:http').createServer((req,res)=>{
  let name=new URL(req.url,'http://localhost').pathname;if(name.endsWith('/'))name+='index.html';
  const file=path.resolve(root,'.'+decodeURIComponent(name));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  fs.readFile(file,(error,data)=>{if(error)return res.writeHead(404).end();res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(data)});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 const page=await browser.newPage({reducedMotion:'reduce'}),errors=[],requests=[];
 page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>requests.push(request.url()));
 // Exercise player lifecycle without relying on YouTube availability or playing external audio.
 await page.route('https://www.youtube.com/iframe_api',route=>route.fulfill({contentType:'text/javascript',body:`
 window.musicCalls=[];
 window.YT={Player:class{
  constructor(id,options){
   window.musicOptions=options;this.state=2;this.options=options;window.musicPlayer=this;
   this.frame=document.createElement('iframe');this.frame.src='about:blank';document.getElementById(id).replaceWith(this.frame);
   setTimeout(()=>options.events.onReady({target:this}),0);
  }
  getIframe(){return this.frame} getPlayerState(){return this.state}
  setVolume(value){musicCalls.push(['volume',value])}
  playVideo(){this.state=1;musicCalls.push(['play']);this.options.events.onStateChange({data:1})}
  pauseVideo(){this.state=2;musicCalls.push(['pause']);this.options.events.onStateChange({data:2})}
  destroy(){musicCalls.push(['destroy']);this.frame.remove()}
 }};window.onYouTubeIframeAPIReady();` }));
 await page.goto('http://127.0.0.1:'+server.address().port+'/samples/spot-it/');
 assert.equal(requests.filter(url=>url.includes('youtube.com')).length,0,'No YouTube request before opt-in');
 const toggle=page.getByRole('button',{name:'Music',exact:true});
 await toggle.click();await page.waitForFunction(()=>window.musicCalls?.length>0);
 assert.deepEqual(await page.evaluate(()=>musicCalls),[['volume',15]],'Low volume, no autoplay');
 assert.equal(await page.evaluate(()=>musicOptions.videoId),'8GW6sLrK40k');
 assert.equal(await page.evaluate(()=>musicOptions.playerVars.loop),1);
 await page.locator('#menu-solo').click();
 await page.evaluate(()=>musicPlayer.playVideo());
 await page.locator('#sound-toggle').click();
 assert.equal(await page.evaluate(()=>musicPlayer.state),1,'Effects mute is independent');
 await page.locator('#pause-button').click();assert.equal(await page.evaluate(()=>musicPlayer.state),2);
 await page.locator('#pause-button').click();assert.equal(await page.evaluate(()=>musicPlayer.state),1);
 await page.evaluate(()=>{document.getElementById('music-volume').value=24;document.getElementById('music-volume').dispatchEvent(new Event('input'))});
 assert.deepEqual(await page.evaluate(()=>musicCalls.at(-1)),['volume',24]);
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});
 assert.equal(await page.evaluate(()=>musicPlayer.state),2);
 await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
 assert.equal(await page.evaluate(()=>musicPlayer.state),2,'Hidden solo game stays paused');
 await page.locator('#pause-button').click();assert.equal(await page.evaluate(()=>musicPlayer.state),1);
 await page.evaluate(()=>SPOT_SOUND.play('win'));assert.equal(await page.evaluate(()=>musicPlayer.state),2);
 for(const width of [320,390,1366]){
  await page.setViewportSize({width,height:900});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Music panel fits '+width);
 }
 await toggle.click();assert.ok(await page.locator('#music-panel').isHidden());
 assert.deepEqual(await page.evaluate(()=>musicCalls.at(-1)),['destroy']);
 await toggle.click();await page.waitForFunction(()=>musicCalls.at(-1)?.[0]==='volume');
 await page.evaluate(()=>musicOptions.events.onError());
 assert.match(await page.locator('#music-status').innerText(),/unavailable/);
 assert.ok(await page.getByRole('link',{name:'Listen ↗'}).isVisible());
 assert.deepEqual(errors,[]);
 console.log('PASS: opt-in loading, track selection, low volume, independent effects, pause/resume, hidden tabs, looping config, mobile layout, stop/reopen and error fallback. YouTube player mocked; external streaming not verified.');
})().catch(error=>{console.error(error);process.exitCode=1}).finally(async()=>{await browser?.close();server?.close()});
