import * as T from 'three/webgpu'
import { atan, mix as blend, sin, vec2, vec3 } from 'three/tsl'
import { regions } from '../contracts'
import { clock, sample } from '../weather'
import { at, type Builder, column, crystals, gate, mix, paint, tau, type Site } from './arena-forms'
import { chance, fall, floorSkin, motes, rise, shaft, stone } from './arena-skin'
import { Mold } from './arena-mold'
import type { Point } from '../geometry'

/** Sternenfall: ein Observatorium, dessen Reifen um die ganze Arena kreisen. Inseln schweben, Planeten ziehen ihre Bahn. */
export const observatory:Builder=function*(s:Site) {
  const {hard,soft,rng}=s
  const skin=stone({grain:.2,top:0xbfa4e8,cover:.3,shine:.5,gloss:70,edge:0xffb4ea,bump:.4,vary:.7})
  s.skin(skin)
  const marble=0x6f64a0,night=0x241c44,gold=0xe2a94c,pearl=0xe8dcf6
  // Drei Reifen der Armillarsphäre, jeder mit eigener Achse.
  const hoops:{mesh:T.Object3D,speed:number,tilt:number,turn:number}[]=[]
  const tints=regions.map(r=>r.color)
  for(const [i,[radius,wide,tilt,speed]] of [[45.5,1.5,.62,.05],[41.5,1.15,1.08,-.075],[37.5,.85,1.42,.11]].entries()) {
    const m=new Mold(false,40+i)
    m.ring([0,0,0],[0,1,0],radius,[.42,wide],gold,{seg:150,n:8,profile:a=>Math.abs(Math.cos(a))>.6?1:.8})
    for(const k of [-1,1]) m.ring([0,k*wide*.82,0],[0,1,0],radius,[.52,.16],paint(gold,0xfff0c0,.4),{seg:150,n:6})
    for(let j=0;j<120;j++) {
      const a=j*tau/120,long=j%10===0
      m.place(at(a,radius-.42),[0,a,0],1,()=>m.box([0,0,0],[long?.22:.1,wide*(long?1.5:.8),.16],long?0xfff3cf:night,{heat:long?.6:0}))
    }
    for(let j=0;j<10;j++) if(j%3===i%3) {
      const a=j*tau/10,c=at(a,radius)
      m.ball(c,[1.25,1.25,1.25],(_,v)=>paint(tints[j],0xffffff,v*.5),{heat:1.5,n:14})
      m.ring(c,at(a,1),2,.16,gold,{seg:28})
      m.ring(c,[0,1,0],2,.16,gold,{seg:28})
    }
    const pivot=new T.Group(),mesh=m.mesh(pivot,skin)
    pivot.position.y=9
    pivot.rotation.set(tilt,i*1.1,0,'YXZ')
    mesh.receiveShadow=false
    s.add(pivot)
    hoops.push({mesh:pivot,speed,tilt,turn:i*1.1})
    yield
  }
  s.tick(t=>{for(const h of hoops) {h.mesh.rotation.y=h.turn+t*h.speed;h.mesh.rotation.x=h.tilt+.06*Math.sin(t*.1+h.turn)}})
  // Säulenkranz, mal heil, mal geborsten.
  for(let i=0;i<14;i++) {
    const a=(i+.5)*tau/14,broken=i%4===1 || i===10,h=broken?3+rng()*4:11.5
    column(hard,at(a,30.5),.95,h,paint(marble,pearl,.35),gold,{n:12,bands:[.1,.9],broken})
    if(!broken) {
      soft.ball(at(a,30.5,13.6),[.8,.8,.8],(_,v)=>paint(tints[i%10],0xffffff,v*.6),{heat:1.8})
      soft.ring(at(a,30.5,13.6),[0,1,0],1.35,.1,gold,{seg:22})
      for(let k=0;k<3;k++) soft.tube([at(a+k*.02-.02,30.5,12.2),at(a+(k-1)*.045,30.5,13.6),at(a+(k-1)*.02,30.5,15)],[.1,.07,.03],gold,{n:5,steps:3})
    }
    const next=(i+1)%4!==1 && i+1!==10
    if(!broken && next && i!==13) hard.tube(Array.from({length:8},(_,j)=>at(mix(a,a+tau/14,j/7),30.5,12.3+.3*Math.sin(j/7*Math.PI))),[[.5,.42]],paint(marble,pearl,.4),{n:4,up:[0,1,0],flat:true,profile:()=>1.3})
  }
  yield
  // Schwebende Inseln mit Treppenresten und Bögen.
  const isles=new T.Group(),island=new Mold(false,77),floats:{mesh:T.Mesh,y:number,p:number}[]=[]
  for(let i=0;i<8;i++) {
    const m=new Mold(false,80+i),a=mix(.55,tau-.55,(i+.5)/8),r=36+rng()*9,y=7+rng()*15,w=3+rng()*3.4
    m.lathe([0,0,0],[[0,-w*1.9],[w*.28,-w*1.45],[w*.62,-w*.72],[w*.98,-.6],[w*1.04,-.2],[w,0],[0,.1]],(u,v)=>paint(night,v>.75?pearl:marble,v),{n:11,rough:.2,flat:true})
    for(let k=0;k<5;k++) m.rock([(rng()-.5)*w*1.5,-w*(.3+rng()*.9),(rng()-.5)*w*1.5],[w*.34,w*.5,w*.34],paint(night,marble,rng()))
    crystals(m,[w*.3,-w*1.1,0],4,-w*.8,night,0xff9edb,rng,.7,.3)
    if(i%3===0) {
      for(const k of [-1,1]) column(m,[k*w*.45,0,0],.34,4.4,pearl,gold,{n:9,bands:[.9]})
      m.tube(Array.from({length:9},(_,j):Point=>{const t=j/4-1;return [t*w*.45,4.8+1.7*Math.sqrt(1-t*t*.96),0]}),[[.3,.34]],pearl,{n:6,up:[0,0,1]})
    } else if(i%3===1) for(let k=0;k<9;k++) m.box([-w*.6+k*.95,.2+k*.55,w*.1],[1.15,.34,2.4],paint(pearl,marble,rng()))
    else {
      m.lathe([0,0,0],[[1.5,0],[1.5,.5],[1.1,.6],[1.1,1],[0,1.1]],pearl,{n:12})
      m.ball([0,2.3,0],1.05,(u,v)=>paint(0x3f4fb0,0xffc9f0,Math.abs(Math.sin(v*9+u*6))),{heat:.5,n:16})
      m.ring([0,2.3,0],[.4,1,.2],1.7,.1,gold,{seg:30})
    }
    const mesh=m.mesh(isles,skin),c=at(a,r,y)
    mesh.position.set(...c)
    mesh.rotation.y=rng()*tau
    floats.push({mesh,y,p:rng()*9})
    if(i%3===2) yield
  }
  if(island.count) island.mesh(isles,skin)
  s.add(isles)
  // Planeten des Uhrwerks.
  const orbits:{o:T.Object3D,r:number,y:number,v:number,p:number}[]=[]
  for(const [i,[r,y,size,v,c,c2]] of ([[35,27,1.7,.09,0xff9a5a,0xffe0a0],[39,33,2.6,.055,0x5f8dff,0xbff4ff],[43,24,1.3,.13,0xe8dcf6,0x9a7fd0],[33,38,3.5,.035,0x8e3f9c,0xffb4ea]] as const).entries()) {
    const m=new Mold(false,95+i)
    m.ball([0,0,0],size,(u,v)=>paint(c,c2,.5+.5*Math.sin(v*17+Math.sin(u*tau)*1.4)),{heat:.35,n:22})
    if(i%2) m.grid(40,1,(u,v,o)=>{const q=size*(1.5+.75*v);o.set(q*Math.cos(u*tau),q*Math.sin(u*tau)*.34,q*Math.sin(u*tau))},(_,v)=>paint(gold,c2,v),{heat:.5},true)
    const mesh=m.mesh(s.group,skin)
    orbits.push({o:mesh,r,y,v,p:i*1.9+.8})
  }
  s.tick(t=>{
    for(const f of floats) f.mesh.position.y=f.y+.7*Math.sin(t*.4+f.p)
    for(const q of orbits) {const a=q.p+t*q.v;q.o.position.set(q.r*Math.sin(a),q.y+3*Math.sin(a*2),q.r*Math.cos(a));q.o.rotation.y=t*.3}
  })
  yield
  // Das große Fernrohr im Norden zeigt auf den Punkt, an dem Iri aufgeht.
  hard.lathe([0,0,-38],[[6.5,-1],[6.5,.7],[5.4,.8],[5.4,1.8],[4.2,2],[3.4,5.5],[3.9,6],[3.9,6.6],[0,6.7]],(_,v)=>paint(night,marble,v),{n:18})
  for(const r of [6.1,5,3.95]) soft.ring([0,r>6?.75:r>4.5?1.85:6.3,-38],[0,1,0],r,.14,gold,{seg:40,heat:.25})
  for(const k of [-1,1]) hard.tube([[k*3,6,-38],[k*3.4,10,-38],[k*2.5,13.4,-38]],[.8,.6,.95],gold,{n:8,steps:3})
  hard.place([0,13,-38],[.82,0,0],1,()=>{
    const tube=(z0:number,z1:number,r0:number,r1:number,c:number,c2:number)=>hard.tube([[0,0,z0],[0,0,z1]],[r0,r1],(_,v)=>paint(c,c2,v),{n:20})
    tube(8,-2,1.15,1.4,night,marble);tube(-1.6,-11,1.75,2,marble,night);tube(-10.6,-18,2.3,2.7,night,marble)
    for(const [z,r] of [[8,1.35],[5,1.35],[-2,1.95],[-6,2.05],[-10.8,2.5],[-14,2.65],[-18,3]]) hard.tube([[0,0,z+.28],[0,0,z-.28]],[r,r],gold,{n:20})
    for(const [z,r] of [[-18.3,2.55]]) soft.ball([0,0,z],[r,r,.5],(_,v)=>paint(0x7a5cff,0xffc6f2,v),{heat:1.1,n:20})
    soft.ball([0,0,8.4],[.9,.9,.4],0x9fe8ff,{heat:1.6})
    for(let i=0;i<5;i++) soft.blade([[0,1.7,4-i*3.4],[0,3+i*.2,3-i*3.4],[0,4.2+i*.3,.8-i*3.4]],[.25,.6,.01],.1,[1,0,0],gold)
  })
  for(const k of [-1,1]) hard.ring([k*2.4,13,-38],[1,0,0],2.2,.34,gold,{seg:30})
  for(let i=0;i<40;i++) {
    const a=rng()*tau,r=32+rng()*15
    if(gate(a)<.26 || Math.cos(a)<-.93) continue
    if(i%3) hard.rock(at(a,r,.2),[.5+rng()*1.5,.5+rng(),.5+rng()*1.5],paint(night,marble,rng()))
    else crystals(hard,at(a,r),6,2+rng()*4.6,0x4a2a7c,0xffa8e0,rng,.7)
  }
  yield
  const glow=new Mold()
  for(let k=0;k<2;k++) glow.grid(48,6,(u,v,o)=>{const a=u*tau,r=50+4*Math.sin(a*3+k);const p=at(a,r,24+k*12+v*(14+6*Math.sin(a*2+k)));o.set(p[0],p[1],p[2])},
    (u,v)=>paint(paint(0xff7ad0,0x6a5cff,.5+.5*Math.sin(u*tau)),0x62ffe0,v),{heat:(u,v)=>.42*Math.sin(Math.PI*v)*(.5+.5*Math.sin(u*tau*2+k))},true)
  glow.mesh(s.group,shaft(0xffffff,.8,.025,false),false).renderOrder=2
  s.add(motes(320,(_,r)=>at(r()*tau,8+Math.sqrt(r())*44,r()*44),{color:0xffd6f4,blend:0x9fc4ff,size:.3,power:2.6,drift:[.4,.2,.4],height:44,seed:51}))
  const stars=regions.map((r,i)=>({a:i*tau/10,c:new T.Color(r.color)}))
  s.floor(floorSkin(45,(p,r,n,fine)=>{
    const a=atan(p.x,p.y),cloud=sample(p.mul(.034).add(clock.mul(.0022)))
    const deep=blend(vec3(.012,.01,.045),vec3(.13,.05,.24),cloud.g.mul(.9)).add(vec3(.05,.1,.22).mul(rise(.55,.8,n.r)))
    const tile=fall(.0,.012,p.mul(.2).fract().sub(.5).abs().x.min(p.mul(.2).fract().sub(.5).abs().y)).mul(.35)
    const cell=p.mul(1.15).floor(),spark=chance(cell),dot=p.mul(1.15).fract().sub(.5).sub(vec2(chance(cell.add(7)),chance(cell.add(13))).sub(.5).mul(.6)).length()
    const star=fall(0,.13,dot).mul(rise(.9,.93,spark)).mul(sin(clock.mul(2.2).add(spark.mul(300))).mul(.4).add(.8))
    const line=(radius:number,w:number)=>fall(w*.4,w,r.sub(radius).abs())
    // Himmelskreise und zehn Felder, eins für jeden Hüter.
    const rings=line(24.8,.16).add(line(23.9,.07)).add(line(17,.1)).add(line(8.4,.12)).add(line(7.9,.05))
    const ticks=fall(.04,.1,a.mul(60/6.2832).fract().sub(.5).abs()).mul(rise(23.9,23.95,r)).mul(fall(24.7,24.8,r))
    const spokes=fall(.03,.07,a.mul(10/6.2832).add(.5).fract().sub(.5).abs().mul(r).mul(.62)).mul(rise(8.4,8.5,r)).mul(fall(16.9,17,r)).mul(.6)
    const tri=fall(.06,.14,sin(a.mul(3).add(clock.mul(.06))).mul(1.6).add(6).sub(r).abs())
    let light=vec3(1.5,.86,.3).mul(rings.add(ticks).add(spokes).add(tri.mul(.8)).mul(.9)).add(vec3(1.2,1.1,1.6).mul(star))
    for(const {a:b,c} of stars) {
      const d=p.sub(vec2(Math.sin(b)*20.4,Math.cos(b)*20.4)).length()
      light=light.add(vec3(c.r,c.g,c.b).mul(fall(.5,1.7,d).mul(.55).add(fall(.06,.16,d.sub(1.9).abs()).mul(1.3))))
    }
    return {color:deep.mul(fine.g.mul(.4).add(.8)).add(vec3(.2,.14,.3).mul(tile)),light,shine:rise(.3,.8,n.g).mul(.5).add(.3)}
  }))
}
