// audio.js — tiny WebAudio synth: hits, arrows, fire, heals, fanfares (no audio files)
let ctx = null, muted = false;
export function toggleMute(){ muted = !muted; return muted; }
function ac(){ if(!ctx) ctx = new (window.AudioContext||window.webkitAudioContext)(); if(ctx.state==='suspended') ctx.resume(); return ctx; }
function tone(freq, dur, type='sine', vol=0.12, slide=0, delay=0){
  if(muted) return; try{
    const a=ac(), o=a.createOscillator(), g=a.createGain(), t=a.currentTime+delay;
    o.type=type; o.frequency.setValueAtTime(freq,t);
    if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide),t+dur);
    g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t+dur+0.02);
  }catch(e){}
}
function noise(dur, vol=0.15, freq=800, delay=0){
  if(muted) return; try{
    const a=ac(), n=a.sampleRate*dur, buf=a.createBuffer(1,n,a.sampleRate), d=buf.getChannelData(0);
    for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*(1-i/n);
    const s=a.createBufferSource(); s.buffer=buf;
    const f=a.createBiquadFilter(); f.type='lowpass'; f.frequency.value=freq;
    const g=a.createGain(); g.gain.value=vol;
    s.connect(f).connect(g).connect(a.destination); s.start(a.currentTime+delay);
  }catch(e){}
}
export const sfx = {
  select:()=>tone(660,0.07,'triangle',0.06),
  move:()=>{tone(220,0.09,'triangle',0.05,80); tone(180,0.09,'triangle',0.05,60,0.09);},
  swing:()=>noise(0.12,0.10,2400),
  hit:()=>{noise(0.16,0.2,900); tone(110,0.18,'square',0.08,-50);},
  crit:()=>{noise(0.25,0.25,1400); tone(880,0.2,'square',0.1,-500);},
  miss:()=>tone(900,0.14,'sine',0.06,-500),
  arrow:()=>noise(0.18,0.08,3200),
  fire:()=>{noise(0.5,0.22,600); tone(70,0.5,'sawtooth',0.1,-30);},
  boom:()=>{noise(0.7,0.35,400); tone(50,0.7,'sine',0.25,-20);},
  heal:()=>[523,659,784].forEach((f,i)=>tone(f,0.25,'sine',0.09,0,i*0.09)),
  stun:()=>tone(1400,0.3,'square',0.07,-1100),
  horn:()=>[392,523,659].forEach(f=>tone(f,0.45,'triangle',0.1)),
  death:()=>tone(300,0.5,'sawtooth',0.09,-240),
  turn:()=>tone(440,0.12,'triangle',0.08,220),
  victory:()=>[523,659,784,1046].forEach((f,i)=>tone(f,0.4,'triangle',0.12,0,i*0.14)),
  defeat:()=>[392,330,262,196].forEach((f,i)=>tone(f,0.45,'triangle',0.11,0,i*0.17)),
};
