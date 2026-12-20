// Trommel, Holz, Wasser und Glocke, alles gerechnet. Das Audiogerät öffnet erst beim ersten Training.
export function sound() {
  let audio:AudioContext|undefined,noise:AudioBuffer|undefined,out:GainNode|undefined
  function open() {
    if(!audio) {
      audio=new AudioContext()
      out=audio.createGain()
      out.gain.value=.55
      out.connect(audio.destination)
      noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
      const data=noise.getChannelData(0)
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
    }
    if(audio.state==='suspended') void audio.resume()
    return audio
  }
  function tone(from:number,to:number,length:number,level:number,type:OscillatorType='sine',delay=0) {
    const a=open(),start=a.currentTime+delay,osc=a.createOscillator(),gain=a.createGain()
    osc.type=type
    osc.frequency.setValueAtTime(from,start)
    osc.frequency.exponentialRampToValueAtTime(Math.max(20,to),start+length*.6)
    gain.gain.setValueAtTime(.0001,start)
    gain.gain.exponentialRampToValueAtTime(level,start+.006)
    gain.gain.exponentialRampToValueAtTime(.0001,start+length)
    osc.connect(gain).connect(out!)
    osc.start(start);osc.stop(start+length+.03)
  }
  function hiss(frequency:number,q:number,length:number,level:number,type:BiquadFilterType='bandpass',to=frequency,rise=.005) {
    const a=open(),start=a.currentTime,source=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain()
    source.buffer=noise!
    source.loop=true
    filter.type=type;filter.Q.value=q
    filter.frequency.setValueAtTime(frequency,start)
    filter.frequency.exponentialRampToValueAtTime(to,start+length)
    gain.gain.setValueAtTime(.0001,start)
    gain.gain.exponentialRampToValueAtTime(level,start+rise)
    gain.gain.exponentialRampToValueAtTime(.0001,start+length)
    source.connect(filter).connect(gain).connect(out!)
    source.start(start,Math.random()*.5);source.stop(start+length+.03)
  }
  return {
    open,
    drum(power=1) {tone(118*(.8+.25*power),46,.5,.6*power);hiss(340,.8,.09,.32*power,'lowpass')},
    rim() {tone(760,520,.06,.12,'triangle')},
    wood(power=1) {tone(420+90*power,250,.11,.34*power,'triangle');hiss(1500,1.6,.05,.3*power)},
    thud(power=1) {tone(74,32,.6,.8*power);hiss(190,.7,.3,.5*power,'lowpass')},
    cut(power=1) {hiss(5200,1.1,.17,.3*power,'bandpass',1500);tone(1500,620,.09,.1*power,'triangle')},
    whoosh(power=1) {hiss(420,1.2,.34,.24*power,'bandpass',1700,.1)},
    crack() {hiss(2100,.7,.1,.5,'highpass');tone(300,120,.12,.3,'square')},
    splash(power=1) {hiss(900,.6,.7,.42*power,'lowpass',260);hiss(3600,.8,.34,.2*power)},
    breath(inward:boolean) {hiss(inward?480:900,.9,1.1,.08,'bandpass',inward?1150:360,.45)},
    parry(power=1) {tone(2350,2180,.6,.13*power,'triangle');tone(3520,3400,.4,.07*power);hiss(6200,1.4,.08,.2*power)},
    miss() {tone(170,92,.22,.2,'triangle')},
    chime(step=0) {
      const hz=587*2**([0,2,4,7,9,12,14,16,19,21][step%10]/12)
      tone(hz,hz*.998,1.5,.14);tone(hz*2.76,hz*2.75,.7,.035)
    },
    gong() {tone(98,94,3.4,.42);tone(147.6,146,2.6,.2);tone(261,259,1.9,.1);tone(411,408,1.3,.06)},
    learned() {[0,4,7,12,16].forEach((n,i)=>{const hz=392*2**(n/12);tone(hz,hz,1.9,.13,'sine',i*.11);tone(hz*2,hz*2,1.1,.035,'sine',i*.11)})}
  }
}
export type Sound=ReturnType<typeof sound>
