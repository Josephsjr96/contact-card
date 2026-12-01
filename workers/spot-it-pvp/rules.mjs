export const SYMBOLS=['rocket','bolt','target','gem','flame','planet','ufo','dice','star','shield','flower','signal','ghost','moon','leaf','heart','key','anchor','mushroom','crown','eye','butterfly','fish','cat','apple','icecream','music','umbrella','coffee','sun','camera','hourglass','book','balloon','donut','paw','scissors','trophy','cactus','snowflake'];
export const MAX_PLAYERS=6,PER_CARD=10,WIN=20,ROOM_TTL=2*60*60*1000;
export const DIFFICULTIES={easy:{items:10},normal:{items:10},crazy:{items:20}};
export const difficultyOf=value=>Object.hasOwn(DIFFICULTIES,value)?value:'normal';
const itemsFor=state=>DIFFICULTIES[difficultyOf(state.difficulty)].items;
export function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function cardForTable(state){const outside=SYMBOLS.filter(s=>!state.table.includes(s));return shuffle([state.match,...shuffle(outside).slice(0,itemsFor(state)-1)])}
export function deal(state){
 const match=SYMBOLS[Math.floor(Math.random()*SYMBOLS.length)];
 const rest=shuffle(SYMBOLS.filter(s=>s!==match));
 const table=shuffle([match,...rest.slice(0,itemsFor(state)-1)]);
 state.table=table;state.match=match;state.cards=Array.from({length:MAX_PLAYERS},()=>cardForTable(state));state.lastPoint=null;
}
export function newRoom(name,tokenHash,now=Date.now(),difficulty='normal'){
 const state={difficulty:difficultyOf(difficulty),expiresAt:now+ROOM_TTL,phase:'waiting',round:0,game:0,nextAt:0,players:[{name,tokenHash,score:0,ready:false,connectionId:null}]};
 deal(state);return state;
}
export function startMatch(state,now=Date.now()){
 state.monitorAlert=null;state.fastAnswers={};state.roundOpenedAt=null;state.skipTimingOnce=false;state.players.forEach(p=>{p.score=0;p.ready=false});state.game++;state.round=1;deal(state);state.phase='countdown';state.nextAt=now+2000;
}
export function claim(state,seat,symbol,round,now=Date.now()){
 if(state.phase!=='playing'||round!==state.round)return {error:'That round has already moved on.'};
 if(symbol!==state.match||!state.cards[seat].includes(symbol)||!state.table.includes(symbol))return {error:'Try another symbol.'};
 state.players[seat].score++;state.lastPoint={seat,symbol};state.phase=state.players[seat].score>=WIN?'finished':'reveal';state.nextAt=now+950;
 return {ok:true};
}

// Conservative review triggers, not a claim that external software was detected.
export const FAIR_PLAY={fastMs:120,fastRounds:4,floodPerSecond:40,auditDays:7,maxAuditRows:1000};
export function beginRound(state,now=Date.now()){
 state.phase='playing';state.roundOpenedAt=now;state.timingEligible=!state.skipTimingOnce;state.skipTimingOnce=false;
}
export function flagForReview(state,seat,code,reason,evidence,now=Date.now()){
 if(!['playing','countdown','reveal'].includes(state.phase)||!state.players[seat])return null;
 const alert={id:`${state.game}:${state.round}:${seat}:${now}`,seat,name:state.players[seat].name,code,reason,evidence,at:now};
 state.reviewPreviousPhase=state.phase;state.monitorAlert=alert;state.phase='review';state.nextAt=0;return alert;
}
export function inspectClaim(state,seat,symbol,round,now=Date.now()){
 const current=state.phase==='playing'&&state.round===round;
 const correct=current&&symbol===state.match&&!!state.cards[seat]?.includes(symbol)&&state.table.includes(symbol);
 const reactionMs=current&&Number.isFinite(state.roundOpenedAt)?Math.max(0,now-state.roundOpenedAt):null;
 let alert=null;
 if(correct&&state.timingEligible&&reactionMs!==null){
  state.fastAnswers ||= {};const history=state.fastAnswers[seat]||[];
  if(history.at(-1)?.round!==round)history.push({round,ms:reactionMs});
  state.fastAnswers[seat]=history.slice(-FAIR_PLAY.fastRounds);
  const recent=state.fastAnswers[seat];
  if(recent.length===FAIR_PLAY.fastRounds&&recent.every(x=>x.ms<=FAIR_PLAY.fastMs))alert=flagForReview(state,seat,'rapid_answers',`${FAIR_PLAY.fastRounds} consecutive correct answers reached the server within ${FAIR_PLAY.fastMs} ms of their rounds opening.`,{reactionMs:recent.map(x=>x.ms)},now);
 }
 return {correct,reactionMs,alert};
}
export function resumeReview(state,now=Date.now()){
 if(state.phase!=='review')return false;
 if(state.reviewPreviousPhase==='reveal'){state.round++;deal(state)}
 state.monitorAlert=null;state.fastAnswers={};state.roundOpenedAt=null;state.skipTimingOnce=true;state.phase='countdown';state.nextAt=now+2000;return true;
}
