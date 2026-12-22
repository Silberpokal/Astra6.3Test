import type { PerspectiveCamera } from 'three/webgpu'
import { bed, burst, engine, live, place, sing, tone, type Spot, type Throat } from './acoustics'
import { biome, crater, natural, waterAt } from './biomes'
import type { Combat, Flash } from './combat'
import { on, stage } from './contracts'
import { ears, type Call, type Creature } from './fauna/herds'
import { clamp, mix, smooth } from './geometry'
import type { Hero } from './player'
import { tale } from './story/shared'
import { bridge, floor, ground, trail } from './terrain'

// Was die Welt von selbst hören lässt: Tritte, Kampf, Flug, Umgebung, Tiere, Oberfläche. Musik und Szenen stehen in chimes.ts.

const rnd=(a:number,b:number)=>a+Math.random()*(b-a)

// ---------- Tritte
type Ground='gras'|'erde'|'stein'|'sand'|'schnee'|'holz'|'wasser'|'asche'|'moor'|'salz'
const soils:readonly Ground[]=['gras','asche','salz','schnee','gras','gras','moor','sand','stein','gras']
function groundAt({x,y,z}:Spot):Ground {
  const h=ground(x,z),home=Math.max(Math.abs(x),Math.abs(z))<192
  if(Math.abs(x-6)<2.1 && Math.abs(z)<20 && y>bridge(z)-.4) return 'holz'
  if(y>h+.3) return 'holz'
  if(waterAt(x,z)>h+.02 || h<-.3) return 'wasser'
  if(trail(x,z)<.1) return home?'erde':soils[biome(x,z)]==='gras'?'erde':soils[biome(x,z)]
  return home?'gras':soils[biome(x,z)]
}
/** `weight` 1 = Mensch; Tiere .1 bis 2. */
function tread(out:GainNode|null,soil:Ground,level:number,weight:number) {
  if(!out) return
  const v=rnd(.85,1.15),deep=clamp(1.15-weight*.2,.7,1.6)*v,l=level*rnd(.8,1.05)
  // Ferse, dann Ballen: zwei kleine Ereignisse statt eines Klicks.
  const roll=rnd(.045,.075)
  const thump=(hz:number,power:number)=>tone(out,[hz*deep,hz*.55*deep],.09,power*l)
  if(soil==='gras') {thump(105,.3);burst(out,[2200*v,3600*v],.7,.13,.1*l,{attack:.02});burst(out,[3800*v,2600],.8,.11,.07*l,{delay:roll,attack:.02})}
  if(soil==='erde') {thump(125,.42);burst(out,[900*v,420],.7,.09,.3*l,{type:'lowpass'});burst(out,1900*v,1.1,.05,.07*l,{delay:roll})}
  if(soil==='stein') {thump(190,.26);burst(out,1700*v,1.4,.035,.24*l);burst(out,2900*v,1.8,.025,.11*l,{delay:roll});tone(out,[620*v,540],.04,.05*l,{type:'triangle'})}
  if(soil==='sand') {thump(82,.2);burst(out,[1500*v,700],.6,.17,.2*l,{attack:.025});burst(out,[2400*v,1300],.7,.13,.08*l,{delay:roll,attack:.03})}
  if(soil==='asche') {thump(74,.26);burst(out,[900*v,430],.6,.2,.24*l,{attack:.03});burst(out,[2800,1600],.8,.1,.05*l,{delay:roll,attack:.02})}
  if(soil==='schnee') {thump(88,.2);for(let i=0;i<6;i++) burst(out,rnd(1300,2900)*v,2.6,.035,.15*l,{delay:i*.019+rnd(0,.012)})}
  if(soil==='salz') {thump(150,.2);for(let i=0;i<4;i++) burst(out,rnd(2700,5200)*v,3.2,.026,.13*l,{delay:i*.021+rnd(0,.01)})}
  if(soil==='holz') {tone(out,[215*v,150],.12,.4*l,{type:'triangle'});tone(out,[402*v,330],.06,.13*l);burst(out,1100*v,1.3,.04,.13*l);burst(out,1700*v,1.5,.03,.06*l,{delay:roll})}
  if(soil==='wasser') {thump(95,.16);burst(out,[600,1900*v,900],.8,.24,.26*l,{attack:.02});for(let i=0;i<4;i++) {const hz=rnd(620,1500);tone(out,[hz,hz*1.7],.05,.05*l,{delay:rnd(.05,.26)})}}
  if(soil==='moor') {thump(72,.32);burst(out,[320,900*v,380],2.2,.2,.32*l,{attack:.03});burst(out,[1300,2100],2.6,.07,.1*l,{delay:.12});tone(out,[180,330*v],.07,.08*l,{delay:.13})}
}

