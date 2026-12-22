import * as T from 'three/webgpu'
import { foley } from '../acoustics'
import type { Combat } from '../combat'
import { stage } from '../contracts'
import { clamp, matte, mix, noise, Shapes, smooth, tau } from '../geometry'
import type { Hero } from '../player'
import { floor } from '../terrain'
import { damp } from './kinds'
import { ears, type Creature } from './herds'
import './touch.css'

// Begegnungen mit Tieren: E streichelt, B gehalten schlachtet. Beides läuft als kurze Szene ohne Schnitt;
// die Kamera bleibt beim Spieler. Tierhaltung: `Beast.joy` und `grip…wound`, gelesen in quad.ts und farm.ts.

/** Was mit welcher Art geht. `slay`: so viel Leben bringt das Fleisch. */
const manners:Record<string,{pet?:boolean,slay?:number}>={
  Rotkater:{pet:true},Mondkatze:{pet:true},Glückskatze:{pet:true},
  Wolkenschaf:{pet:true,slay:45},Zottelrind:{pet:true,slay:65},Dorfziege:{pet:true,slay:40},
  Fleckenschwein:{pet:true,slay:55},Goldhuhn:{pet:true,slay:20},Moosschwein:{slay:55},
  Mooshirsch:{pet:true,slay:60},Salzantilope:{pet:true,slay:45},Steinbock:{pet:true,slay:45},Korallenziege:{pet:true,slay:40},
  Sturmyak:{pet:true,slay:65},Moorbüffel:{pet:true,slay:65},Hase:{pet:true,slay:22},Schneehase:{pet:true,slay:22},
  Sternenreh:{pet:true},Wildpferd:{pet:true},Ascheross:{pet:true},Fuchs:{pet:true},Glutfuchs:{pet:true},Schneeleopard:{pet:true},
  Schattenkatze:{pet:true},Seeotter:{pet:true},Laternenigel:{pet:true},Wolpertinger:{pet:true},Dachs:{pet:true}
}
const petting=4.6,slaying=6.4,holding=.8

