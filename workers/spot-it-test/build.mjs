// Build an isolated Cloudflare test deployment from the current game sources.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const output=resolve(root,'qa/spot-it-cloudflare-build');
export const frontendName='nuvren-spot-it-test',backendName='nuvren-spot-it-test-pvp';
const subdomain=process.env.CLOUDFLARE_WORKERS_SUBDOMAIN||'josephsanjari1996';
const origin=`https://${frontendName}.${subdomain}.workers.dev`;
const api=`https://${backendName}.${subdomain}.workers.dev`;
const manifest={},assets=[];
for(const name of ['index.html','menu.css','menu.js','sound.js','pvp.js','music.js','voice.js','voice.css','voice-worklet.js','monitor.js','monitor.css','media/cheater-of-the-month.png']){
 const raw=await readFile(resolve(root,'samples/spot-it',name));
 let text=name.endsWith('.png')?null:raw.toString('utf8');
 if(name==='pvp.js'){
  if(!text.includes("const API='https://spot-it-pvp.josephsanjari1996.workers.dev'"))throw Error('The game API configuration changed; review the test build.');
  text=text.replace('https://spot-it-pvp.josephsanjari1996.workers.dev',api);
 }
 const bytes=text===null?raw:Buffer.from(text),content=bytes.toString('base64');
 const extension=name.split('.').at(-1),hash=createHash('sha256').update(content+extension).digest('hex').slice(0,32);
 const path='/samples/spot-it/'+name,type=extension==='html'?'text/html; charset=utf-8':extension==='css'?'text/css; charset=utf-8':extension==='png'?'image/png':'text/javascript; charset=utf-8';
 manifest[path]={hash,size:bytes.length};assets.push({path,hash,type,content});
 await mkdir(resolve(output,'public/samples/spot-it',name,'..'),{recursive:true});
 await writeFile(resolve(output,'public/samples/spot-it',name),bytes);
}
let worker=await readFile(resolve(root,'workers/spot-it-pvp/worker.mjs'),'utf8');
if(!worker.includes("origin==='https://josephsjr96.github.io'"))throw Error('Review the multiplayer origin configuration.');
worker=worker.replaceAll('https://josephsjr96.github.io',origin).replace('Open this game from Joseph’s portfolio.','Open this game from its test site.');
const backend={'worker.mjs':worker,'rules.mjs':await readFile(resolve(root,'workers/spot-it-pvp/rules.mjs'),'utf8')};
// Small test deployment: serve the bundled game files within Workers Free quotas.
const router=`import assets from './assets.mjs';
export default {fetch(request){
 const url=new URL(request.url);
 if(url.pathname==='/'||url.pathname==='/index.html'){url.pathname='/samples/spot-it/';return Response.redirect(url.toString(),307)}
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}});
 const path=url.pathname==='/samples/spot-it/'?url.pathname+'index.html':url.pathname;
 const asset=assets.find(a=>a.path===path);if(!asset)return new Response('Not found',{status:404});
 const headers={'Content-Type':asset.type,'Cache-Control':'public, max-age=0, must-revalidate','ETag':'"'+asset.hash+'"','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'};
 if(request.headers.get('If-None-Match')===headers.ETag)return new Response(null,{status:304,headers});
 return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(asset.content),c=>c.charCodeAt(0)),{headers});
}};`;
const bundle={frontendName,backendName,origin,api,manifest,assets,backend,router};
await writeFile(resolve(output,'deployment.json'),JSON.stringify(bundle));
await writeFile(resolve(output,'router.mjs'),router);
await writeFile(resolve(output,'assets.mjs'),'export default '+JSON.stringify(assets)+';');
for(const [name,code] of Object.entries(backend))await writeFile(resolve(output,name),code);
console.log(JSON.stringify({output,url:origin+'/',api,files:assets.length,bytes:assets.reduce((n,a)=>n+manifest[a.path].size,0)}));
