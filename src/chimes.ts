import type * as T from 'three/webgpu'
import type { Campaign } from './campaign'
import { tale } from './story/shared'

// Aller Ton entsteht hier mit der Web Audio API: Windbett, Musik nach Lage, Stimmlaute, Akzente.
// Der Wind ist die Hauptstimme. Steht er, hört man nur noch einzelne Saiten.

export type Track='titel'|'dorf'|'weite'|'stille'|'gefahr'|'boss'|'trauer'|'hoffnung'|'finale'|'aus'
/** Übergang, bis game.ts umgestellt ist. */
export const bellSites=[{x:6,z:10,h:1.9,name:'Brücke'},{x:-12,z:-37,h:1.85,name:'Burghof'},{x:42,z:-23,h:24,name:'Ostturm'}]
type Score={root:number,scale:readonly number[],bpm:number,pluck:number,flute:number,pad:number,drum:number,motif:number}
const hira=[0,2,3,7,8],insen=[0,1,5,7,10],yo=[0,2,5,7,9]
const scores:Record<Track,Score>={
  titel:{root:146.83,scale:yo,bpm:62,pluck:.5,flute:.5,pad:.5,drum:0,motif:.7},
  dorf:{root:146.83,scale:yo,bpm:84,pluck:.62,flute:.3,pad:.26,drum:.06,motif:.35},
  weite:{root:130.81,scale:yo,bpm:68,pluck:.36,flute:.42,pad:.5,drum:0,motif:.22},
  stille:{root:110,scale:insen,bpm:46,pluck:.16,flute:0,pad:.16,drum:0,motif:0},
  gefahr:{root:110,scale:insen,bpm:122,pluck:.42,flute:0,pad:.3,drum:.72,motif:0},
  boss:{root:98,scale:insen,bpm:136,pluck:.5,flute:.16,pad:.52,drum:1,motif:.12},
  trauer:{root:130.81,scale:hira,bpm:52,pluck:.3,flute:.34,pad:.42,drum:0,motif:.5},
  hoffnung:{root:146.83,scale:yo,bpm:74,pluck:.5,flute:.5,pad:.56,drum:.12,motif:.8},
  finale:{root:146.83,scale:yo,bpm:140,pluck:.6,flute:.5,pad:.6,drum:.95,motif:.6},
  aus:{root:110,scale:insen,bpm:60,pluck:0,flute:0,pad:0,drum:0,motif:0}
}
/** Das Lied, das Akane gesummt hat. Halbtöne über dem Grundton, null = Pause. */
export const motif=[7,null,9,12,null,9,7,null,5,null,2,5,7,null,null,null] as const

const mute=()=>{}
/** Klänge für alle Teile der Geschichte. Bis das Audiogerät läuft, sind sie stumm. */
export const sound={
  blip:mute as (pitch:number,level?:number)=>void,
  music:mute as (track:Track,tune?:number)=>void,
  hum:mute as (root?:number,level?:number)=>void,
  bell:mute as (pitch:number,level?:number,length?:number)=>void,
  /** Windstoß: Rauschen, das ansteigt und verweht. */
  gust:mute as (seconds:number,level?:number,pitch?:number)=>void,
  thud:mute as (level?:number,pitch?:number)=>void,
  roar:mute as (pitch?:number,level?:number,seconds?:number)=>void,
  shard:mute as ()=>void,
  volume:.8,
  setVolume:mute as (value:number)=>void
}

