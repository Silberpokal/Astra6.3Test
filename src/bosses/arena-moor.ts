import * as T from 'three/webgpu'
import { attribute, cameraPosition, dot, mix as blend, normalWorld, positionGeometry, positionWorld, sin, transformNormalToView, vec2, vec3 } from 'three/tsl'
import { clock, sample } from '../weather'
import { at, branches, type Builder, column, gate, mix, paint, tau, type Site } from './arena-forms'
import { chance, fall, floorSkin, hexes, motes, rise, shaft, stone } from './arena-skin'
import { Mold } from './arena-mold'
import type { Point } from '../geometry'

/** Moorspiegel: dunkel, glatt, mit Schlieren und dem Widerschein des Himmels am flachen Blick. */
export function mirror(deep:number,sky:number,opacity=.94) {
  const m=new T.MeshPhongNodeMaterial({transparent:true,shininess:180,depthWrite:false})
  const p=positionGeometry.xz,a=sample(p.mul(.035).add(clock.mul(.004))),b=sample(p.mul(.13).sub(clock.mul(.009)))
  const grazing=dot(cameraPosition.sub(positionWorld).normalize(),normalWorld).abs().oneMinus().pow(3)
  const scum=rise(.62,.78,a.g.mul(.7).add(b.g.mul(.36)))
  const c=new T.Color(deep),d=new T.Color(sky)
  m.colorNode=blend(vec3(c.r,c.g,c.b).mul(a.r.mul(.8).add(.6)),vec3(.16,.22,.06),scum.mul(.7))
  m.specularNode=vec3(1.4).mul(scum.oneMinus())
  m.normalNode=transformNormalToView(vec3(b.b.sub(.5).mul(.22),1,b.a.sub(.5).mul(.22)).normalize())
  m.emissiveNode=vec3(d.r,d.g,d.b).mul(grazing.mul(.75).add(.03)).mul(b.r.mul(.4).add(.8)).mul(scum.mul(.8).oneMinus())
  m.opacityNode=attribute<'float'>('heat','float').mul(opacity)
  return m
}