// ---------- Tierstimmen
type Voice=Partial<Record<Call,readonly Throat[]>>
const say=(pitch:readonly number[],length:number,level:number,mouth:Throat['mouth'],more:Partial<Throat>={}):Throat=>({pitch,length,level,mouth,...more})
const again=(v:Throat,times:number,gap:number,fall=.97):Throat[]=>Array.from({length:times},(_,i)=>({...v,pitch:v.pitch.map(p=>p*fall**i),delay:i*gap}))
const mrr=say([27,27],2.4,.5,[[260,1.2,1],[720,1.4,.5],[1900,1,.16]],{breath:.5,shake:[25,.95],attack:.35})
const miau=say([510,730,640,430],.62,.36,[[[700,1500,950,600],3.2,1],[[1900,2700,2200],4,.5]],{breath:.05})
const cat:Voice={idle:[miau],pet:[mrr,{...miau,length:.34,level:.22,delay:.1}],alarm:[say([700,900,620],.4,.34,[[1300,2.4,1],[3300,2,.7]],{breath:.6})]}
const maeh=say([330,352,318],.85,.44,[[[620,760,700],3.4,1],[1450,4,.6],[2700,4,.24]],{breath:.07,shake:[8.5,.6],waver:[8.5,.03]})
const sheep:Voice={idle:[maeh],pet:[{...maeh,level:.28,length:.5,pitch:[290,300,270]}],alarm:[{...maeh,length:.45,level:.5,pitch:[390,430,380]}],
  pain:[say([430,560,520,400],1.05,.58,[[[900,1250,1000],2.6,1],[2300,3,.7]],{breath:.2,shake:[11,.7],waver:[11,.05]})]}
const meck=say([470,500,440],.7,.4,[[[850,1000,800],3.6,1],[1900,4,.7],[3100,4,.25]],{breath:.06,shake:[12.5,.75],waver:[12.5,.04]})
const goat:Voice={idle:[meck],pet:[{...meck,level:.26,length:.42}],alarm:[{...meck,pitch:[600,660,560],length:.32}],
  pain:[say([640,900,820,520],1.1,.56,[[[1200,1700,1200],2.4,1],[2900,3,.7]],{breath:.25,shake:[13,.7]})]}
const moo=say([98,142,138,88],1.7,.62,[[[300,560,480,300],2.6,1],[[820,1150,800],3.4,.5],[2300,3,.1]],{breath:.05,attack:.18})
const cow:Voice={idle:[moo],pet:[{...moo,length:.9,level:.34,pitch:[92,108,86]}],alarm:[{...moo,length:.8,pitch:[130,190,150]}],
  pain:[say([150,265,240,130],1.5,.72,[[[500,950,620],2.2,1],[1700,2.4,.6]],{breath:.22,waver:[7,.05]})]}
const deepCow:Voice={idle:[{...moo,pitch:[66,84,74,58],level:.66}],pet:[{...moo,length:.9,level:.34,pitch:[62,72,58]}],alarm:[{...moo,length:.7,pitch:[90,130,95]}],
  pain:[say([105,190,170,90],1.6,.75,[[[420,800,520],2.2,1],[1400,2.4,.6]],{breath:.25,waver:[7,.05]})]}
