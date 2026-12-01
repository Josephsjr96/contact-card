import test from 'node:test';
import assert from 'node:assert/strict';
import {newRoom,deal,claim,startMatch,SYMBOLS,WIN,ROOM_TTL} from './rules.mjs';
test('all difficulty modes retain distinct cards, one shared match, and their size across rematches',()=>{
 for(const [mode,count] of [['easy',10],['normal',10],['crazy',20]]){
  const state=newRoom('Host','private',Date.now(),mode);
  state.players.push({name:'Friend',score:0,ready:false});
  for(let i=0;i<1000;i++){
   deal(state);assert.equal(state.table.length,count);assert.equal(new Set(state.table).size,count);
   for(const card of state.cards){assert.equal(card.length,count);assert.equal(new Set(card).size,count);assert.deepEqual(card.filter(s=>state.table.includes(s)),[state.match])}
  }
  startMatch(state);assert.equal(state.difficulty,mode);assert.equal(state.table.length,count);
 }
});
test('10,000 deals keep ten distinct objects and exactly one table match for both players',()=>{const s=newRoom('A','private');for(let i=0;i<10000;i++){deal(s);assert.equal(s.table.length,10);assert.equal(new Set(s.table).size,10);for(const card of s.cards){assert.equal(card.length,10);assert.equal(new Set(card).size,10);assert.deepEqual(card.filter(x=>s.table.includes(x)),[s.match]);assert.ok(card.every(x=>SYMBOLS.includes(x)))}}});
test('wrong, stale, early and simultaneous claims cannot award extra points',()=>{const s=newRoom('A','private',1000);s.players[1]={name:'B',score:0,ready:false};startMatch(s,1000);assert.ok(claim(s,0,s.match,1,1500).error);s.phase='playing';assert.ok(claim(s,0,'unknown',1).error);assert.ok(claim(s,0,s.match,0).error);assert.ok(claim(s,0,s.match,1).ok);assert.ok(claim(s,1,s.match,1).error);assert.deepEqual(s.players.map(p=>p.score),[1,0])});
test('a complete match stops at 20 and a rematch resets both scores',()=>{const s=newRoom('A','private',1000);s.players[1]={name:'B',score:0,ready:false};startMatch(s,1000);for(let n=0;n<WIN;n++){s.phase='playing';assert.ok(claim(s,0,s.match,s.round).ok);if(n<WIN-1){s.round++;deal(s)}}assert.equal(s.phase,'finished');assert.ok(claim(s,1,s.match,s.round).error);startMatch(s,5000);assert.equal(s.phase,'countdown');assert.equal(s.game,2);assert.equal(s.round,1);assert.deepEqual(s.players.map(p=>p.score),[0,0]);assert.equal(s.expiresAt,1000+ROOM_TTL)});
