import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
import {newRoom,startMatch,beginRound,inspectClaim,resumeReview,deal,FAIR_PLAY} from './rules.mjs';
const rules=new URL('./rules.mjs',import.meta.url).href;
const code=(await readFile(new URL('./worker.mjs',import.meta.url),'utf8')).replace("import {DurableObject} from 'cloudflare:workers';","class DurableObject {constructor(ctx){this.ctx=ctx}}") .replace("'./rules.mjs'",JSON.stringify(rules));
const {SpotRoom}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
function fixture(){
 const db=new DatabaseSync(':memory:');let alarm=null;
 const sockets=[0,1].map(seat=>({readyState:1,a:{seat,connectionId:'c'+seat,lastAttempt:0,windowStart:0,count:0},sent:[],deserializeAttachment(){return {...this.a}},serializeAttachment(a){this.a={...a}},send(data){this.sent.push(data)},close(){this.readyState=3}}));
 const ctx={id:{toString:()=> 'test-room'},getWebSockets:()=>sockets,storage:{sql:{exec(sql,...args){if(/^\s*SELECT/i.test(sql))return {toArray:()=>db.prepare(sql).all(...args)};if(args.length)db.prepare(sql).run(...args);else db.exec(sql);return {toArray:()=>[]}}},async setAlarm(t){alarm=t},async deleteAlarm(){alarm=null}}};
 const room=new SpotRoom(ctx,{}),state=newRoom('Host','secret-hash');state.players.push({name:'Friend <img>',tokenHash:'secret-hash-2',score:0,ready:false});state.players.forEach((p,i)=>p.connectionId='c'+i);startMatch(state);room.save(state);
 return {room,db,ctx,sockets,alarm:()=>alarm};
}
test('isolated fast answers and ordinary or resumed rounds do not trigger review',()=>{
 const s=newRoom('A','hash');startMatch(s,1000);
 for(let round=1;round<=8;round++){s.round=round;deal(s);beginRound(s,round*1000);assert.equal(inspectClaim(s,0,s.match,round,round*1000+(round%2?70:500)).alert,null)}
 s.skipTimingOnce=true;beginRound(s,10000);assert.equal(s.timingEligible,false);assert.equal(inspectClaim(s,0,s.match,s.round,10001).alert,null);
 assert.equal(inspectClaim(s,0,'wrong',s.round,10002).correct,false);
});
test('four fast distinct correct rounds stop scoring, identify actual session and persist across restart',async()=>{
 const f=fixture();
 for(let n=1;n<=4;n++){const s=f.room.load();s.round=n;deal(s);beginRound(s,Date.now()-40);f.room.save(s);f.sockets[1].a.lastAttempt=0;await f.room.webSocketMessage(f.sockets[1],JSON.stringify({type:'claim',round:n,symbol:s.match,name:'Spoofed player'}));}
 let s=f.room.load();assert.equal(s.phase,'review');assert.equal(s.monitorAlert.name,'Friend <img>');assert.equal(s.players[1].score,3,'triggering answer does not score');assert.equal(s.monitorAlert.code,'rapid_answers');
 const restarted=new SpotRoom(f.ctx,{});assert.equal(restarted.load().phase,'review');assert.equal(f.db.prepare('select count(*) as n from monitor_events').get().n,5);
 const audit=JSON.stringify(f.db.prepare('select * from monitor_events').all());assert(!audit.includes('secret-hash'));
 await f.room.webSocketMessage(f.sockets[1],JSON.stringify({type:'review_resume'}));assert.equal(f.room.load().phase,'review','guest cannot resume');
 await f.room.webSocketMessage(f.sockets[0],JSON.stringify({type:'review_resume'}));s=f.room.load();assert.equal(s.phase,'countdown');assert.equal(s.monitorAlert,null);assert.equal(s.players[1].score,3);
 beginRound(s);assert.equal(s.timingEligible,false,'known resumed board is not timed');f.db.close();
});
test('request flooding stops the room, voice packets have a separate budget',async()=>{
 const f=fixture();const s=f.room.load();beginRound(s);f.room.save(s);
 for(let i=0;i<60;i++)await f.room.webSocketMessage(f.sockets[1],new ArrayBuffer(2560));assert.equal(f.room.load().phase,'playing');
 for(let i=0;i<FAIR_PLAY.floodPerSecond;i++)await f.room.webSocketMessage(f.sockets[1],JSON.stringify({type:'sync'}));
 assert.equal(f.room.load().phase,'review');assert.equal(f.room.load().monitorAlert.code,'request_flood');f.db.close();
});
test('unopened boards stay secret and bounded audit survives room expiry then expires',async()=>{
 const f=fixture();let s=f.room.load();assert.deepEqual(f.room.view(s,0).card,[]);assert.deepEqual(f.room.view(s,1).table,[]);
 beginRound(s);assert.equal(f.room.view(s,0).card.length,10);
 for(let n=0;n<1005;n++)f.room.audit(s,0,'claim',{reactionMs:500});assert.equal(f.db.prepare('select count(*) as n from monitor_events').get().n,FAIR_PLAY.maxAuditRows);
 s.expiresAt=Date.now()-1;f.room.save(s);await f.room.alarm();assert.equal(f.room.load(),null);assert(f.alarm()>Date.now());assert.equal(f.db.prepare('select count(*) as n from monitor_events').get().n,1000);
 f.db.prepare('update monitor_events set retain_until=?').run(Date.now()-1);await f.room.alarm();assert.equal(f.alarm(),null);assert.equal(f.db.prepare('select count(*) as n from monitor_events').get().n,0);f.db.close();
});
