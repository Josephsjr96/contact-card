/* Room-hosted push-to-talk. No recording, external voice service or stored audio. */
(() => {
 'use strict';
 const panel=document.createElement('aside');panel.id='voice-chat';panel.hidden=true;panel.setAttribute('aria-label','Room voice chat');
 panel.innerHTML='<div class="voice-controls"><button type="button" class="text-button" id="voice-enable">Enable voice</button><button type="button" class="text-button" id="voice-talk" hidden aria-pressed="false">Hold C · Talk</button></div><p id="voice-status" role="status">Room voice · microphone off</p><div id="voice-speakers" aria-live="polite"></div>';
 document.getElementById('room-strip').appendChild(panel);
 const enable=document.getElementById('voice-enable'),talk=document.getElementById('voice-talk'),status=document.getElementById('voice-status'),speakers=document.getElementById('voice-speakers');
 let session=null,context=null,stream=null,source=null,capture=null,silent=null,enabled=false,pending=false,held=false,generation=0;
 const playing=new Set(),queues=new Map(),indicators=new Map();
 function online(){return session?.socket?.readyState===WebSocket.OPEN}
 function stopTalk(){held=false;stream?.getTracks().forEach(t=>t.enabled=false);capture?.port.postMessage(false);talk.setAttribute('aria-pressed','false');panel.classList.remove('talking');if(enabled)status.textContent=online()?'Hold C to speak':'Voice disconnected';}
 function clearAudio(){for(const node of playing){try{node.stop()}catch{}}playing.clear();queues.clear();for(const item of indicators.values()){clearTimeout(item.timer);item.el.remove()}indicators.clear()}
 function disable(){generation++;stopTalk();enabled=false;pending=false;stream?.getTracks().forEach(t=>t.stop());stream=null;source?.disconnect();capture?.disconnect();silent?.disconnect();source=capture=silent=null;context?.close().catch(()=>{});context=null;clearAudio();enable.disabled=false;enable.textContent='Enable voice';talk.hidden=true;status.textContent='Room voice · microphone off'}
 async function activate(){
  if(enabled){disable();return}if(pending||!online())return;
  if(!navigator.mediaDevices?.getUserMedia||!window.AudioWorkletNode){status.textContent='Voice needs HTTPS and a browser with microphone support.';return}
  pending=true;enable.disabled=true;const ticket=++generation;let acquired=null,audio=null;
  try{
   audio=new (window.AudioContext||window.webkitAudioContext)();await audio.resume();
   acquired=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
   // Permission alone never transmits. A fresh press is required after setup.
   acquired.getTracks().forEach(t=>t.enabled=false);
   await audio.audioWorklet.addModule(new URL('voice-worklet.js',document.currentScript?.src||new URL('voice.js',location.href)));
   if(ticket!==generation||!session||!online()){acquired.getTracks().forEach(t=>t.stop());await audio.close();return}
   context=audio;stream=acquired;source=context.createMediaStreamSource(stream);capture=new AudioWorkletNode(context,'spot-voice-capture');silent=context.createGain();silent.gain.value=0;source.connect(capture).connect(silent).connect(context.destination);
   capture.port.onmessage=({data})=>{if(enabled&&held&&!document.hidden&&online()&&session.socket.bufferedAmount<16384)session.socket.send(data)};
   enabled=true;talk.hidden=false;enable.textContent='Disable voice';status.textContent='Hold C to speak';
  }catch(error){acquired?.getTracks().forEach(t=>t.stop());if(audio&&audio!==context)await audio.close().catch(()=>{});if(ticket===generation){disable();status.textContent=error.name==='NotAllowedError'?'Microphone blocked. Allow it in your browser, then retry.':'Voice unavailable. Check your microphone and retry.'}}
  finally{if(ticket===generation){pending=false;enable.disabled=false}}
 }
 function startTalk(){if(!enabled||held||!online()||document.hidden||document.querySelector('dialog[open]'))return;held=true;context.resume().catch(()=>stopTalk());stream.getTracks().forEach(t=>t.enabled=true);capture.port.postMessage(true);talk.setAttribute('aria-pressed','true');panel.classList.add('talking');status.textContent='● Speaking · release to stop';}
 function receive(data){
  if(!enabled||!context||document.hidden||!(data instanceof ArrayBuffer)||data.byteLength!==2561)return;
  const seat=new Uint8Array(data,0,1)[0],player=session?.state?.players?.[seat];if(!player||seat===session.state.you)return;
  const now=context.currentTime,next=Math.max(now+.025,queues.get(seat)||0);if(next-now>.3)return;
  const samples=new Int16Array(data.slice(1)),buffer=context.createBuffer(1,samples.length,16000),channel=buffer.getChannelData(0);for(let i=0;i<samples.length;i++)channel[i]=samples[i]/32768;
  const node=context.createBufferSource();node.buffer=buffer;node.connect(context.destination);playing.add(node);node.onended=()=>{playing.delete(node);node.disconnect()};node.start(next);queues.set(seat,next+buffer.duration);
  let item=indicators.get(seat);if(!item){const el=document.createElement('div');el.className='voice-speaker';speakers.appendChild(el);item={el,timer:null};indicators.set(seat,item)}item.el.textContent='● '+player.name;clearTimeout(item.timer);item.timer=setTimeout(()=>{item.el.remove();indicators.delete(seat)},500);
 }
 function setSession(next){if(next!==session){disable();session=next;panel.hidden=!next}if(session&&!online()){stopTalk();clearAudio()}}
 enable.addEventListener('click',activate);
 talk.addEventListener('pointerdown',event=>{event.preventDefault();talk.setPointerCapture(event.pointerId);startTalk()});for(const name of ['pointerup','pointercancel','lostpointercapture'])talk.addEventListener(name,stopTalk);
 addEventListener('keydown',event=>{if(event.code!=='KeyC'||event.repeat||event.ctrlKey||event.metaKey||event.altKey||event.target.closest('input,textarea,select,[contenteditable=true]'))return;if(enabled&&session){event.preventDefault();startTalk()}});
 addEventListener('keyup',event=>{if(event.code==='KeyC')stopTalk()});addEventListener('blur',()=>{stopTalk();clearAudio()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopTalk();clearAudio()}});addEventListener('pagehide',disable);
 window.SPOT_VOICE={setSession,receive,disconnect(){stopTalk();clearAudio();status.textContent='Voice disconnected'},stats:()=>({enabled,held,micLive:!!stream?.getAudioTracks().some(t=>t.enabled),receiving:playing.size})};
})();
