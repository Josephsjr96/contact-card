/* Mono speech, 16 kHz PCM in 80 ms packets, sent only while push-to-talk is held. */
class SpotVoiceCapture extends AudioWorkletProcessor {
 constructor(){super();this.active=false;this.packet=new Int16Array(1280);this.used=0;this.phase=0;this.port.onmessage=({data})=>{this.active=data===true;this.used=0;this.phase=0}}
 process(inputs){
  const input=inputs[0]?.[0];if(!this.active||!input)return true;
  for(const sample of input){this.phase+=16000;if(this.phase<sampleRate)continue;this.phase-=sampleRate;this.packet[this.used++]=Math.round(Math.max(-1,Math.min(1,sample))*32767);
   if(this.used===1280){this.port.postMessage(this.packet.buffer,[this.packet.buffer]);this.packet=new Int16Array(1280);this.used=0}
  }return true;
 }
}
registerProcessor('spot-voice-capture',SpotVoiceCapture);