type Drop={x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,age:number,turn:number,flat:boolean}
/** Tropfen und Lachen. Ein Stoff, ein Netz für alle Tropfen, wenige Lachen im Umlauf. */
function gore(scene:T.Scene) {
  const wet=new T.MeshPhongNodeMaterial({color:0x5c0508,specular:0x8a5a5a,shininess:110,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
  const capacity=240,drops:Drop[]=[],swarm=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),wet,capacity)
  swarm.frustumCulled=false
  swarm.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const obj=new T.Object3D(),up=new T.Vector3(0,1,0),normal=new T.Vector3()
  obj.scale.setScalar(0);obj.updateMatrix()
  swarm.setMatrixAt(0,obj.matrix)
  swarm.count=1
  scene.add(swarm)
  const rings=5,spokes=30
  const pools=Array.from({length:5},()=>{
    const g=new T.BufferGeometry(),position=new T.BufferAttribute(new Float32Array((rings*spokes+1)*3),3).setUsage(T.DynamicDrawUsage)
    const normals=new Float32Array(position.count*3),index:number[]=[]
    for(let i=0;i<position.count;i++) normals[i*3+1]=1
    for(let r=0;r<rings;r++) for(let s=0;s<spokes;s++) {
      const n=(s+1)%spokes,at=(q:number,k:number)=>q<0?0:1+q*spokes+k
      index.push(at(r-1,s),at(r,s),at(r,n))
      if(r) index.push(at(r-1,s),at(r,n),at(r-1,n))
    }
    g.setAttribute('position',position);g.setAttribute('normal',new T.BufferAttribute(normals,3));g.setIndex(index)
    const mesh=new T.Mesh(g,wet)
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    scene.add(mesh)
    // Leer sichtbar, damit der Shader steht, bevor er gebraucht wird.
    return {mesh,position,x:0,z:0,size:0,goal:0,seed:0,age:0}
  })
  let turn=0,busy=false
  function lay(p:typeof pools[number]) {
    const a=p.position.array as Float32Array
    for(let i=0;i<p.position.count;i++) {
      const r=i?(Math.floor((i-1)/spokes)+1)/rings:0,b=i?((i-1)%spokes)/spokes*tau:0
      const edge=.72+.55*noise(Math.cos(b)*1.7+p.seed*9+4,Math.sin(b)*1.7+p.seed*5+4),d=r*p.size*edge
      const x=p.x+Math.cos(b)*d,z=p.z+Math.sin(b)*d
      // Der Rand taucht flach in den Boden, die Mitte steht einen Hauch darüber.
      a[i*3]=x;a[i*3+1]=floor(x,z)+.022*(1-r**4)-.004*r;a[i*3+2]=z
    }
    p.position.needsUpdate=true
  }
  return {
    spray(x:number,y:number,z:number,vx:number,vy:number,vz:number,spread:number,size:number) {
      const d:Drop=drops.length<capacity?{} as Drop:drops.shift()!,r=()=>(Math.random()+Math.random()-1)*spread
      Object.assign(d,{x,y,z,vx:vx+r(),vy:vy+r(),vz:vz+r(),size:size*(.5+Math.random()*.9),age:0,turn:Math.random()*tau,flat:false})
      drops.push(d)
      busy=true
    },
    pool(x:number,z:number,goal:number) {
      const p=pools[turn=(turn+1)%pools.length]
      Object.assign(p,{x,z,goal,size:.02,age:0,seed:Math.random()})
      return p
    },
    update(dt:number) {
      for(const p of pools) {
        if(!p.goal) continue
        p.age+=dt
        if(p.age>170) {p.size-=dt*.2;if(p.size<=0) p.size=p.goal=0;lay(p)}
        else if(p.size<p.goal*.985) {p.size=damp(p.size,p.goal,.32,dt);lay(p)}
      }
      if(!busy) return
      busy=false
      for(let i=drops.length-1;i>=0;i--) if(drops[i].age>150) drops.splice(i,1)
      for(const [i,d] of drops.entries()) {
        d.age+=dt
        if(d.flat) {obj.position.set(d.x,d.y,d.z)} else {
          busy=true
          d.vy-=9.81*dt
          d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt
          const ground=floor(d.x,d.z)
          if(d.y<ground+.004) {d.y=ground+.004;d.flat=true}
          obj.position.set(d.x,d.y,d.z)
        }
        if(d.flat) {
          normal.set(floor(d.x-.1,d.z)-floor(d.x+.1,d.z),.2,floor(d.x,d.z-.1)-floor(d.x,d.z+.1)).normalize()
          obj.quaternion.setFromUnitVectors(up,normal)
          obj.scale.set(d.size*(1.7+Math.sin(d.turn)),d.size*.16,d.size*(1.7+Math.cos(d.turn)))
        } else {
          // Im Flug zieht sich der Tropfen in Flugrichtung.
          normal.set(d.vx,d.vy,d.vz)
          const v=normal.length()
          obj.quaternion.setFromUnitVectors(up,normal.divideScalar(Math.max(.01,v)))
          obj.scale.set(d.size*.7,d.size*(1+Math.min(2.6,v*.55)),d.size*.7)
        }
        obj.updateMatrix()
        swarm.setMatrixAt(i,obj.matrix)
      }
      swarm.count=Math.max(1,drops.length)
      swarm.instanceMatrix.needsUpdate=true
      if(drops.length) busy ||= drops[0].age>149
    }
  }
}

/** Ein schlichtes Arbeitsmesser; die zweite Klinge trägt das Blut. */
function knife() {
  const clean=new Shapes(),red=new Shapes()
  clean.rod([0,-.055,0],[0,.06,0],.014,.0125,0x4c2f22,8)
  clean.rod([0,.056,0],[0,.068,0],.017,.017,0xb98d4a,8)
  for(const [shape,o,steel,edge,from] of [[clean,0,0x9fa9b3,0xf2f6fa,.066],[red,.0011,0x7a0a0c,0x5c0508,.1]] as const) {
    const w=.004+o
    for(const s of [1,-1]) {
      shape.quad([s*w,from,.012+o],[s*w,.2,.011+o],[0,.205,-.02-o],[0,from,-.02-o],steel)
      shape.quad([s*w,from,.012+o],[0,from,.017+o],[0,.21,.015+o],[s*w,.2,.011+o],edge)
      shape.tri([s*w,.2,.011+o],[0,.255+o,-.004],[0,.205,-.02-o],edge)
      shape.tri([s*w,.2,.011+o],[0,.21,.015+o],[0,.255+o,-.004],edge)
    }
  }
  const group=new T.Group(),blade=new T.Mesh(clean.geometry(),matte),blood=new T.Mesh(red.geometry(),matte)
  blade.castShadow=true
  group.add(blade,blood)
  blood.visible=false
  group.visible=false
  return {group,blood}
}