/** Irrlichtgrab: ein Schlangentempel, der seit dem ersten Windkrieg im Moor versinkt, mit den Booten der Ertrunkenen. */
export const drowned:Builder=function*(s:Site) {
  const {hard,soft,rng}=s
  s.skin(stone({grain:.2,top:0x4f7a3c,cover:.9,shine:.22,gloss:60,edge:0xa8ffd8,bump:.75,damp:3}))
  const rock=0x6b7a70,dim=0x35443f,gold=0x9c8442,wisp=0x8dffd0
  const pool=new Mold()
  pool.grid(96,5,(u,v,o)=>{const a=u*tau,r=mix(25.5,52,v);o.set(r*Math.sin(a),.07,r*Math.cos(a))},0xffffff,{heat:(u,v)=>(v===0?0:1)*Math.min(1,Math.max(0,(Math.abs(u-.5)<.47?1:0)))*(v>.95?0:1)},true)
  const water=new T.Mesh(pool.geometry(),mirror(0x0b1a16,0x9fd8c0))
  water.renderOrder=-4
  s.add(water)
  // Schlangenleib aus Stein taucht in drei Schlingen aus dem Moor.
  const scale=(u:number,v:number)=>paint(dim,rock,.45+.55*Math.abs(Math.sin(u*26)*Math.sin(v*120)))
  for(const [from,to,h,r,w] of [[.55,1.35,9.5,38,2.1],[1.45,2.15,7,39,1.8],[-.6,-1.5,11,38.5,2.3],[-1.6,-2.25,6.5,39,1.7]]) {
    const line=Array.from({length:15},(_,i):Point=>{const t=i/14;return at(mix(from,to,t),r+3*Math.sin(t*Math.PI),-2.5+(h+2.5)*Math.sin(t*Math.PI)**.8)})
    hard.tube(line,[w*.8,w,w*1.05,w,w*.8],scale,{n:14,steps:2,up:[0,1,0],profile:a=>1+.16*Math.max(0,Math.sin(a))**6})
    for(let i=1;i<14;i++) {const p=line[i],q=line[i+1],d=at(mix(from,to,(i+.8)/14),1);soft.blade([[p[0],p[1]+w*.8,p[2]],[(p[0]+q[0])/2,p[1]+w*1.5,(p[2]+q[2])/2],[q[0]+d[0]*.3,q[1]+w*1.55,q[2]+d[2]*.3]],[.55,.42,.02],.14,at(mix(from,to,i/14)+Math.PI/2,1),paint(rock,gold,.4))}
  }
  yield
  // Versunkener Stufenbau im Norden, gekippt; darauf die siebenköpfige Haube.
  const tz=-40
  hard.place([0,-1.4,tz],[.05,.05,-.07],1,()=>{
    for(let k=0;k<5;k++) {
      const w=23-k*3.7,h=2
      hard.box([0,1+k*h,-k*.5],[w,h,13-k*1.6],paint(dim,rock,.2+k*.16),{taper:.965})
      for(let i=0;i<Math.floor(w/1.9);i++) if(rng()<.86) soft.box([-w/2+1+i*1.9,1.75+k*h,6.5-k*1.3+.05],[1.5,.5,.5],paint(rock,gold,rng()*.4))
    }
    for(let k=0;k<11;k++) hard.box([0,.6+k*.92,8.2-k*.66],[4.6,.95,1.4],paint(rock,dim,rng()*.6))
    for(const x of [-1,1]) hard.tube([[x*2.8,0,9.4],[x*2.8,2.6,7.6],[x*2.8,6.6,4.4],[x*2.8,10.2,1.8]],[.75,.7,.65,.6],scale,{n:10,steps:4})
    for(const x of [-1,1]) {hard.ball([x*2.8,1.4,9.6],[1.05,1.15,1.5],rock,{n:12});soft.ball([x*2.8+x*.55,1.8,10.4],.2,wisp,{heat:2.4})}
    // Haube
    hard.tube([[0,9,-2],[0,13,-3.2],[0,17,-2]],[3,2.7,2.2],scale,{n:16,steps:4})
    for(let i=0;i<7;i++) {
      const t=i-3,a=t*.36,l=8.6-Math.abs(t)*.75,q=(k:number,z:number):Point=>[Math.sin(a)*k*1.12,13+Math.cos(a)*k,z]
      hard.tube([q(0,-3),q(l*.5,-3.2),q(l*.86,-2.2),q(l,-.4)],[1.5,1.15,1,.8],scale,{n:12,steps:3,up:[0,0,1]})
      hard.ball(q(l+.1,.5),[1.02,.82,1.5],(_,v)=>paint(dim,rock,v),{n:14})
      hard.tube([q(l-.35,.8),q(l-.5,2.5)],[[.7,.16],[.35,.1]],paint(dim,rock,.3),{n:8})
      for(const k of [-1,1]) {
        const e=q(l+.3,1.25);soft.ball([e[0]+k*.62,e[1]+.1,e[2]],.2,i===3?0xfff0a0:wisp,{heat:2.6,n:8})
        const f=q(l-.2,1.9);soft.tube([[f[0]+k*.34,f[1],f[2]],[f[0]+k*.3,f[1]-.75,f[2]-.1]],[.1,.01],0xd8d8b8,{n:5})
        const h=q(l*.62,-2.8);soft.blade([h,[h[0]+k*1.6*Math.cos(a),h[1]+1.2-k*Math.sin(a),h[2]-.1],[h[0]+k*2*Math.cos(a),h[1]+3-k*Math.sin(a),h[2]]],[.6,1.1,.02],.12,[0,0,1],paint(rock,gold,.35))
      }
    }
    soft.ring([0,11.4,-.6],[0,0,1],1.5,.28,gold,{seg:30})
    soft.ball([0,11.4,-.4],[1.1,1.1,.5],wisp,{heat:1.5})
  })
  yield
  // Zwei Tempeltürme, einer fast gekippt.
  for(const [a,r,tip,h] of [[2.42,40,.2,1],[-2.4,41,-.34,.86]]) hard.place(at(a,r,-2.2),[tip*.5,a,tip],h,()=>{
    for(let k=0;k<9;k++) {
      const w=4.2*(1-.085*k)*(1-(k/10)**3),y=k*2.3
      hard.lathe([0,y,0],[[w*.92,0],[w,.35],[w*1.12,.5],[w*1.12,.8],[w*.95,1],[w*.9,2.1],[w*.98,2.3]],(u,v)=>paint(dim,rock,.35+.5*v+.15*Math.sin(u*50)),{n:12,flat:true})
      for(let i=0;i<6;i++) {const b=i*tau/6;soft.blade([[w*Math.cos(b),y+.8,w*Math.sin(b)],[w*1.2*Math.cos(b),y+1.7,w*1.2*Math.sin(b)],[w*1.05*Math.cos(b),y+2.7,w*1.05*Math.sin(b)]],[.3,.42,.01],.16,[Math.cos(b),0,Math.sin(b)],paint(rock,gold,.3))}
    }
    hard.lathe([0,20.6,0],[[1.5,0],[1.7,.5],[.9,1.6],[.35,3.4],[0,4.6]],gold,{n:12})
    soft.box([0,4.4,3.9],[1.6,3,.4],0x9dffcf,{heat:.8})
  })
  for(let i=0;i<13;i++) {
    const a=(i+.5)*tau/13
    if(Math.cos(a)<-.86) continue
    column(hard,at(a,29.4,-.8),.72,i%3?5+rng()*5:2+rng()*2,paint(rock,dim,rng()*.6),gold,{n:9,bands:[.16,.8],broken:i%3===0 || rng()<.4,tilt:[(rng()-.5)*.34,rng()*6,(rng()-.5)*.34]})
  }
  yield
  // Boote der Ertrunkenen mit Totenlaternen.
  for(const [a,r,turn,tip] of [[.62,32.5,.9,.18],[1.05,35,2.4,-.3],[-.8,33,1.9,.12],[-1.85,32,.3,.5],[2.05,33.5,1.2,-.2],[-.48,40,2.7,0]]) {
    const hull=(m:Mold)=>m.place(at(a,r,.1),[tip*.6,turn,tip],1,()=>{
      m.grid(14,9,(u,v,o)=>{const t=v*2-1,w=1.15*(1-t*t*.92),b=(u-.5)*Math.PI;o.set(w*Math.sin(b),.95-1.15*Math.cos(b)*(1-.2*t*t)+.95*t**4,t*3.6)},(u,v)=>paint(0x35261f,0x6d5440,Math.abs(Math.sin(u*28))*.7+.2*Math.sin(v*9)))
      for(const z of [-1.5,0,1.5]) m.box([0,.65,z],[1.9,.09,.42],0x59432f)
      m.tube([[0,.4,2.9],[0,3.1,3.2],[0,3.5,2.5]],[.08,.06,.05],0x2a201c,{n:5,steps:3})
    })
    hull(hard)
    soft.place(at(a,r,.1),[tip*.6,turn,tip],1,()=>{
      soft.lathe([0,2.45,2.5],[[.05,1],[.36,.92],[.3,.8],[.32,.1],[.36,0],[0,-.02]],(_,v)=>v>.2 && v<.8?wisp:0x2a201c,{n:8,heat:(_,v)=>v>.2 && v<.8?1.8:0})
    })
  }
  // Tote Bäume mit Bartflechten.
  for(const [a,r,h] of [[.85,43,7],[1.75,45,8],[-.72,45,8.5],[-1.2,43,6],[2.75,46.5,7],[-2.85,46.5,7.5]]) {
    branches(hard,at(a,r,-1),new T.Vector3(rng()-.5,1.6,rng()-.5),h,.95,3,()=>(_,v)=>paint(0x2b2724,0x5a5548,v),rng,{spread:.85,rise:-.02,bend:.34},p=>{
      if(rng()<.6) {const l=1.4+rng()*2.6;soft.tube([p,[p[0]+.2,p[1]-l*.5,p[2]],[p[0]+.1,p[1]-l,p[2]+.2]],[.1,.2,.01],paint(0x567254,0x93ab7c,rng()),{n:4,steps:2})}
    })
  }
  yield
  // Seerosen, Rohrkolben, Grabsteine.
  for(let i=0;i<90;i++) {
    const a=rng()*tau,r=28.6+rng()*18
    if(gate(a)<.2) continue
    const [x,,z]=at(a,r)
    if(i%3===0) {
      const w=.5+rng()*1.1,cut=rng()*tau
      soft.grid(14,2,(u,v,o)=>{const t=cut+.25+u*(tau-.5),q=w*v;o.set(x+q*Math.cos(t),.13+.1*v*v*w,z+q*Math.sin(t))},(u,v)=>paint(0x1f4f38,0x7dae5c,v*.8+.2*Math.sin(u*60)))
      if(rng()<.5) for(let k=0;k<10;k++) {const b=k*tau/5+(k>4?.6:0),q=k>4?.16:.34;soft.blade([[x,.2,z],[x+q*Math.cos(b),.45,z+q*Math.sin(b)],[x+q*1.2*Math.cos(b),.72+(k>4?.16:0),z+q*1.2*Math.sin(b)]],[.06,.17,.01],.03,[Math.cos(b),.4,Math.sin(b)],(_,v)=>paint(0xffffff,0xffa6c8,v),{heat:.4,steps:2})}
    } else if(i%3===1) for(let k=0;k<6;k++) {
      const h=1.8+rng()*2,b=rng()*tau,dx=Math.cos(b)*.5,dz=Math.sin(b)*.5
      soft.blade([[x+dx,-.2,z+dz],[x+dx*1.3,h*.6,z+dz*1.3],[x+dx*2.1,h,z+dz*2.1]],[.05,.05,.01],.03,[dz,0,-dx],paint(0x39542f,0x8fa35a,rng()),{steps:2})
      if(k%3===0) soft.tube([[x+dx*1.8,h*.94,z+dz*1.8],[x+dx*1.95,h*1.16,z+dz*1.95]],[.1],0x50301f,{n:6})
    } else if(r<35) hard.place([x,.2,z],[(rng()-.5)*.4,rng()*tau,(rng()-.5)*.5],1,()=>{
      hard.box([0,.6,0],[.9,1.9,.35],paint(rock,dim,rng()),{taper:.86});hard.box([0,1.6,0],[1.2,.24,.55],rock)
    })
  }
  yield
  const fog=new Mold()
  for(let k=0;k<4;k++) fog.grid(40,2,(u,v,o)=>{const a=u*tau+k,r=27+k*6+3*Math.sin(u*tau*3+k);o.set(r*Math.sin(a),.3+v*(3+k*.8),r*Math.cos(a))},0xffffff,{heat:(u,v)=>.2*Math.sin(Math.PI*Math.min(1,v+.15))*(.6+.4*Math.sin(u*tau*4+k))},true)
  fog.mesh(s.group,shaft(0x8fd8b8,.8,.012,false),false).renderOrder=2
  s.add(motes(44,(_,r)=>at(r()*tau,13+Math.sqrt(r())*32,.6+r()*7),{color:0x9dffd8,blend:0xd8ff8a,size:1.5,power:1.8,drift:[1.6,.05,1.6],sway:2.6,height:8,seed:71}))
  s.add(motes(130,(_,r)=>at(r()*tau,Math.sqrt(r())*42,r()*9),{color:0xb8ffe2,size:.16,power:2.4,drift:[.6,.12,.6],height:9,seed:72}))
  s.floor(floorSkin(31,(p,r,n,fine)=>{
    const {edge,id}=hexes(p.mul(.27).add(n.ba.sub(.5).mul(.2))),one=chance(id)
    const slab=blend(vec3(.07,.1,.09),vec3(.26,.31,.26),one.mul(.45).add(fine.g.mul(.5)))
    const moss=rise(.46,.66,n.g.mul(.6).add(fine.g.mul(.34)).add(fall(0,.07,edge).mul(.3)))
    const puddle=rise(.6,.67,sample(p.mul(.044).add(vec2(.3,.1))).r.add(r.mul(.003)))
    // Schlange, die sich in den eigenen Schwanz beißt.
    const a=p.x.atan(p.y),body=r.sub(22.6).sub(sin(a.mul(9)).mul(.55)).abs(),coil=fall(.5,.62,body)
    const scales=sin(a.mul(150)).mul(sin(r.mul(9).add(a.mul(12)))).mul(.5).add(.5)
    const trace=fall(.06,.14,body.sub(.62).abs())
    const breath=sin(clock.mul(.7).add(a.mul(2))).mul(.4).add(.6)
    const base=blend(blend(slab.mul(rise(0,.05,edge).mul(.6).add(.4)),vec3(.09,.17,.05),moss),vec3(.015,.03,.026),puddle)
    return {color:blend(base,vec3(.1,.16,.13).mul(scales.add(.5)),coil.mul(.8)),light:vec3(.3,1,.66).mul(trace).mul(breath).mul(.75).add(vec3(.04,.1,.08).mul(puddle)),shine:puddle.mul(1.2).add(.08)}
  }))
}
