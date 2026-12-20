// Stimmen und Schläge der Kreaturen, vollständig erzeugt. Der Ton vor dem Angriff hilft beim Parieren.
export type Cry='notice'|'windup'|'swing'|'impact'|'hurt'|'clang'|'break'|'down'|'shot'|'heal'|'rise'

export function voices() {
  let audio:AudioContext|null=null,noise:AudioBuffer|null=null,out:GainNode|null=null
  const last=new Map<Cry,number>()
  function open() {
    if(audio) {void audio.resume();return}
    audio=new AudioContext()
    out=audio.createGain()
    out.gain.value=.5
    const limit=audio.createDynamicsCompressor()
    out.connect(limit).connect(audio.destination)
    noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
  }
  for(const name of ['pointerdown','keydown'] as const) addEventListener(name,open,{once:true})

  function tone(type:OscillatorType,from:number,to:number,length:number,volume:number,delay=0,wobble=0) {
    const a=audio!,t=a.currentTime+delay,o=a.createOscillator(),g=a.createGain()
    o.type=type
    o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+length)
    if(wobble){
      const l=a.createOscillator(),d=a.createGain()
      l.frequency.value=wobble;d.gain.value=from*.16
      l.connect(d).connect(o.frequency);l.start(t);l.stop(t+length)
    }
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+Math.min(.02,length*.2));g.gain.exponentialRampToValueAtTime(.0001,t+length)
    o.connect(g).connect(out!)
    o.start(t);o.stop(t+length+.02)
  }
  function hiss(type:BiquadFilterType,from:number,to:number,length:number,volume:number,q=1,delay=0) {
    const a=audio!,t=a.currentTime+delay,s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain()
    s.buffer=noise;s.loop=true
    f.type=type;f.Q.value=q
    f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+length)
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+length*.15);g.gain.exponentialRampToValueAtTime(.0001,t+length)
    s.connect(f).connect(g).connect(out!)
    s.start(t,Math.random()*.5);s.stop(t+length+.02)
  }
  /** `pitch` ist die Grundlage der Art in Hz: 60 schwer, 400 klein. */
  return (cry:Cry,pitch:number,distance:number)=>{
    if(!audio || audio.state!=='running' || distance>38) return
    const now=audio.currentTime
    if(now-(last.get(cry)??-1)<.055) return
    last.set(cry,now)
    const v=.3/(1+(distance/9)**2)
    if(cry==='notice'){tone('sawtooth',pitch*.8,pitch*1.5,.16,v*.35,0,23);tone('triangle',pitch*1.6,pitch*.9,.34,v*.5,.12,17)}
    if(cry==='windup') tone('triangle',pitch*.7,pitch*1.25,.3,v*.42,0,9)
    if(cry==='swing') hiss('bandpass',420+pitch*2,1900+pitch*3,.19,v*.75,1.3)
    if(cry==='impact'){tone('sine',150,38,.32,v*1.5);hiss('lowpass',900,120,.3,v*1.1)}
    if(cry==='hurt'){tone('square',pitch*1.35,pitch*.7,.11,v*.26,0,31);hiss('highpass',1500,900,.06,v*.4)}
    if(cry==='clang'){for(const f of [870,1310,2140]) tone('triangle',f+pitch,f*.97+pitch,.36,v*.34);hiss('highpass',3800,2300,.07,v*.6)}
    if(cry==='break'){tone('sine',210,46,.5,v*1.5);for(const [i,f] of [523,784,1175].entries()) tone('triangle',f,f*1.01,.5,v*.4,.03+i*.035);hiss('bandpass',3000,400,.34,v)}
    if(cry==='down'){tone('sawtooth',pitch*1.1,pitch*.35,.5,v*.3,0,13);for(const [i,f] of [659,880,1319,1760].entries()) tone('sine',f,f,.7,v*.26,.16+i*.07)}
    if(cry==='shot'){tone('sine',pitch*3,pitch*1.2,.17,v*.6);hiss('bandpass',2400,700,.17,v*.5,2)}
    if(cry==='heal') for(const [i,f] of [440,554,659].entries()) tone('sine',f,f*1.02,.6,v*.4,i*.08,5)
    if(cry==='rise'){hiss('lowpass',180,1400,.6,v*.9);tone('sine',pitch*.4,pitch*.9,.6,v*.5,0,7)}
  }
}
export type Voices=ReturnType<typeof voices>