const oink=say([128,164,118],.15,.5,[[[420,700,430],2.4,1],[1350,3,.5]],{breath:.7,shake:[34,.7]})
const pig:Voice={idle:again(oink,3,.24),pet:again({...oink,level:.34,length:.24,pitch:[96,110,88]},4,.36),alarm:again({...oink,pitch:[230,320,240]},2,.2),
  pain:[say([820,1380,1240,1420,760],1.25,.5,[[[1500,2300,1800],2,1],[3400,2.4,.6]],{breath:.22,waver:[17,.05]})]}
const gack=say([560,720,430],.075,.4,[[[1100,1500,1000],3,1],[2600,3,.5]],{breath:.14,attack:.008})
const hen:Voice={idle:again(gack,3,.19,.94),pet:again({...gack,level:.24,length:.16,pitch:[360,400,330]},4,.27,.98),
  alarm:[...again(gack,4,.11,1.04),{...gack,pitch:[700,1150,980,640],length:.34,delay:.5}],pain:[say([900,1500,1200,1550,820],.8,.44,[[2100,2,1],[3600,2.4,.6]],{breath:.25,shake:[19,.7]})]}
const wieher=say([720,1180,1060,820,520],1.5,.42,[[[1200,1900,1200],2,1],[3000,2.6,.5]],{breath:.16,waver:[11,.09],shake:[11,.45]})
const horse:Voice={idle:[wieher],pet:[say([112,128,96],1,.42,[[380,2,1],[1150,2.6,.4]],{breath:.4,shake:[17,.8]})],
  alarm:[say([300,260],.42,.4,[[900,.9,1],[2400,.8,.7]],{breath:2.2})]}
const bell=say([300,390,340,250],.34,.46,[[[600,950,620],2.4,1],[1900,3,.4]],{breath:.35})
const deer:Voice={idle:[{...bell,level:.3,length:.5,pitch:[180,210,170]}],pet:[say([210,240,205],.45,.24,[[520,3,1],[1500,3,.3]],{breath:.12})],alarm:[bell],
  pain:[say([560,900,820,480],1,.52,[[[1100,1600,1000],2.2,1],[2800,2.6,.6]],{breath:.3,waver:[9,.06]})]}
const yip=say([640,1050,760],.17,.34,[[[1300,2100,1500],2.4,1],[3200,3,.4]],{breath:.2})
const fox:Voice={idle:again(yip,3,.27),pet:again({...yip,level:.2,length:.24,pitch:[780,980,860]},4,.2,1.03),alarm:[{...yip,pitch:[900,1300,700]}]}
const growl=say([58,72,54],1.3,.6,[[240,1.4,1],[650,1.8,.6],[1500,1.6,.25]],{breath:.8,shake:[21,.85],attack:.2})
const leopard:Voice={idle:[growl],pet:[{...mrr,pitch:[21,21],level:.6}],alarm:[{...growl,length:.6,pitch:[90,120,80]}]}
const quiek=say([1500,2250,1700],.11,.2,[[2100,2,1],[4200,2.6,.5]],{breath:.14})
const small:Voice={pet:again({...quiek,level:.12,length:.09,pitch:[900,1100,950]},4,.17),alarm:[quiek],
  pain:[say([1500,2500,2300,1400],.7,.4,[[2400,1.8,1],[4200,2,.5]],{breath:.2,waver:[21,.06]})]}
const otter:Voice={idle:again(quiek,3,.17,1.05),pet:again({...quiek,pitch:[1100,1500,1250],level:.17},5,.15),alarm:[{...quiek,length:.22,level:.28}]}
const voices:Record<string,Voice>={Rotkater:cat,Mondkatze:cat,Glückskatze:cat,Schattenkatze:cat,Schneeleopard:leopard,Wolkenschaf:sheep,
  Dorfziege:goat,Steinbock:goat,Korallenziege:goat,Zottelrind:cow,Sturmyak:deepCow,Moorbüffel:deepCow,Fleckenschwein:pig,Moosschwein:pig,
  Goldhuhn:hen,Wildpferd:horse,Ascheross:horse,Mooshirsch:deer,Sternenreh:deer,Salzantilope:deer,Fuchs:fox,Glutfuchs:fox,Seeotter:otter}