type Meeting={kind:'pet'|'slay',c:Creature,time:number,arrived:boolean,side:number,yaw:number,
  /** Griffhöhe über dem Boden: Schulter beim Streicheln, Kehle beim Schlachten. */
  high:number,
  pool:{x:number,z:number}|null}

export function companions(scene:T.Scene,hero:Hero,battle:Combat,notify:(text:string)=>void) {
  const blood=gore(scene),tool=knife()
  hero.hands.right.add(tool.group)
  const herd=()=>(scene.userData.fauna as {flocks:{live:Creature[]}}|undefined)?.flocks.live??[]

  // ---------- Halten von B: Taste, Knopf am Bildschirm oder Steuerkreuz nach unten
  const button=document.createElement('button'),key=document.createElement('kbd'),text=document.createElement('span')
  button.id='slay';button.hidden=true;button.dataset.action='KeyB'
  key.textContent='B'
  button.append(key,text)
  document.getElementById('hud')!.append(button)
  let typed=false,pressed=false
  const release=()=>{typed=pressed=false}
  addEventListener('keydown',e=>{if(e.code==='KeyB' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) typed=true})
  addEventListener('keyup',e=>{if(e.code==='KeyB') typed=false})
  button.addEventListener('pointerdown',()=>{pressed=true})
  for(const name of ['pointerup','pointercancel'] as const) addEventListener(name,()=>{pressed=false},true)
  addEventListener('blur',release)
  const holds=()=>typed || pressed || (navigator.getGamepads?.() ?? []).some(p=>p?.buttons[13]?.pressed)

  let meeting:Meeting|null=null,near:Creature|null=null,held=0,ready=true,look=0,shown=''
  /** Nachzucken der eben Gefallenen. */
  const fresh:{c:Creature,time:number}[]=[]
  const offer={text:'',use:()=>{if(near) begin('pet',near)}}
  const show=(value:string)=>{if(value!==shown) {shown=value;button.hidden=!value;text.textContent=value}}

  /** Das nächste Tier in Reichweite, bevorzugt vor der Figur. */
  function seek() {
    const p=hero.position,fx=Math.sin(hero.facing),fz=-Math.cos(hero.facing)
    let best:Creature|null=null,least=9
    for(const c of herd()) {
      if(c.dead || c.leaving || c.panic>0 || c.beast.presence<.9 || !manners[c.kind.name]) continue
      const dx=c.beast.x-p.x,dz=c.beast.z-p.z,d=Math.hypot(dx,dz),reach=c.kind.radius*c.beast.scale+1.55
      if(d>reach || Math.abs(c.beast.y-p.y)>1.3) continue
      const score=d-c.kind.radius*.6-.7*(dx*fx+dz*fz)/Math.max(.1,d)
      if(score<least) {least=score;best=c}
    }
    return best
  }
  function begin(kind:Meeting['kind'],c:Creature) {
    const b=c.beast,k=c.kind,p=hero.position,s=b.scale
    const front=k.legs.find(l=>l.front) ?? k.legs[0],neck=k.joints[3],chest=k.joints[1]
    const cs=Math.cos(b.yaw),sn=Math.sin(b.yaw),side=(p.x-b.x)*cs-(p.z-b.z)*sn>=0?1:-1
    // Beim Streicheln an der Schulter, beim Schlachten dicht am Hals.
    const mark=mix(chest[3],neck[3],kind==='slay'?.82:.45)*s,reach=Math.abs(front.sole[0])*1.45*s+(kind==='slay'?.4:.46)
    const x=b.x+cs*side*reach+sn*mark,z=b.z-sn*side*reach+cs*mark
    meeting={kind,c,time:0,arrived:false,side,yaw:Math.atan2(-cs*side,-sn*side),
      high:clamp(kind==='slay'?neck[2]*s:(mix(chest[2],neck[2],.45)*s+Math.abs(front.sole[0])*s)*(1-.45*Math.max(b.lie,b.sit*.4)),.12,1.55),pool:null}
    c.held=true;c.panic=0;c.warned=-1;b.side=side
    stage.mode='dialogue'
    hero.armed=false
    hero.direct({x,z,speed:1.7},meeting.yaw)
    near=null;held=0;ready=false
    show('')
  }
  function end() {
    if(!meeting) return
    const {c,kind}=meeting
    meeting=null
    if(kind==='pet') c.release()
    c.held=false
    hero.armed=true
    if(hero.directed) hero.direct(null)
    stage.pose=null
    if(stage.mode==='dialogue') stage.mode='free'
    tool.group.visible=false
    tool.blood.visible=false
  }
  /** Halswunde in der Welt, aus den Gelenken des Tiers. */
  const throat=new T.Vector3(),flow=new T.Vector3()
  function wound(c:Creature) {
    const w=c.throat
    throat.set(w[0],w[1],w[2])
    return throat
  }

  function pet(m:Meeting,dt:number) {
    const {c}=m,b=c.beast,k=clamp(m.time/petting,0,1),beat=(m.time/1.6)%1
    stage.pose={name:'streicheln',beat,weight:smooth(k,0,.08)*(1-smooth(k,.9,1)),high:m.high}
    b.joy=damp(b.joy,smooth(k,.08,.25)*(1-smooth(k,.9,1)),4,dt)
    b.lookYaw=damp(b.lookYaw,m.side*.5*(1-b.joy*.5),3,dt);b.lookPitch=damp(b.lookPitch,0,3,dt)
    const strokes=Math.floor(m.time/1.6)
    if(m.time-dt<=.45 && m.time>.45) ears.call(c,'pet')
    if(strokes!==Math.floor((m.time-dt)/1.6) || m.time<=dt) foley('stroke',b.x,b.y+.5,b.z,.7)
    if(m.time-dt<=2.9 && m.time>2.9) ears.call(c,'pet')
    if(m.time<petting) return
    c.trust=1
    battle.state.energy=Math.min(battle.state.maxEnergy,battle.state.energy+12)
    end()
  }
  const crossed=(m:Meeting,dt:number,at:number)=>m.time>=at*slaying && m.time-dt<at*slaying
  function slay(m:Meeting,dt:number) {
    const {c}=m,b=c.beast,k=clamp(m.time/slaying,0,1),big=clamp(c.kind.radius*b.scale,.15,1)
    // Die Hände folgen der Kehle, auch wenn das Tier zerrt und zusammensackt.
    m.high=damp(m.high,clamp(wound(c).y-hero.position.y,.12,1.55),9,dt)
    stage.pose={name:'schlachten',beat:k,weight:smooth(k,0,.07)*(1-smooth(k,.93,1)),high:m.high}
    // Griff an Kopf und Hals; das Tier reißt sich los und stampft.
    b.grip=smooth(k,.08,.15)*(1-smooth(k,.44,.54))
    b.fear=damp(b.fear,k<.5?1:0,5,dt)
    b.fight=smooth(k,.11,.17)*(k<.35?1:mix(.8,0,smooth(k,.4,.53)))*(.75+.25*Math.sin(m.time*3.1))
    // Schnitt bei .36. Vorderbeine geben nach, dann fällt es auf die Seite, schneller werdend wie jeder Fall.
    b.fold=smooth(k,.44,.55)
    b.fall=clamp((k-.51)/.13,0,1)**2
    b.limp=smooth(k,.56,.95)
    b.kick=smooth(k,.5,.58)*(1-.75*smooth(k,.74,1))*(.45+.55*Math.max(0,Math.sin(m.time*2.3)))
    b.wound=smooth(k,.36,.72)
    b.lookYaw=damp(b.lookYaw,0,6,dt);b.lookPitch=damp(b.lookPitch,0,6,dt)
    // Sichtbar nur in Gebrauch: Ein sichtbares Ding in der Hand schließt die Finger.
    tool.group.visible=k>.02 && k<.97
    tool.group.scale.setScalar(Math.max(1e-4,smooth(k,.02,.06)*(1-smooth(k,.92,.97))))
    if(crossed(m,dt,.09)) {foley('grab',b.x,b.y+.6,b.z);ears.call(c,'alarm');c.startle(herd())}
    if(crossed(m,dt,.2) || crossed(m,dt,.3)) ears.call(c,'pain')
    if(crossed(m,dt,.36)) {
      foley('blade',b.x,b.y+.6,b.z)
      ears.call(c,'pain')
      tool.blood.visible=true
      const w=wound(c)
      for(let i=0;i<16;i++) blood.spray(w.x,w.y,w.z,Math.sin(b.yaw)*1.3,.5,Math.cos(b.yaw)*1.3,1.1,.011+.006*big)
      c.startle(herd(),30)
    }
    if(crossed(m,dt,.4)) foley('gurgle',b.x,b.y+.5,b.z,.5+.5*big)
    if(crossed(m,dt,.5)) foley('drop',b.x,b.y,b.z,.35+.4*big)
    if(crossed(m,dt,.63)) {foley('drop',b.x,b.y,b.z,.5+.6*big);foley('splat',b.x,b.y,b.z,.7)}
    if(crossed(m,dt,.72)) foley('gurgle',b.x,b.y+.2,b.z,.3+.2*big)
    if(k>.36) {
      // Das Herz pumpt noch: Schübe, die mit jedem Schlag schwächer werden.
      const since=m.time-.36*slaying,pulse=Math.max(0,Math.sin(since*tau*1.9+.6))**2*Math.exp(-since/1.5),w=wound(c)
      const rate=(pulse*150+10*Math.exp(-since/2.2))*(.45+.75*big)*dt
      flow.set(Math.sin(b.yaw)*1.5-Math.cos(b.yaw)*m.side*.6,.55*(1-b.fall),Math.cos(b.yaw)*1.5+Math.sin(b.yaw)*m.side*.6).multiplyScalar(.35+pulse*1.5)
      for(let n=rate;n>0;n--) if(Math.random()<n) blood.spray(w.x,w.y,w.z,flow.x,flow.y,flow.z,.32+.3*pulse,.009+.007*big)
      if(!m.pool && k>.47) m.pool=blood.pool(w.x,w.z,.34+.62*big)
      // Die Lache wandert mit dem Hals, bis das Tier liegt.
      if(m.pool && k<.72) {m.pool.x=damp(m.pool.x,w.x,5,dt);m.pool.z=damp(m.pool.z,w.z,5,dt)}
    }
    if(m.time<slaying) return
    c.dead=.001
    c.group.count--
    fresh.push({c,time:0})
    const gain=manners[c.kind.name].slay!
    battle.heal(gain)
    notify(`${c.kind.name} · Fleisch und ${c.kind.name==='Goldhuhn'?'Federn':'Fell'} · +${gain} Leben`)
    end()
  }

  function update(dt:number) {
    blood.update(dt)
    for(let i=fresh.length-1;i>=0;i--) {
      const f=fresh[i],b=f.c.beast
      f.time+=dt
      // Letztes Zucken, immer seltener.
      b.kick=.3*Math.max(0,1-f.time/5)*Math.max(0,Math.sin(f.time*3.4))
      b.fall=b.limp=b.wound=1;b.fight=b.grip=0
      if(f.time>5 || !f.c.dead) {if(f.c.dead) b.kick=0;fresh.splice(i,1)}
    }
    if(meeting) {
      const m=meeting,b=m.c.beast
      // Eine Szene oder ein Hüter hat übernommen: loslassen.
      if(stage.mode!=='dialogue' || battle.state.life<=0) {
        if(m.kind==='slay' && b.wound>.05) {m.c.dead=.001;m.c.group.count--;fresh.push({c:m.c,time:2})}
        end()
        return
      }
      if(!m.arrived) {
        m.time+=dt
        if(hero.directed && m.time<1.7) return
        if(hero.directed) hero.direct(null,m.yaw)
        m.arrived=true;m.time=0
        hero.face(m.yaw)
      }
      m.time+=dt
      if(m.kind==='pet') pet(m,dt);else slay(m,dt)
      return
    }
    const free=stage.mode==='free' && !hero.flying && hero.grounded && !hero.climbing && battle.state.tense<=0
      && battle.state.life>0 && Math.hypot(hero.velocity.x,hero.velocity.z)<6
    if((look-=dt)<0) {look=.12;near=free?seek():null}
    if(!free) near=null
    const way=near?manners[near.kind.name]:null
    offer.text=near && way?.pet?`${near.kind.name} streicheln`:''
    show(near && way?.slay?`Halten: ${near.kind.name} schlachten`:'')
    // Erst loslassen, dann neu halten: Kein Druck von vorher zählt.
    const down=holds()
    if(!down) {ready=true;held=0}
    else if(!near || !way?.slay) {held=0;ready=false}
    else if(ready) {
      held+=dt
      if(held>=holding) begin('slay',near)
    }
    button.style.setProperty('--hold',`${Math.round(100*clamp(held/holding,0,1))}%`)
  }
  return {update,
    /** Was E gerade anbietet, oder nichts. */
    get offer() {return offer.text && !meeting?offer:null}}
}