export function chimes(_scene:T.Scene,_story:Campaign,_notify:(text:string)=>void) {
  const audio=new AudioContext()
  const main=audio.createGain(),press=audio.createDynamicsCompressor(),score=audio.createGain()
  const stored=Number(localStorage.getItem('kazehana.ton')??.8)
  sound.volume=Number.isFinite(stored)?Math.max(0,Math.min(1,stored)):.8
  main.gain.value=sound.volume
  main.connect(press).connect(audio.destination)
  score.connect(main)
  // Nachhall: einfache Faltung aus abklingendem Rauschen.
  const room=audio.createConvolver(),wet=audio.createGain()
  const tail=audio.createBuffer(2,audio.sampleRate*2.6,audio.sampleRate)
  for(let c=0;c<2;c++) {
    const data=tail.getChannelData(c)
    for(let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*(1-i/data.length)**3.2
  }
  room.buffer=tail
  wet.gain.value=.22
  room.connect(wet).connect(main)
  score.connect(room)
  sound.setVolume=value=>{
    sound.volume=value
    main.gain.setTargetAtTime(value,audio.currentTime,.05)
    localStorage.setItem('kazehana.ton',String(value))
  }
  const noise=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate)
  {
    const data=noise.getChannelData(0)
    let low=0
    for(let i=0;i<data.length;i++) {low+=.12*((Math.random()*2-1)-low);data[i]=low*2.6}
  }
  function hiss(filter:BiquadFilterType,frequency:number,q:number) {
    const source=audio.createBufferSource(),band=audio.createBiquadFilter(),gain=audio.createGain()
    source.buffer=noise
    source.loop=true
    band.type=filter
    band.frequency.value=frequency
    band.Q.value=q
    gain.gain.value=0
    source.connect(band).connect(gain)
    return {source,band,gain}
  }
  const breeze=hiss('bandpass',420,.7),whistle=hiss('bandpass',1250,5)
  for(const bed of [breeze,whistle]) {bed.gain.connect(main);bed.source.start()}
  function enable() {if(audio.state==='suspended') void audio.resume()}
  for(const event of ['pointerdown','keydown','touchend']) addEventListener(event,enable)
  document.addEventListener('visibilitychange',()=>{if(document.hidden) void audio.suspend();else enable()})

  const live=()=>audio.state==='running'
  function tone(type:OscillatorType,hz:number,at:number,attack:number,hold:number,release:number,level:number,out:AudioNode,glide=0) {
    const osc=audio.createOscillator(),gain=audio.createGain(),end=at+attack+hold+release
    osc.type=type
    osc.frequency.setValueAtTime(hz,at)
    if(glide) osc.frequency.exponentialRampToValueAtTime(Math.max(20,hz*glide),end)
    gain.gain.setValueAtTime(.0001,at)
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002,level),at+attack)
    gain.gain.setValueAtTime(Math.max(.0002,level),at+attack+hold)
    gain.gain.exponentialRampToValueAtTime(.0001,end)
    osc.connect(gain).connect(out)
    osc.start(at);osc.stop(end+.05)
    return osc
  }
  function burst(at:number,hz:number,q:number,length:number,level:number,out:AudioNode,type:BiquadFilterType='bandpass') {
    const {source,band,gain}=hiss(type,hz,q)
    gain.gain.setValueAtTime(level,at)
    gain.gain.exponentialRampToValueAtTime(.0001,at+length)
    gain.connect(out)
    source.start(at,Math.random()*3);source.stop(at+length+.05)
    return band
  }
  // ---------- Instrumente
  const soft=audio.createBiquadFilter()
  soft.type='lowpass'
  soft.frequency.value=2600
  soft.connect(score)
  function koto(hz:number,at:number,level:number) {
    tone('triangle',hz,at,.004,0,1.5,level*.17,soft)
    tone('sawtooth',hz*1.002,at,.003,0,.32,level*.045,soft)
    burst(at,hz*5,2,.03,level*.1,soft)
  }
  function flute(hz:number,at:number,length:number,level:number) {
    const osc=tone('sine',hz,at,.11,length*.7,.35,level*.09,score)
    const lfo=audio.createOscillator(),depth=audio.createGain()
    lfo.frequency.value=5.2
    depth.gain.setValueAtTime(0,at)
    depth.gain.linearRampToValueAtTime(hz*.011,at+.4)
    lfo.connect(depth).connect(osc.frequency)
    lfo.start(at);lfo.stop(at+length+.6)
    tone('sine',hz*2,at,.14,length*.6,.3,level*.018,score)
    burst(at,hz*2.2,3,length*.6,level*.05,score)
  }
  function pad(hz:number,at:number,length:number,level:number) {
    const low=audio.createBiquadFilter()
    low.type='lowpass'
    low.frequency.setValueAtTime(260,at)
    low.frequency.linearRampToValueAtTime(720,at+length*.5)
    low.frequency.linearRampToValueAtTime(260,at+length)
    low.connect(score)
    for(const detune of [.996,1,1.005]) tone('sawtooth',hz*detune,at,length*.35,length*.25,length*.5,level*.028,low)
  }
  function taiko(at:number,level:number,hz=96) {
    tone('sine',hz,at,.003,.02,.42,level*.5,score,.42)
    burst(at,900,.8,.07,level*.3,score)
  }

  // ---------- Spielwerk: alle 16 Schritte eine neue oder wiederholte Phrase
  let track:Track='aus',wanted:Track='aus',tune=1,phrase:(number|null)[]=[],again=0,step=0,due=0,swell=1
  const pick=(list:readonly number[])=>list[Math.floor(Math.random()*list.length)]
  function compose(s:Score) {
    if(again>0) {again--;return}
    if(Math.random()<s.motif) {phrase=[...motif];again=0;return}
    let degree=Math.floor(Math.random()*5)
    const busy=s.bpm>110?.72:s.bpm<50?.2:.46
    phrase=Array.from({length:16},(_,i)=>{
      if(Math.random()>busy*(i%4===0?1.5:i%2===0?1.05:.6)) return null
      degree=Math.max(-3,Math.min(9,degree+pick([-2,-1,-1,1,1,2])))
      return s.scale[((degree%5)+5)%5]+12*Math.floor(degree/5)
    })
    again=pick([1,1,2])
  }
  function beat(s:Score,at:number,length:number) {
    const i=step%16,bar=Math.floor(step/16)
    if(i===0) compose(s)
    const root=s.root*tune,note=phrase[i],hz=(n:number)=>root*2**(n/12)
    if(note!==null && note!==undefined) {
      if(s.pluck) koto(hz(note)*(bar%4===3?2:1),at,s.pluck*(i%4===0?1:.72))
      if(s.flute && bar%2===1 && i%2===0) flute(hz(note)*2,at,length*3,s.flute)
    }
    if(s.pad && step%32===0) for(const n of [0,s.scale[3],s.scale[bar%4===2?1:2]+(bar%4===2?12:0)]) pad(hz(n)/2,at,length*36,s.pad)
    if(s.drum) {
      const strong=[0,6,10].includes(i),light=s.bpm>110 && [3,8,12,14,15].includes(i)
      if(strong) taiko(at,s.drum*(i?.6:.95))
      else if(light) taiko(at,s.drum*.28,170)
      if(s.drum>.9 && bar%4===3 && i>11) taiko(at,s.drum*.55,120+i*6)
    }
    step++
  }
  function play() {
    if(!live()) return
    if(wanted!==track) {
      // Kurz ausblenden, dann im neuen Takt beginnen.
      swell=Math.max(0,swell-.09)
      score.gain.setTargetAtTime(swell,audio.currentTime,.05)
      if(swell>0) return
      track=wanted;step=again=0;phrase=[]
      due=audio.currentTime+.12
      swell=1
      score.gain.setTargetAtTime(1,audio.currentTime+.05,.2)
    }
    const s=scores[track],length=60/s.bpm/2
    if(track==='aus') return
    if(due<audio.currentTime-.5) due=audio.currentTime+.05
    while(due<audio.currentTime+.25) {beat(s,due,length);due+=length}
  }
  setInterval(play,90)

  sound.music=(next,pitch=1)=>{wanted=next;tune=pitch}
  sound.blip=(pitch,level=1)=>{
    if(!live()) return
    const at=audio.currentTime,hz=pitch*(.92+.2*Math.random())
    tone('triangle',hz,at,.008,.012,.06,.034*level,main,.86)
    tone('sine',hz*2.02,at,.006,.01,.04,.012*level,main)
  }
  sound.bell=(hz,level=1,length=2.5)=>{
    if(!live()) return
    const at=audio.currentTime
    tone('sine',hz,at,.006,0,length,.1*level,score)
    tone('sine',hz*2.76,at,.004,0,length*.45,.03*level,score)
    tone('sine',hz*5.4,at,.003,0,length*.2,.012*level,score)
  }
  sound.hum=(root=196,level=1)=>{
    if(!live()) return
    let at=audio.currentTime+.1
    for(const [i,n] of motif.entries()) {
      if(n!==null) {
        const held=motif[i+1]===null?.62:.32
        tone('sine',root*2**(n/12),at,.09,held*.6,.28,.07*level,score)
        tone('triangle',root*2**(n/12),at,.12,held*.5,.22,.012*level,score)
      }
      at+=.34
    }
  }
  sound.gust=(seconds,level=1,pitch=520)=>{
    if(!live()) return
    const at=audio.currentTime,{source,band,gain}=hiss('bandpass',pitch*.5,.9)
    band.frequency.linearRampToValueAtTime(pitch*1.8,at+seconds*.4)
    band.frequency.linearRampToValueAtTime(pitch*.5,at+seconds)
    gain.gain.setValueAtTime(.0001,at)
    gain.gain.exponentialRampToValueAtTime(.55*level,at+seconds*.35)
    gain.gain.exponentialRampToValueAtTime(.0001,at+seconds)
    gain.connect(main)
    source.start(at,Math.random()*3);source.stop(at+seconds+.1)
  }
  sound.thud=(level=1,pitch=70)=>{
    if(!live()) return
    const at=audio.currentTime
    tone('sine',pitch,at,.004,.05,.9,.6*level,main,.4)
    burst(at,260,.6,.5,.5*level,main,'lowpass')
  }
  sound.roar=(pitch=150,level=1,seconds=1.6)=>{
    if(!live()) return
    const at=audio.currentTime,low=audio.createBiquadFilter()
    low.type='lowpass'
    low.frequency.setValueAtTime(500,at)
    low.frequency.linearRampToValueAtTime(1900,at+seconds*.3)
    low.frequency.linearRampToValueAtTime(300,at+seconds)
    low.connect(score)
    for(const k of [1,1.013,.5,1.5]) tone('sawtooth',pitch*k,at,.07,seconds*.4,seconds*.5,.085*level,low,.6)
    burst(at,900,.7,seconds*.8,.4*level,low)
  }
  sound.shard=()=>{
    if(!live()) return
    for(const [j,n] of [12,19,24,31,36].entries()) {
      const at=audio.currentTime+j*.09
      tone('sine',293.66*2**(n/12),at,.004,0,1.6-.2*j,.05,score)
    }
  }
  function update(t:number) {
    if(!live()) return
    const at=audio.currentTime,w=tale.wind
    const pulse=.5+.5*Math.sin(t*.31)*Math.sin(t*.13+1)
    breeze.gain.gain.setTargetAtTime(w*(.035+.06*pulse),at,.5)
    breeze.band.frequency.setTargetAtTime(330+260*pulse,at,.6)
    whistle.gain.gain.setTargetAtTime(w*.014*pulse**2,at,.5)
    whistle.band.frequency.setTargetAtTime(1050+500*pulse,at,.8)
  }
  /** Kampfklang: kurzer Ton, `high` klingt nach. */
  function strike(hz:number,high=false) {
    if(!live()) return
    const at=audio.currentTime
    tone('triangle',hz,at,.005,0,high?.5:.16,.075,main)
    if(hz<160) burst(at,420,.7,.14,.28,main)
  }
  return {update,tone:strike}
}
