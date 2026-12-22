import { clamp, mix } from './geometry'

// Ein Tongerät für das ganze Spiel. Alles läuft über fünf Schienen in denselben Regler, denselben Raum und dieselbe
// Schutzstufe. Klänge an einem Ort bekommen Richtung, Entfernung und Luftdämpfung. Keine Aufnahmen, alles gerechnet.

const audio=new AudioContext()
const {sampleRate}=audio
export const live=()=>audio.state==='running'
const main=audio.createGain(),glue=audio.createDynamicsCompressor(),guard=audio.createDynamicsCompressor()
// Erst sanft zusammenhalten, dann Spitzen abfangen.
glue.threshold.value=-20;glue.ratio.value=2.6;glue.knee.value=18;glue.attack.value=.012;glue.release.value=.24
guard.threshold.value=-3;guard.ratio.value=20;guard.knee.value=0;guard.attack.value=.002;guard.release.value=.09
main.connect(glue).connect(guard).connect(audio.destination)

export type Bus='music'|'effects'|'ambience'|'voices'|'ui'
const levels:Record<Bus,number>={music:1,effects:.9,ambience:.8,voices:.95,ui:.8}
const rail=(name:Bus)=>{const g=audio.createGain();g.gain.value=levels[name];g.connect(main);return g}
const bus:Record<Bus,GainNode>={music:rail('music'),effects:rail('effects'),ambience:rail('ambience'),voices:rail('voices'),ui:rail('ui')}

/** Gleichmäßiges und weiches Rauschen, je einmal für alle. */
function hissing(seconds:number,soft:boolean) {
  const buffer=audio.createBuffer(1,sampleRate*seconds,sampleRate),data=buffer.getChannelData(0)
  let low=0
  for(let i=0;i<data.length;i++) {
    const w=Math.random()*2-1
    low+=.12*(w-low)
    data[i]=soft?low*2.6:w
  }
  return buffer
}
const white=hissing(3,false),noise=hissing(4,true)

// Raum: ein paar frühe Rückwürfe, dann ein Ausklang, der nach oben hin schneller stirbt.
const room=audio.createConvolver(),wet=audio.createGain()
{
  const seconds=2.7,buffer=audio.createBuffer(2,sampleRate*seconds,sampleRate)
  for(let c=0;c<2;c++) {
    const data=buffer.getChannelData(c)
    let low=0
    for(let i=0;i<data.length;i++) {
      const k=i/data.length
      low+=mix(.85,.09,Math.min(1,k*1.7))*((Math.random()*2-1)-low)
      data[i]=low*(1-k)**3.4*Math.min(1,i/(sampleRate*.012))*(1+1.3*k)
    }
    for(const [ms,level] of c?[[17,.7],[29,-.5],[43,.42],[67,-.3]]:[[13,.7],[23,.52],[47,-.4],[71,.28]]) data[Math.floor(ms*sampleRate/1000)]+=level
  }
  room.buffer=buffer
}
wet.gain.value=.22
room.connect(wet).connect(main)

function wake() {if(audio.state==='suspended' && !document.hidden) void audio.resume()}
for(const event of ['pointerdown','keydown','touchend']) addEventListener(event,wake)
document.addEventListener('visibilitychange',()=>{if(document.hidden) void audio.suspend();else wake()})

/** Ohr des Spielers: Ort der Figur, Blick der Kamera. */
const ear={x:0,y:0,z:0,rx:1,rz:0}
export const engine={audio,main,room,bus,noise,white,
  hear(x:number,y:number,z:number,rightX:number,rightZ:number) {
    const l=Math.hypot(rightX,rightZ)||1
    ear.x=x;ear.y=y;ear.z=z;ear.rx=rightX/l;ear.rz=rightZ/l
  },
  /** Nachhall des Orts, um .22 herum. */
  space(level:number) {wet.gain.setTargetAtTime(level,audio.currentTime,1.2)},
  /** Musik und Umgebung machen einem wichtigen Schlag kurz Platz. */
  duck(depth:number,seconds=.5) {
    const at=audio.currentTime
    for(const name of ['music','ambience'] as const) {
      const g=bus[name].gain
      g.cancelScheduledValues(at)
      g.setTargetAtTime(levels[name]*(1-depth),at,.02)
      g.setTargetAtTime(levels[name],at+.08,seconds)
    }
  }
}
export type Spot={x:number,y:number,z:number}
export const away=(s:Spot)=>Math.hypot(s.x-ear.x,s.y-ear.y,s.z-ear.z)

