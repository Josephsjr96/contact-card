// Exercise the actual relay handler with host-runtime adapters for its sockets.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
const url=new URL('./worker.mjs',import.meta.url),rules=new URL('./rules.mjs',import.meta.url).href;
const code=(await readFile(url,'utf8')).replace("import {DurableObject} from 'cloudflare:workers';","class DurableObject {constructor(ctx){this.ctx=ctx}}") .replace("'./rules.mjs'",JSON.stringify(rules));
const {SpotRoom}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
function fixture(){
 const state={expiresAt:Date.now()+60000,players:[0,1,2].map(i=>({connectionId:'c'+i}))};
 const sockets=[0,1,2].map(seat=>({readyState:1,a:{seat,connectionId:'c'+seat,windowStart:0,count:0},sent:[],closed:null,deserializeAttachment(){return {...this.a}},serializeAttachment(a){this.a={...a}},send(data){this.sent.push(data)},close(code){this.closed=code}}));
 const room=new SpotRoom({storage:{sql:{exec(){}}},getWebSockets:()=>sockets});room.load=()=>state;return {room,state,sockets};
}
test('voice relays PCM to other authenticated players, without echo or state writes',async()=>{
 const {room,sockets,state}=fixture();room.save=()=>assert.fail('audio must not be stored');
 const packet=new Int16Array(1280);packet[0]=1234;
 await room.webSocketMessage(sockets[0],packet.buffer);
 assert.equal(sockets[0].sent.length,0);assert.equal(sockets[1].sent.length,1);
 assert.equal(new Uint8Array(sockets[1].sent[0])[0],0);assert.equal(new DataView(sockets[1].sent[0]).getInt16(1,true),1234);
 assert.equal(sockets[0].a.count,0,'voice must not consume gameplay budget');
 state.players[2].connectionId='replacement';await room.webSocketMessage(sockets[0],packet.buffer);assert.equal(sockets[2].sent.length,1,'replaced receiver must not receive');
});
test('voice rejects wrong sizes, expired/replaced senders and throttles flooding',async()=>{
 let f=fixture();await f.room.webSocketMessage(f.sockets[0],new ArrayBuffer(4));assert.equal(f.sockets[0].closed,1009);
 f=fixture();f.state.expiresAt=0;await f.room.webSocketMessage(f.sockets[0],new ArrayBuffer(2560));assert.equal(f.sockets[0].closed,4004);
 f=fixture();f.state.players[0].connectionId='replaced';await f.room.webSocketMessage(f.sockets[0],new ArrayBuffer(2560));assert.equal(f.sockets[0].closed,4001);
 f=fixture();for(let i=0;i<20;i++)await f.room.webSocketMessage(f.sockets[0],new ArrayBuffer(2560));assert.equal(f.sockets[1].sent.length,16);
});
