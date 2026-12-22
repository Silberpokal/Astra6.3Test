import * as T from 'three/webgpu'
import { foley } from '../acoustics'
import type { Combat } from '../combat'
import { stage } from '../contracts'
import { turnTo } from '../fauna/kinds'
import { mix, smooth, tau } from '../geometry'
import type { Hero } from '../player'
import type { Around, Clawd } from './mind'
import { bump, groove } from './voice'
import './touch.css'

// Was Nami mit Clawds tun kann. E streicheln oder trösten, H grüßen, N mitnehmen, G hochheben und hochwerfen,
// U Fangen spielen, L tanzen. Schlagen geht mit jeder Waffe. Szenen laufen ohne Schnitt, die Kamera bleibt beim Spieler.

const petting=4.8,comforting=6.4,dancing=17,beatTime=.5,hunt=30,crowd=6
type Scene={kind:'pet'|'comfort'|'lift'|'dance',c:Clawd,time:number,arrived:boolean,yaw:number,
  /** Hochwerfen: Zeit im Flug, −1 = in den Händen. */air:number,tosses:number,ring:Clawd[],step:number}
/** Weitere Gesprächspartner für E, zum Beispiel im Laden. */
export type Talk={x:number,z:number,reach:number,text:string,use():void}

export function encounters(hero:Hero,camera:T.Camera,battle:Combat,notify:(text:string)=>void,talks:Talk[]) {
  // ---------- Leiste mit den Tasten, auch zum Antippen
  const bar=document.createElement('div')
  bar.id='clawd';bar.hidden=true
  document.body.append(bar)
  const chips=new Map<string,{node:HTMLButtonElement,text:HTMLElement}>()
  for(const [code,label] of [['KeyH','H'],['KeyG','G'],['KeyN','N'],['KeyU','U'],['KeyL','L'],['KeyE','E']]) {
    const node=document.createElement('button'),key=document.createElement('kbd'),text=document.createElement('span')
    node.dataset.action=code;key.textContent=label;node.append(key,text);bar.append(node)
    chips.set(code,{node,text})
  }
  const status=document.createElement('p')
  bar.prepend(status)
  let shown=''
  function show(items:Record<string,string>,line='') {
    const mark=JSON.stringify([items,line])
    if(mark===shown) return
    shown=mark
    for(const [code,{node,text}] of chips) {node.hidden=!items[code];text.textContent=items[code] ?? ''}
    status.textContent=line;status.hidden=!line
    bar.hidden=!line && !Object.keys(items).length
  }

  let scene:Scene|null=null,near:Clawd|null=null,talk:Talk|null=null,look=0,wave=0,free=false
  let game:{c:Clawd,time:number,x:number,z:number,turn:number}|null=null
  let live:readonly Clawd[]=[]
  const replies:{c:Clawd,wait:number}[]=[],thanked=new Map<string,number>()
  const left=new T.Vector3(),right=new T.Vector3(),hold=new T.Vector3()
  const offer={text:'',use:()=>{if(talk) talk.use();else if(near) begin(near.trust<-.18?'comfort':'pet',near)}}
  const gap=(c:Clawd)=>Math.hypot(c.body.x-hero.position.x,c.body.z-hero.position.z)
  const toward=(c:Clawd)=>Math.atan2(c.body.x-hero.position.x,hero.position.z-c.body.z)
  const followers=()=>live.filter(c=>c.plan==='folgen')

  function begin(kind:Scene['kind'],c:Clawd) {
    const b=c.body,p=hero.position,yaw=toward(c)
    c.wakeUp()
    scene={kind,c,time:0,arrived:false,yaw,air:-1,tosses:0,ring:[],step:-1}
    c.set('led',Infinity);b.speed=0;b.feel('ruhig',.1)
    b.aim=Math.atan2(p.x-b.x,p.z-b.z)
    stage.mode='dialogue';hero.armed=false
    if(kind==='dance') {
      hero.direct(null,hero.facing)
      scene.ring=live.filter(o=>gap(o)<15 && (o===c || o.here) && o.trust>-.2 && o.body.scale>.5)
      scene.ring.sort((m,o)=>Math.atan2(m.body.x-p.x,m.body.z-p.z)-Math.atan2(o.body.x-p.x,o.body.z-p.z))
      for(const o of scene.ring) {o.wakeUp();o.set('led',Infinity);o.body.feel('freude',4)}
    } else {
      // Genau eine Armlänge vor ihm stehen bleiben.
      const d=Math.max(.01,gap(c)),away=kind==='lift'?.78:.24*b.scale+.42
      hero.direct({x:b.x+(p.x-b.x)/d*away,z:b.z+(p.z-b.z)/d*away,speed:1.7},yaw)
    }
    near=null
  }
  function end() {
    if(!scene) return
    const {c,ring}=scene
    scene=null
    for(const o of new Set([c,...ring])) {
      if(o.body.state==='held') {o.body.toss(0,.6,0)}
      o.body.beat=null;o.body.flip=0
      if(o.plan==='led') o.rest(1.5)
    }
    hero.armed=true
    if(hero.directed) hero.direct(null)
    stage.pose=null
    if(stage.mode==='dialogue') stage.mode='free'
  }
  const at=(s:Scene,dt:number,time:number)=>s.time>=time && s.time-dt<time

  function pet(s:Scene,dt:number) {
    const b=s.c.body,sorry=s.kind==='comfort',all=sorry?comforting:petting,start=sorry?2.5:.45
    const k=s.time/all
    stage.pose={name:'streicheln',beat:(s.time/1.6)%1,weight:smooth(k,0,.09)*(1-smooth(k,.9,1)),high:b.y-hero.position.y+b.tall*.95}
    b.look={x:hero.position.x,y:hero.position.y+1,z:hero.position.z}
    if(sorry) {
      // Erst traut er sich nicht, dann ein Blick, dann schmilzt er.
      if(at(s,dt,dt)) {b.feel(s.c.nerve>.5?'schmollen':'angst',2.4);b.say(s.c.nerve>.5?'hmpf':'angst',.8);b.aim+=s.c.nerve>.5?1.3:0}
      if(at(s,dt,1.5)) {b.feel('neugier',1.2);b.say('frage',.8);b.aim=Math.atan2(hero.position.x-b.x,hero.position.z-b.z)}
    }
    if(at(s,dt,start)) {b.do('schmiegen');b.feel(sorry || s.c.trust>.45?'liebe':'freude',all-start);b.say('liebe',.9)}
    if(s.time>start) {
      if(Math.floor(s.time/1.6)!==Math.floor((s.time-dt)/1.6)) {foley('stroke',b.x,b.y+.5,b.z,.7);b.poke(-1.6);b.show('herz',.8)}
      if(at(s,dt,start+1.9)) b.say('liebe',.7)
    }
    if(s.time<all) return
    s.c.learn(sorry?Math.max(.45,.12-s.c.trust):.26)
    end()
    b.do(null);b.feel(s.c.trust>.6?'liebe':'freude',3);b.say('freude');b.leap(.3,0,0)
    s.c.rest(3)
  }

  /** Mitte zwischen Namis Handflächen. */
  function palms() {
    hero.hands.left.getWorldPosition(left);hero.hands.right.getWorldPosition(right)
    return hold.addVectors(left,right).multiplyScalar(.5)
  }
  function lift(s:Scene,dt:number) {
    const {c}=s,b=c.body,rise=.8
    // Nami geht in die Knie und reckt die Arme, Clawd springt ihr hinein.
    const dip=s.air<0 && s.tosses?.13*Math.exp(-(s.time-s.step)*7):0
    stage.pose={name:'cheer',beat:s.time<rise?.6*smooth(s.time/rise,0,1):.6+dip,weight:smooth(s.time,0,.18)}
    if(at(s,dt,.12)) {b.poke(-6);b.say('staunen',.7)}
    if(s.time<.3) return
    const p=palms()
    if(b.state!=='held') {b.state='held';b.grounded=false;b.poke(6);left.set(b.x,b.y,b.z);s.ring.length=0;from.copy(left)}
    const k=smooth(s.time,.3,rise+.1),high=p.y+.17
    b.yaw+=turnTo(b.yaw,Math.atan2(camera.position.x-b.x,camera.position.z-b.z))*(1-Math.exp(-dt*6))
    b.look={x:camera.position.x,y:camera.position.y,z:camera.position.z}
    b.x=mix(from.x,p.x,k);b.z=mix(from.z,p.z,k);b.y=mix(from.y,high,k)+Math.sin(k*Math.PI)*.3
    if(at(s,dt,rise+.1)) {b.poke(-5);bump('plop',b);b.feel(c.trust>-.1?'freude':'wut',4);b.say(c.trust>-.1?'juhu':'wut')}
    if(c.trust<=-.1 && s.time>rise+1.1) {c.learn(-.06);drop(s);notify('Er will noch nicht getragen werden. Tröste ihn zuerst.');return}
    if(s.air>=0) {
      // Freier Fall wie überall: gleiche Schwerkraft, ein ganzer Überschlag.
      const v=7.2,g=13,all=2*v/g
      s.air+=dt
      const u=Math.min(1,s.air/all)
      b.y=high+v*s.air-g*s.air*s.air/2;b.flip=-tau*smooth(u,.08,.92)
      if(u>=1) {
        s.air=-1;s.step=s.time;s.tosses++;b.y=high;b.flip=0
        b.poke(-8);bump('boing',b,.8);c.learn(.02)
        if(s.tosses%5===4) {b.feel('schwindel',2.4);b.show('stern',.6,.26*b.scale,2.2)} else {b.feel(s.tosses>1?'liebe':'freude',3);b.say(s.tosses%2?'kicher':'juhu')}
      }
    }
  }
  const from=new T.Vector3()
  function drop(s:Scene) {
    const b=s.c.body,yaw=hero.facing,glad=s.c.trust>-.1
    if(glad) s.c.learn(.08)
    end()
    b.toss(Math.sin(yaw)*2.1,1.4,-Math.cos(yaw)*2.1)
    b.aim=yaw===0?0:Math.atan2(-Math.sin(yaw),Math.cos(yaw))
    if(glad) {b.feel('freude',3);s.c.rest(3)} else {b.feel('wut',4);s.c.set('meiden',6)}
  }

  function dance(s:Scene,dt:number) {
    const p=hero.position,n=s.ring.length,turn=Math.PI-s.yaw,time=s.time-1.5,step=Math.floor(time/beatTime*2),beat=Math.max(0,time/beatTime)
    for(const [i,o] of s.ring.entries()) {
      const b=o.body,a=i/n*tau+turn+.6,r=1.45+.07*n
      const x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r,d=Math.hypot(x-b.x,z-b.z)
      if(d>.3 && time<2.5) {b.aim=Math.atan2(x-b.x,z-b.z);b.speed=Math.min(3.6,.6+d*2.2)}
      else {
        b.speed=0;b.aim=Math.atan2(p.x-b.x,p.z-b.z)
        if(time>0 && b.act!=='tanzen') {b.do('tanzen');b.feel('freude',30)}
      }
      b.beat=beat;b.look={x:p.x,y:p.y+1.2,z:p.z}
    }
    if(time<0) return
    const w=smooth(time,0,.4)*(1-smooth(s.time,dancing-.6,dancing))
    stage.pose={name:'cheer',beat:(beat/2)%1,weight:w}
    if(step!==s.step) {
      s.step=step
      if(s.time<dancing-1) groove(step,p)
      if(step%16===0 && step) hero.face(hero.facing+Math.PI/2)
      if(step%4===0) s.ring[Math.floor(Math.random()*n)]?.body.show('note',.9)
      if(step%16===8) s.ring[Math.floor(Math.random()*n)]?.body.say('juhu',.6)
    }
    if(s.time>=dancing) finish(s)
  }
  function finish(s:Scene) {
    const ring=s.ring
    end()
    for(const o of ring) {o.learn(.12);o.set('ruhen',2.6);o.body.do('jubeln',2.2);o.body.feel('freude',3)}
    ring[0]?.body.say('juhu')
  }

  function greet() {
    wave=1.25
    const heard=live.filter(c=>gap(c)<13 && !c.leaving && c.plan!=='led' && !c.body.busy).sort((a,b)=>gap(a)-gap(b))
    if(heard[0] && Math.hypot(hero.velocity.x,hero.velocity.z)<1) hero.face(toward(heard[0]))
    for(const c of heard) replies.push({c,wait:.3+gap(c)*.05+Math.random()*.4})
  }
  function answer(c:Clawd,t:number) {
    const b=c.body
    if(c.leaving || b.busy || c.plan==='led' || c.plan==='fangen') return
    if(c.asleep) c.wakeUp()
    c.face(hero.position)
    if(c.trust<-.45) {b.feel(c.nerve>.5?'wut':'angst',3);b.say(c.nerve>.5?'hmpf':'angst');return}
    if(c.trust<-.18) {b.feel('schmollen',3);b.say('hmpf');return}
    const keep=c.plan==='folgen'
    if(!keep) c.set('ruhen',2.4)
    b.do('winken',1.5);b.feel(c.trust>.6?'liebe':'freude',2.4);b.say('hallo');b.leap(.2,0,0)
    if(!(t-(thanked.get(c.id)??-99)<30)) {thanked.set(c.id,t);c.learn(.06)}
  }
  function lead(c:Clawd) {
    const b=c.body
    if(c.plan==='folgen') {
      c.hx=b.x;c.hz=b.z;c.rest(4);b.do('nicken');b.say('hallo',.8)
      followers().forEach((o,i)=>{o.rank=i})
      return
    }
    if(c.trust<-.1) {b.feel('schmollen',3);b.say('hmpf');notify('Er traut dir noch nicht. Tröste ihn mit E.');return}
    const line=followers()
    if(line.length>=crowd) {notify('Mehr passen nicht in die Reihe.');return}
    c.wakeUp();c.set('folgen',Infinity);c.rank=line.length
    b.feel('freude',2.5);b.say('juhu');b.leap(.28,0,0)
  }
  function play(c:Clawd) {
    const b=c.body
    if(c.trust<-.1) {b.feel('schmollen',3);b.say('hmpf');return}
    c.wakeUp();c.set('fangen',Infinity);b.feel('freude',3);b.say('kicher');b.leap(.3,0,0)
    game={c,time:0,x:b.x,z:b.z,turn:0}
  }
  function chase(dt:number,w:Around) {
    const g=game!,{c}=g,b=c.body,d=gap(c)
    if(c.plan!=='fangen' || c.leaving || hero.flying || battle.state.life<=0 || d>42 || stage.mode!=='free') {if(c.plan==='fangen') c.rest();game=null;return}
    g.time+=dt
    if(g.time>1 && d<.95 && Math.abs(b.y-hero.position.y)<1.2) {
      game=null
      notify(`Gefangen! Nach ${g.time.toFixed(1).replace('.',',')} Sekunden`)
      c.learn(.14);c.set('ruhen',4);c.face(hero.position);b.do('jubeln',1.6);b.feel('liebe',4);b.say('juhu');b.show('herz')
      return
    }
    if(g.time>hunt) {
      game=null
      notify('Entwischt! Diesmal hat Clawd gewonnen.')
      c.learn(.08);c.set('ruhen',5);c.face(hero.position);b.do('tanzen',3.5);b.feel('stolz',4.5);b.say('stolz')
      return
    }
    if(b.act==='stolpern') {c.goto(b.x,b.z,0);return}
    if((g.turn-=dt)<0) {
      // Haken schlagen, aber im Umkreis bleiben. Hat er Vorsprung, neckt er.
      if(d>7.5) {g.turn=.9;c.goto(b.x,b.z,0);c.face(hero.position);b.do('winken',.9);if(Math.random()<.5) b.say('kicher');return}
      g.turn=.5+Math.random()*.7
      if(g.time>6 && Math.random()<.07) {b.do('stolpern');return}
      let best=0,score=-1e9
      const away=Math.atan2(b.x-hero.position.x,b.z-hero.position.z)
      for(let i=-4;i<=4;i++) {
        const a=away+i*.38,x=b.x+Math.sin(a)*4,z=b.z+Math.cos(a)*4
        if(!w.open(x,z)) continue
        const v=Math.random()*1.6-Math.abs(i)*.18-Math.max(0,Math.hypot(x-g.x,z-g.z)-11)*.9
        if(v>score) {score=v;best=a}
      }
      if(b.act) b.do(null)
      c.goto(b.x+Math.sin(best)*4.5,b.z+Math.cos(best)*4.5,4.6+.8*b.seed)
      if(d<3 && Math.random()<.35) b.leap(.3)
    }
  }

  return {
    /** Verbraucht eine Taste. Läuft vor allen anderen Belegungen. */
    key(code:string):boolean {
      if(scene) {
        const s=scene
        if(!s.arrived && s.kind!=='dance') return true
        if(s.kind==='lift' && s.time>1.1) {
          if(code==='KeyG' && s.air<0) {s.air=0;s.c.body.poke(8);s.c.body.say('juhu',.8);bump('sprung',s.c.body)}
          if(code==='KeyE' && s.air<0) drop(s)
        }
        if(s.kind==='dance' && (code==='KeyE' || code==='KeyL') && s.time>1.6) finish(s)
        return true
      }
      if(!free) return false
      const c=near
      if(code==='KeyH' && live.some(o=>gap(o)<13)) {greet();return true}
      if(!c) return false
      if(code==='KeyG') begin('lift',c)
      else if(code==='KeyN') lead(c)
      else if(code==='KeyU' && !game) play(c)
      else if(code==='KeyL') begin('dance',c)
      else return false
      return true
    },
    get offer() {return free && !scene && !game && offer.text?offer:null},
    get busy() {return !!scene},
    update(dt:number,t:number,w:Around) {
      live=w.live
      for(let i=replies.length-1;i>=0;i--) if((replies[i].wait-=dt)<0) {const [r]=replies.splice(i,1);answer(r.c,t)}
      if(scene) {
        const s=scene
        if(stage.mode!=='dialogue' || battle.state.life<=0) {end();show({});return}
        if(!s.arrived) {
          s.time+=dt
          if(s.kind!=='dance' && hero.directed && s.time<1.7) return
          if(hero.directed) hero.direct(null,s.yaw)
          if(s.kind!=='dance') {s.yaw=toward(s.c);hero.face(s.yaw)}
          s.arrived=true;s.time=0
        }
        s.time+=dt
        if(s.kind==='lift') lift(s,dt);else if(s.kind==='dance') dance(s,dt);else pet(s,dt)
        if(!scene) return
        show(s.kind==='lift' && s.time>1.1?{KeyG:'Hochwerfen',KeyE:'Absetzen'}:s.kind==='dance' && s.time>1.6?{KeyE:'Schluss'}:{})
        return
      }
      free=stage.mode==='free' && !hero.flying && hero.grounded && !hero.climbing && battle.state.tense<=0
        && battle.state.life>0 && Math.hypot(hero.velocity.x,hero.velocity.z)<7.5
      if(game) chase(dt,w)
      if((look-=dt)<0) {
        look=.12;near=null;talk=null
        const p=hero.position,fx=Math.sin(hero.facing),fz=-Math.cos(hero.facing)
        let least=9
        for(const c of live) {
          const d=gap(c)
          if(d>2.1 || c.body.busy || c.leaving || c.body.presence<.9 || c.plan==='fangen' || Math.abs(c.body.y-p.y)>1.3) continue
          const score=d-.8*((c.body.x-p.x)*fx+(c.body.z-p.z)*fz)/Math.max(.1,d)
          if(score<least) {least=score;near=c}
        }
        for(const o of talks) if(Math.hypot(o.x-p.x,o.z-p.z)<o.reach) talk=o
        offer.text=talk?talk.text:near?near.trust<-.18?'Clawd trösten':'Clawd streicheln':''
      }
      if(wave>0) {
        wave-=dt
        const still=Math.hypot(hero.velocity.x,hero.velocity.z)<.6
        if(wave<=0 || !free || !still) {if(stage.pose?.name==='cheer') stage.pose=null;if(!still) wave=0}
        else stage.pose={name:'cheer',beat:.64+.07*Math.sin(wave*17),weight:smooth(1.25-wave,0,.2)*smooth(wave,0,.25)*.9}
      }
      if(!free) {show({});return}
      if(game) {show({},game.time<1?'Fang Clawd!':`Fang Clawd! Noch ${Math.max(0,Math.ceil(hunt-game.time))} s`);return}
      const c=near
      if(!c || talk) {show({});return}
      show({KeyH:'Grüßen',...(c.trust>-.1?{KeyG:'Hochheben',KeyN:c.plan==='folgen'?'Bleib hier':'Komm mit',KeyU:'Fangen',KeyL:'Tanzen'}:{})})
    }
  }
}