// ---------- Umgebung: Anteil je Biom an Blättern, Grillen, Vögeln und Eigenheiten
type Air={leaves:number,insects:number,birds:number,hall:number}
const airs:readonly Air[]=[
  {leaves:.05,insects:.2,birds:1,hall:.25},{leaves:0,insects:0,birds:.05,hall:.24},{leaves:.005,insects:0,birds:.2,hall:.27},
  {leaves:.012,insects:0,birds:.12,hall:.2},{leaves:.02,insects:.8,birds:.15,hall:.24},{leaves:.04,insects:.7,birds:.8,hall:.18},
  {leaves:.02,insects:.6,birds:.15,hall:.24},{leaves:.01,insects:.1,birds:.35,hall:.36},{leaves:.015,insects:.1,birds:.2,hall:.24},
  {leaves:.04,insects:.7,birds:.2,hall:.3}
]
const homely:Air={leaves:.035,insects:.25,birds:1,hall:.21}

export function soundscape(camera:PerspectiveCamera,hero:Hero,battle:Combat) {
  const leaves=bed('ambience','highpass',2400,.4,false),insects=bed('ambience','bandpass',4300,14,false),brook=bed('ambience','bandpass',820,.5)
  const deep=bed('ambience','lowpass',120,.8),rush=bed('effects','bandpass',420,.5),flutter=bed('effects','highpass',1800,.4,false)
  const p=hero.position,me=()=>({x:p.x,y:p.y,z:p.z})

  // ---------- Tiere
  let spoken=0
  ears.call=(c:Creature,what:Call)=>{
    const lines=voices[c.kind.name]?.[what] ?? (what==='idle'?undefined:small[what]),b=c.beast,now=engine.audio.currentTime
    if(!lines || !live() || (what==='idle' && now-spoken<2.2)) return
    if(what==='idle') spoken=now
    const out=place('voices',{x:b.x,y:b.y+.5,z:b.z},what==='pain'?18:what==='pet'?7:13,.24)
    // Kleine Tiere derselben Art klingen heller, jedes hat seine eigene Lage.
    const k=(1.08-.16*b.seed)*(what==='pet'?1:rnd(.96,1.05))*(b.scale<c.kind.size[0]*.9?1.3:1)
    for(const v of lines) sing(out,v,k)
  }
  ears.step=c=>{
    const b=c.beast,w=clamp(c.kind.radius*b.scale*1.6,.1,1.9),spot={x:b.x,y:b.y,z:b.z}
    if(w<.3 && c.distance>7) return
    tread(place('effects',spot,5+w*4,.1),groundAt(spot),(.1+.24*w)*(b.speed>3?1.5:1),w)
  }

  // ---------- Kampf: eigene Schicht über den Tönen aus combat.ts
  /** Grundton der Klinge, Metall 0..1, Gewicht 0..1. */
  const arms=[[0,0,.35],[2350,.9,.4],[900,.35,.7],[3100,.9,.25],[1750,1,.65],[2700,.5,.3],[1500,.6,.6],[1250,.9,.55],[620,.1,.2],[1350,1,.95]] as const
  let struck=0
  function ring(out:GainNode|null,hz:number,level:number,length:number) {
    // Metall schwingt in krummen Verhältnissen.
    for(const [k,l,d] of [[1,1,1],[2.76,.5,.6],[5.4,.26,.36],[8.93,.12,.2]]) tone(out,[hz*k*1.004,hz*k],length*d,level*l,{type:k===1?'triangle':'sine',attack:.002})
  }
  battle.watch((f:Flash)=>{
    if(!live()) return
    const [hz,metal,heavy]=arms[f.weapon] ?? arms[0],power=clamp(f.power,.4,2),at={x:f.x,y:f.y,z:f.z},now=engine.audio.currentTime
    const near=(echo=.2,size=14)=>place('effects',at,size,echo)
    switch(f.kind) {
      case 'swing': {
        const out=near(.1),v=rnd(.9,1.12),length=.17+.16*heavy
        burst(out,[(360+260*(1-heavy))*v,(1500+900*(1-heavy))*v,520*v],1.1,length,.17*power,{attack:length*.45})
        if(metal>.5) burst(out,[2600*v,5200*v,3000],2.2,length*.8,.035*metal*power,{attack:length*.4})
        break
      }
      case 'hit': {
        // Ein Rundumschlag trifft viele zugleich, das bleibt ein Schlag.
        if(now-struck<.035) return
        struck=now
        const out=near(.22),v=rnd(.9,1.1)
        tone(out,[170*v,46],.17+.12*heavy,.42*power*(.6+.6*heavy))
        burst(out,[1100*v,300],.8,.13,.36*power,{type:'lowpass'})
        burst(out,2300*v,1,.035,.2*power,{type:'highpass'})
        if(metal>.3) {burst(out,[5200*v,2100],1.2,.12,.13*metal*power);ring(out,hz*v,.014*metal*power,.3)}
        break
      }
      case 'kill': {const out=near(.4);tone(out,[130,32],.5,.55);burst(out,[1700,260],.7,.42,.3);engine.duck(.3,.35);break}
      case 'break': {const out=near(.45);tone(out,[210,38],.6,.6);for(let i=0;i<7;i++) burst(out,rnd(1500,5200),3,.07,.16,{delay:i*.026+rnd(0,.02)});engine.duck(.45,.5);break}
      case 'parry': case 'perfect': {
        const out=near(.5),bright=f.kind==='perfect'?1.25:1
        ring(out,1480*bright*rnd(.98,1.03),.075,1.1)
        burst(out,[7200,3400],1.2,.09,.3);tone(out,[240,90],.12,.26)
        engine.duck(.35,.4)
        break
      }
      case 'block': {const out=near(.25);burst(out,[900,380],1,.13,.36);tone(out,[230,110],.13,.36,{type:'triangle'});ring(out,840,.018,.25);break}
      case 'dodge': case 'step': burst(near(.08),[500,2100,700],.9,.26,.16,{attack:.08});break
      case 'hurt': {const out=place('effects',null,1,.2);tone(out,[125,40],.28,.6*power);burst(out,[700,180],.8,.22,.45*power,{type:'lowpass'});engine.duck(.25,.3);break}
      case 'burst': {const out=near(.55,26);tone(out,[92,27],.85,.65*power);burst(out,[1500,140],.6,.75,.5*power,{type:'lowpass'});burst(out,[3600,900],.7,.3,.1*power);engine.duck(.35,.5);break}
      case 'shot': {const out=near(.2);burst(out,[1200,3800,1400],1.3,.2,.18,{attack:.02});tone(out,[420,190],.12,.14,{type:'triangle'});break}
      case 'skill': case 'charged': {const out=near(.5);burst(out,[320,2600],1.2,.5,.13,{attack:.34});tone(out,[180,360],.45,.1,{attack:.3});break}
      case 'land': {const out=near(.25);tone(out,[96,36],.34,.5*power);burst(out,[800,220],.7,.28,.34*power,{type:'lowpass'});break}
      case 'swap': ring(place('effects',null,1,.2),1300,.016,.4);break
      case 'empty': case 'fizzle': burst(near(.1),[700,300],1,.16,.1);break
    }
  })

  // ---------- Tritte und Flug
  let steps=hero.steps,beat=0
  on('player:land',({speed})=>{
    if(hero.flying) return
    const out=place('effects',null,1,.14),l=clamp(speed/9,.35,1.5)
    tread(out,groundAt(me()),1.15*l,1.7)
    tone(out,[100,42],.2,.26*l)
  })
  function move(dt:number) {
    const v=hero.velocity,flat=Math.hypot(v.x,v.z)
    // Die Figur zählt ihre Fußaufsätze selbst, also sitzt der Klang auf dem Bild.
    if(hero.steps!==steps) {
      steps=hero.steps
      const spot=me()
      spot.x+=sideways(steps%2===1)*.35
      tread(place('effects',spot,9,.1),groundAt(me()),.36+.42*smooth(flat,1.5,8.5),1)
      // Stoff und Gurt gehen bei schnellem Lauf mit.
      if(flat>4) burst(place('effects',null,1,.05),[1800,3000],.7,.12,.022,{attack:.04})
    }
    const speed=Math.hypot(v.x,v.y,v.z),air=hero.flying?1:hero.grounded?0:.5,k=air*smooth(speed,4,48)
    rush(k*.62,260+speed*17,.18)
    flutter(k*k*.05,1500+speed*30,.18)
    if(!hero.flying) return
    // Momos Flügel: im Steigen und langsam kräftig, im Gleiten selten.
    beat-=dt*(1.05+.9*smooth(v.y,-1,7)-.5*smooth(speed,14,34)*Number(v.y<3))
    if(beat<0) {
      beat=1
      const out=place('effects',null,1,.12),l=clamp(1-speed/70,.35,1)*rnd(.85,1)
      burst(out,[170,430,150],.7,.42,.5*l,{type:'lowpass',attack:.13})
      burst(out,[600,1500,500],.8,.34,.07*l,{attack:.12})
    }
  }
  /** Kleiner Versatz der Tritte nach links und rechts, vom Blick aus. */
  const sideways=(l:boolean)=>(l?-1:1)*Math.cos(hero.input.view.yaw)

  // ---------- Umgebung
  const now:Air={leaves:0,insects:0,birds:0,hall:.22}
  let sense=0,wet=0,lava=0,bird=3,rare=8,zone=-1
  const wetSpot={x:0,y:0,z:0}
  function scout() {
    zone=Math.max(Math.abs(p.x),Math.abs(p.z))<192?-1:biome(p.x,p.z)
    let best=99
    for(let r=0;r<3;r++) for(let i=0;i<6;i++) {
      const d=[3,10,22][r],a=i*Math.PI/3+r*.5,x=p.x+Math.sin(a)*d,z=p.z+Math.cos(a)*d
      if(d<best && Math.max(waterAt(x,z),-.32)>ground(x,z)+.05) {best=d;wetSpot.x=x;wetSpot.y=floor(x,z);wetSpot.z=z}
    }
    const high=Math.max(0,p.y-floor(p.x,p.z)-6)
    wet=best<90?1/(1+((best-3+high)/9)**2):0
    lava=0
    if(zone===1) {natural(p.x,p.z);lava=clamp(crater.lava+crater.flow,0,1)/(1+high/20)}
  }
  function chirp(spot:Spot) {
    const out=place('ambience',spot,24,.5),base=rnd(2100,4300),kind=Math.floor(rnd(0,4))
    const l=.05
    if(kind===0) for(let i=0;i<4;i++) tone(out,[base,base*1.3,base*.95],.09,l,{delay:i*.14,attack:.02})
    if(kind===1) for(let i=0;i<9;i++) tone(out,[base*1.15,base*.9],.045,l*.8,{delay:i*.058,attack:.01})
    if(kind===2) {tone(out,[base*.7,base*.72],.3,l,{attack:.05});tone(out,[base*.9,base*.84],.38,l,{delay:.36,attack:.05})}
    if(kind===3) for(let i=0;i<3;i++) tone(out,[base*(1+i*.12),base*(1.1+i*.12)],.12,l,{delay:i*.17,attack:.03})
  }
  const around=(from:number,to:number,up=5):Spot=>{const a=rnd(0,6.283),d=rnd(from,to);return {x:p.x+Math.sin(a)*d,y:p.y+rnd(1,up),z:p.z+Math.cos(a)*d}}
  /** Was nur dieses Biom von sich gibt. */
  function special() {
    if(zone===1) {const out=place('ambience',around(10,40),20,.5);for(let i=0;i<6;i++) burst(out,rnd(900,3600),3,.04,.12,{delay:rnd(0,.7)});tone(out,[58,34],1.2,.18,{attack:.2})}
    if(zone===2 || zone===3) {const out=place('ambience',around(9,28,9),20,.9),hz=rnd(1500,2900);for(const k of [1,2.32,4.25]) tone(out,hz*k,1.5/k,.022/k)}
    if(zone===4) {const out=place('ambience',around(12,30,12),24,1),hz=587*2**([0,2,4,7,9][Math.floor(rnd(0,5))]/12);tone(out,hz*2,2.6,.016,{attack:.5})}
    if(zone===6) {const out=place('ambience',around(7,24,1),17,.4),hz=rnd(105,190);for(let i=0;i<3;i++) sing(out,{pitch:[hz,hz*1.25,hz],length:.2,level:.2,mouth:[[420,3,1],[1250,4,.4]],shake:[31,.9],delay:i*.34})}
    if(zone===7) {const out=place('ambience',wet>.05?wetSpot:around(20,40,2),30,.5);burst(out,[260,780,220],.5,3.6,.2,{attack:1.4,soft:true})}
    if(zone===8) {const out=place('ambience',around(40,60,30),60,.9);tone(out,[64,30],2.4,.3,{attack:.12});burst(out,[420,90],.5,3.2,.42,{type:'lowpass',attack:.16,soft:true})}
    if(zone===9) {const out=place('ambience',around(16,36,8),24,1),hz=rnd(330,420);tone(out,[hz,hz*1.06,hz*.94],.5,.06,{attack:.1});tone(out,[hz*.9,hz*.94,hz*.8],.9,.06,{delay:.62,attack:.12})}
    if(zone===0) {const out=place('ambience',around(18,40,9),26,.9),v=rnd(.9,1.1);for(let i=0;i<8;i++) burst(out,1300*v,6,.035,.18,{delay:i*.055})}
  }
  function airy(dt:number) {
    const goal=zone<0?homely:airs[zone],k=1-Math.exp(-dt*.7)
    for(const name of ['leaves','insects','birds','hall'] as const) now[name]=mix(now[name],goal[name],k)
    const wind=tale.wind,high=Math.max(0,p.y-floor(p.x,p.z)),low=1/(1+(high/16)**2),hush=stage.mode==='boss'?.35:1
    const t=engine.audio.currentTime,sway=.55+.45*Math.sin(t*.37)*Math.sin(t*.171+2)
    leaves(now.leaves*wind*sway*low,2100+900*sway,.7)
    insects(now.insects*.028*low*hush*(.6+.4*Math.sin(t*.9)*Math.sin(t*.31)),4300,.5)
    brook(wet*.3,700+260*Math.sin(t*.8)*Math.sin(t*.33),.6)
    deep(lava*.42+(zone===8?.05:0),90+30*sway,.8)
    if((bird-=dt*now.birds*(.4+.6*wind))<0) {bird=rnd(1.6,6);if(hush===1 && high<40) chirp(around(9,34,12))}
    if((rare-=dt)<0) {rare=rnd(7,19);if(hush===1 && high<60) special()}
  }

  // ---------- Oberfläche
  const tick=(hz:number,l=1)=>{const out=place('ui',null,1,.04);tone(out,[hz,hz*.92],.055,.075*l,{type:'triangle',attack:.002});burst(out,hz*3,2,.018,.05*l)}
  document.addEventListener('click',e=>{
    const node=e.target instanceof Element?e.target.closest('dialog button,#title button,#choices button,#menu,#skip'):null
    if(node) tick(node.getAttribute('role')==='tab'?880:720)
  })
  document.addEventListener('change',e=>{if(e.target instanceof Element && e.target.closest('dialog')) tick(980,.8)})
  const menu=document.getElementById('pause')
  if(menu) new MutationObserver(()=>{
    const up=menu.hasAttribute('open'),out=place('ui',null,1,.2)
    // Papier, das aufgeht oder zuklappt.
    burst(out,up?[900,3200]:[2800,800],.8,.2,.09,{attack:.05})
    tone(out,up?[392,588]:[588,392],.16,.05,{type:'triangle',attack:.02})
  }).observe(menu,{attributes:true,attributeFilter:['open']})

  return (dt:number)=>{
    const e=camera.matrixWorld.elements
    engine.hear(p.x,p.y+1.2,p.z,e[0],e[2])
    if(!live()) {steps=hero.steps;return}
    if((sense-=dt)<0) {sense=.6;scout();engine.space(now.hall)}
    move(dt)
    airy(dt)
  }
}
