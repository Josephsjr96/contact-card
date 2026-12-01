import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
import {newRoom,startMatch,beginRound,inspectClaim,resumeReview,inspectTraffic,deal,FAIR_PLAY} from './rules.mjs';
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
test('even twenty consistently fast correct wins score normally; timing patterns remain private evidence',async()=>{
 const f=fixture();
 for(let n=1;n<=20;n++){const s=f.room.load();s.round=n;deal(s);beginRound(s,Date.now()-40);f.room.save(s);f.sockets[1].a.lastAttempt=0;f.sockets[1].a.windowStart=0;f.sockets[1].a.count=0;await f.room.webSocketMessage(f.sockets[1],JSON.stringify({type:'claim',round:n,symbol:s.match,name:'Spoofed player'}));}
 const s=f.room.load();assert.equal(s.phase,'finished');assert.equal(s.players[1].score,20);assert.equal(s.monitorAlert,null);
 const audit=f.db.prepare('select * from monitor_events').all();assert.equal(audit.filter(x=>x.event==='claim').length,20);assert.equal(audit.filter(x=>x.event==='timing_pattern').length,1);assert.equal(audit.filter(x=>x.event==='review').length,0);
 const profile=JSON.parse(audit.find(x=>x.event==='timing_pattern').details);assert.equal(profile.action,'audit_only');assert.equal(profile.samples,12);assert(!JSON.stringify(audit).includes('secret-hash'));f.db.close();
});
test('lucky streaks, mixed skill, mistakes and repeat attempts cannot become an automatic timing stop',()=>{
 const patterns=[[30,45,20,60,650,800,400,900,300,1200,450,700],Array(20).fill(60),[40,700,25,1000,90,600,300,55,50,900,70,100]];
 for(const times of patterns){const s=newRoom('Fast player','hash');startMatch(s,1000);let n=0;for(const ms of times){s.round=++n;deal(s);beginRound(s,n*2000);const result=inspectClaim(s,0,s.match,n,n*2000+ms);assert.equal(result.alert,null);assert.equal(s.phase,'playing');inspectClaim(s,0,s.match,n,n*2000+ms+1);assert(s.answerHistory[0].length<=12)} }
 const s=newRoom('Mistakes','hash');startMatch(s,1000);for(let n=1;n<=12;n++){s.round=n;deal(s);beginRound(s,n*2000);inspectClaim(s,0,'wrong',n,n*2000+20);const r=inspectClaim(s,0,s.match,n,n*2000+25);assert.equal(r.timingPattern,null)}
 assert.equal(s.answerHistory[0].filter(x=>x.correct).length,0,'first attempts include mistakes');
});
test('single bursts and adjacent batching windows are tolerated; independent sustained floods stop play',async()=>{
 const f=fixture(),s=f.room.load();beginRound(s);f.room.save(s);
 for(let i=0;i<60;i++)await f.room.webSocketMessage(f.sockets[1],new ArrayBuffer(2560));assert.equal(f.room.load().phase,'playing');
 for(let i=0;i<FAIR_PLAY.floodPerSecond;i++)await f.room.webSocketMessage(f.sockets[1],JSON.stringify({type:'sync'}));
 assert.equal(f.room.load().phase,'playing','one burst cannot stop play');
 const first=f.room.load().trafficBursts[1][0];const state=f.room.load();assert.equal(inspectTraffic(state,1,40,first+1000).alert,null);assert.equal(inspectTraffic(state,1,40,first+2000).alert,null);
 const result=inspectTraffic(state,1,40,first+3001);assert.equal(result.alert.code,'request_flood');assert.equal(result.alert.name,'Friend <img>');await f.room.review(state,result.alert);
 assert.equal(f.room.load().phase,'review');const restarted=new SpotRoom(f.ctx,{});assert.equal(restarted.load().phase,'review');
 f.sockets[1].a.windowStart=0;f.sockets[1].a.count=0;await f.room.webSocketMessage(f.sockets[1],JSON.stringify({type:'review_resume'}));assert.equal(f.room.load().phase,'review');
 await f.room.webSocketMessage(f.sockets[0],JSON.stringify({type:'review_resume'}));assert.equal(f.room.load().phase,'countdown');assert.equal(f.room.load().monitorAlert,null);f.db.close();
});
test('old bursts expire; one player cannot supply another player’s corroborating evidence',()=>{
 const s=newRoom('A','hash');s.players.push({name:'B'});startMatch(s,0);beginRound(s,1000);
 assert.equal(inspectTraffic(s,0,40,1000).alert,null);assert.equal(inspectTraffic(s,1,40,5000).alert,null);assert.equal(inspectTraffic(s,0,40,40000).alert,null);assert.equal(s.phase,'playing');
});
test('unopened boards stay secret and bounded audit survives room expiry then expires',async()=>{
 const f=fixture();let s=f.room.load();assert.deepEqual(f.room.view(s,0).card,[]);assert.deepEqual(f.room.view(s,1).table,[]);
 beginRound(s);assert.equal(f.room.view(s,0).card.length,10);
 for(let n=0;n<1005;n++)f.room.audit(s,0,'claim',{reactionMs:500});assert.equal(f.db.prepare('select count(*) as n from monitor_events').get().n,FAIR_PLAY.maxAuditRows);
 s.expiresAt=Date.now()-1;f.room.save(s);await f.room.alarm();assert.equal(f.room.load(),null);assert(f.alarm()>Date.now());assert.equal(f.db.prepare('select count(*) as n from monitor_events').get().n,1000);
 f.db.prepare('update monitor_events set retain_until=?').run(Date.now()-1);await f.room.alarm();assert.equal(f.alarm(),null);assert.equal(f.db.prepare('select count(*) as n from monitor_events').get().n,0);f.db.close();
});

test('reviews created by the old speed-only or single-burst rules are released',async()=>{
 for(const code of ['rapid_answers','request_flood']){const f=fixture(),s=f.room.load();s.reviewPreviousPhase='playing';s.phase='review';s.monitorAlert={id:'old-policy',code,seat:1,name:'Friend',evidence:{messages:40}};f.room.save(s);await f.room.webSocketMessage(f.sockets[0],JSON.stringify({type:'sync'}));assert.equal(f.room.load().phase,'countdown');assert.equal(f.room.load().monitorAlert,null);assert.equal(f.db.prepare("select count(*) as n from monitor_events where event='policy_resume'").get().n,1);f.db.close()}
});
