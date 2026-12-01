/* The server makes review decisions. The browser only presents the warning. */
(() => {
 'use strict';
 const panel=document.createElement('section');panel.id='fair-play';panel.hidden=true;panel.setAttribute('aria-label','Fair play monitoring');
 panel.innerHTML='<div class="fair-play-status"><span>● Fair play monitoring</span><details><summary>About</summary><p>Fast answers never stop a match. Only repeated abnormal request bursts can trigger an automatic stop; answer timings are saved for review. Cannot inspect other apps, extensions or screen capture. Flags are precautions, not proof of cheating.</p></details></div><div id="fair-play-alert" role="alert" hidden><h2>Match stopped</h2><p id="fair-play-player"></p><p id="fair-play-reason"></p><p class="fair-play-note">Suspicious activity flag — not proof of cheating. Scores are frozen.</p><button class="text-button" id="fair-play-resume" hidden>Host: review and resume</button><p class="fair-play-note" id="fair-play-wait">Waiting for the host to review.</p></div>';
 document.getElementById('room-strip').appendChild(panel);
 let lastAlert=null;
 document.getElementById('fair-play-resume').addEventListener('click',()=>{if(pvp?.socket?.readyState===WebSocket.OPEN)pvp.socket.send(JSON.stringify({type:'review_resume'}))});
 function paint(state){
  panel.hidden=!state?.monitoring?.enabled;const alert=state?.monitoring?.alert;
  document.getElementById('fair-play-alert').hidden=!alert;panel.classList.toggle('flagged',!!alert);
  document.body.classList.toggle('fair-play-stopped',!!alert&&state?.phase==='review');
  if(!alert)return;
  document.getElementById('fair-play-player').textContent='Activity flagged from '+alert.name;
  document.getElementById('fair-play-reason').textContent=alert.reason;
  const host=state.you===state.host,online=state.players.every(p=>p.online);
  document.getElementById('fair-play-resume').hidden=!host;document.getElementById('fair-play-resume').disabled=!online;
  document.getElementById('fair-play-wait').textContent=host?(online?'Review the reason before resuming.':'All players must reconnect before resuming.'):'Waiting for the host to review.';
  if(lastAlert!==alert.id){lastAlert=alert.id;if(window.SPOT_VOICE?.stats().enabled)window.SPOT_VOICE.disconnect();window.SPOT_SOUND?.play('alarm');panel.scrollIntoView({block:'nearest',behavior:'instant'})}
 }
 window.SPOT_MONITOR={paint,clear(){lastAlert=null;paint(null)}};
})();