/** Eingang für einen Klang an einem Ort. `size`: Entfernung, in der er halb so laut ist. Nichts, wenn er unhörbar wäre. */
export function place(name:Bus,spot:Spot|null,size=9,echo=.3):GainNode|null {
  if(!live()) return null
  const input=audio.createGain()
  if(!spot) {
    input.connect(bus[name])
    if(echo) {const send=audio.createGain();send.gain.value=echo;input.connect(send).connect(room)}
    return input
  }
  const dx=spot.x-ear.x,dz=spot.z-ear.z,d=away(spot),gain=1/(1+(d/size)**2)
  if(gain<.012) return null
  const air=audio.createBiquadFilter(),pan=audio.createStereoPanner(),send=audio.createGain()
  air.type='lowpass'
  air.frequency.value=900+17000*Math.exp(-d/38)
  // Ganz nah hört man Klänge auf beiden Ohren.
  pan.pan.value=clamp((dx*ear.rx+dz*ear.rz)/Math.max(1,d),-1,1)*.85*Math.min(1,d/2.5)
  input.gain.value=gain
  send.gain.value=echo*(1+Math.min(2.5,d/14))
  input.connect(air).connect(pan).connect(bus[name])
  air.connect(send).connect(room)
  return input
}

/** Tonhöhe oder Filter als Kurve: Werte gleichmäßig über die Länge verteilt. */
export type Curve=number|readonly number[]
function bend(p:AudioParam,curve:Curve,at:number,length:number,k=1) {
  if(typeof curve==='number') {p.setValueAtTime(curve*k,at);return}
  p.setValueAtTime(curve[0]*k,at)
  for(let i=1;i<curve.length;i++) p.linearRampToValueAtTime(curve[i]*k,at+length*i/(curve.length-1))
}
function swell(level:number,at:number,attack:number,length:number) {
  const g=audio.createGain()
  g.gain.setValueAtTime(.0001,at)
  g.gain.exponentialRampToValueAtTime(Math.max(.0002,level),at+attack)
  g.gain.exponentialRampToValueAtTime(.0001,at+length)
  return g
}
/** Rauschstoß durch ein Filter. */
export function burst(out:AudioNode|null,hz:Curve,q:number,length:number,level:number,
  {type='bandpass',delay=0,attack=.004,soft=false}:{type?:BiquadFilterType,delay?:number,attack?:number,soft?:boolean}={}) {
  if(!out) return
  const at=audio.currentTime+delay,source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=swell(level,at,attack,length)
  source.buffer=soft?noise:white
  source.loop=true
  filter.type=type;filter.Q.value=q
  bend(filter.frequency,hz,at,length)
  source.connect(filter).connect(gain).connect(out)
  source.start(at,Math.random()*2);source.stop(at+length+.03)
}
/** Ton mit Verlauf. */
export function tone(out:AudioNode|null,hz:Curve,length:number,level:number,
  {type='sine',delay=0,attack=.004}:{type?:OscillatorType,delay?:number,attack?:number}={}) {
  if(!out) return
  const at=audio.currentTime+delay,osc=audio.createOscillator(),gain=swell(level,at,attack,length)
  osc.type=type
  bend(osc.frequency,hz,at,length)
  osc.connect(gain).connect(out)
  osc.start(at);osc.stop(at+length+.03)
}

