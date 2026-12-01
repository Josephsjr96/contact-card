/* HOME — Resonance, streamed through the visible YouTube player on request. */
(() => {
 'use strict';
 const toggle=document.getElementById('music-toggle'),panel=document.getElementById('music-panel');
 const volume=document.getElementById('music-volume'),status=document.getElementById('music-status');
 let player,enabled=false,generation=0,resumeWanted=false,api;
 function loadAPI(){
  if(window.YT?.Player)return Promise.resolve();
  if(api)return api;
  api=new Promise((resolve,reject)=>{
   const previous=window.onYouTubeIframeAPIReady;
   const timer=setTimeout(()=>reject(Error('Player unavailable')),15000);
   window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);previous?.();resolve()};
   const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';
   script.onerror=()=>{clearTimeout(timer);reject(Error('Player unavailable'))};document.head.appendChild(script);
  }).catch(error=>{api=null;throw error});
  return api;
 }
 function pause(){
  if(player?.getPlayerState?.()===1){resumeWanted=true;player.pauseVideo()}
 }
 function resume(){
  if(enabled&&resumeWanted&&!document.hidden){resumeWanted=false;player?.playVideo?.()}
 }
 async function toggleMusic(){
  enabled=!enabled;const current=++generation;
  toggle.setAttribute('aria-expanded',String(enabled));panel.hidden=!enabled;
  toggle.title=enabled?'Stop music':'Music · HOME — Resonance';
  if(!enabled){resumeWanted=false;player?.destroy?.();player=null;return}
  status.textContent='Loading player…';
  document.getElementById('music-player-slot').replaceChildren(Object.assign(document.createElement('div'),{id:'music-player'}));
  try{
   await loadAPI();if(!enabled||current!==generation)return;
   player=new YT.Player('music-player',{
    width:'100%',height:200,videoId:'8GW6sLrK40k',
    playerVars:{autoplay:0,playsinline:1,loop:1,playlist:'8GW6sLrK40k',origin:location.origin},
    events:{
     onReady(event){
      if(current!==generation)return;
      event.target.setVolume(Number(volume.value));
      event.target.getIframe().title='HOME — Resonance music player';
      status.textContent='Press Play in the player. Music starts at low volume.';
     },
     onStateChange(event){
      if(current!==generation)return;
      if(event.data===1){status.textContent='Playing · HOME — Resonance';if(document.hidden)pause()}
      else if(event.data===2)status.textContent='Paused · press Play to continue.';
     },
     onError(){if(current===generation)status.textContent='Music unavailable here. Use the listening link below.'}
    }
   });
  }catch{if(current===generation)status.textContent='Player unavailable. Use the listening link below.'}
 }
 toggle.addEventListener('click',toggleMusic);
 volume.addEventListener('input',()=>player?.setVolume?.(Number(volume.value)));
 window.addEventListener('spotit:cue',event=>{
  if(['pause','win','finish'].includes(event.detail))pause();
  else if(['start','resume'].includes(event.detail))resume();
 });
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)pause();else if(!paused)resume();
 });
 window.addEventListener('pagehide',()=>player?.pauseVideo?.());
})();