/** Eine Stimme: Kehle (Sägezahn und Hauch) hinter einem Rachen aus Formanten, die sich beim Rufen verschieben. */
export type Throat={
  pitch:readonly number[],length:number,level:number
  /** [Verlauf, Güte, Anteil] */
  mouth:readonly (readonly [Curve,number,number])[]
  /** Anteil Hauch. */
  breath?:number
  /** Meckern, Schnurren, Knurren: Schläge je Sekunde und Tiefe. */
  shake?:readonly [number,number]
  /** Beben der Tonhöhe. */
  waver?:readonly [number,number]
  delay?:number,attack?:number
}
export function sing(out:AudioNode|null,v:Throat,k=1) {
  if(!out) return
  const at=audio.currentTime+(v.delay??0),{length}=v,end=at+length,attack=v.attack??Math.min(.06,length*.2)
  const body=audio.createGain(),osc=audio.createOscillator(),throat=audio.createGain(),air=audio.createBufferSource(),breath=audio.createGain()
  osc.type='sawtooth'
  bend(osc.frequency,v.pitch,at,length,k)
  throat.gain.value=.5
  air.buffer=white;air.loop=true
  breath.gain.value=v.breath??.08
  osc.connect(throat);air.connect(breath)
  body.gain.setValueAtTime(.0001,at)
  body.gain.exponentialRampToValueAtTime(v.level,at+attack)
  body.gain.setValueAtTime(v.level,at+Math.max(attack,length*.55))
  body.gain.exponentialRampToValueAtTime(.0001,end)
  if(v.waver) {
    const lfo=audio.createOscillator(),depth=audio.createGain()
    lfo.frequency.value=v.waver[0]
    depth.gain.value=v.waver[1]*v.pitch[0]*k
    lfo.connect(depth).connect(osc.frequency)
    lfo.start(at);lfo.stop(end)
  }
  let last:AudioNode=body
  if(v.shake) {
    const [rate,deep]=v.shake,gate=audio.createGain(),lfo=audio.createOscillator(),depth=audio.createGain()
    gate.gain.value=1-deep/2
    lfo.frequency.value=rate*(.95+Math.random()*.1)
    depth.gain.value=deep/2
    lfo.connect(depth).connect(gate.gain)
    lfo.start(at);lfo.stop(end)
    body.connect(gate)
    last=gate
  }
  for(const [hz,q,share] of v.mouth) {
    const f=audio.createBiquadFilter(),g=audio.createGain()
    f.type='bandpass';f.Q.value=q
    bend(f.frequency,hz,at,length,Math.sqrt(k))
    g.gain.value=share
    throat.connect(f);breath.connect(f)
    f.connect(g).connect(body)
  }
  last.connect(out)
  osc.start(at);osc.stop(end+.02)
  air.start(at,Math.random()*2);air.stop(end+.02)
}

/** Dauerklang aus Rauschen, dessen Lautstärke und Farbe jemand führt. */
export function bed(name:Bus,type:BiquadFilterType,hz:number,q:number,soft=true) {
  const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
  source.buffer=soft?noise:white
  source.loop=true
  filter.type=type;filter.frequency.value=hz;filter.Q.value=q
  gain.gain.value=0
  source.connect(filter).connect(gain).connect(bus[name])
  source.start(0,Math.random()*3)
  let was=-1,colour=-1
  return (level:number,frequency=hz,time=.4)=>{
    const at=audio.currentTime
    // Nur wirkliche Änderungen weitergeben.
    if(Math.abs(level-was)>.0008) {was=level;gain.gain.setTargetAtTime(level,at,time)}
    if(Math.abs(frequency-colour)>colour*.015) {colour=frequency;filter.frequency.setTargetAtTime(frequency,at,time)}
  }
}

/** Handgriffe und Körper, für Begegnungen mit Tieren. */
export type Foley='stroke'|'grab'|'blade'|'gurgle'|'drop'|'splat'
export function foley(name:Foley,x:number,y:number,z:number,level=1) {
  const out=place('effects',{x,y,z},10,.14)
  if(!out) return
  if(name==='stroke') {burst(out,[1500,3400,1900],.8,.75,.07*level,{attack:.25});burst(out,[600,900],.7,.6,.05*level,{attack:.2,soft:true})}
  if(name==='grab') {burst(out,[500,1500,600],.8,.22,.3*level,{attack:.03});tone(out,[120,70],.14,.28*level);burst(out,2600,1,.12,.1*level,{delay:.12})}
  if(name==='blade') {
    burst(out,[4200,2400,1300],1.3,.3,.3*level,{attack:.05})
    burst(out,[900,420],1.1,.34,.42*level,{attack:.03,delay:.07})
    tone(out,[2900,2650],.24,.018*level,{type:'triangle'})
    for(let i=0;i<5;i++) burst(out,700+Math.random()*900,3,.05,.2*level,{delay:.12+i*.045})
  }
  if(name==='gurgle') for(let i=0;i<13;i++) {
    const delay=i*.085+Math.random()*.05,hz=190+Math.random()*260
    tone(out,[hz,hz*1.9],.075,.1*level*(1-i/16),{delay})
    burst(out,480+Math.random()*500,3.5,.09,.16*level*(1-i/16),{delay})
  }
  if(name==='drop') {tone(out,[88,36],.42,.75*level);burst(out,[420,120],.7,.34,.7*level,{type:'lowpass'});burst(out,[1500,700],.7,.3,.12*level,{delay:.05,attack:.03})}
  if(name==='splat') for(let i=0;i<7;i++) burst(out,600+Math.random()*1700,2.2,.06+Math.random()*.06,.17*level,{delay:i*i*.012+Math.random()*.03})
}
