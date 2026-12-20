import * as T from 'three/webgpu'
import { mix as blend, positionGeometry, sin, vec2, vec3 } from 'three/tsl'
import { clock, sample } from '../weather'
import { at, basalt, boulders, type Builder, gate, mix, noise, paint, smooth, tau, turned, wobble, type Site } from './arena-forms'
import { chance, fall, floorSkin, hexes, motes, rim, rise, shaft, stone } from './arena-skin'
import { Mold } from './arena-mold'
import type { Point } from '../geometry'

/** Gewitterkranz: dunkle Wolke mit Wetterleuchten von innen. */
function thunderhead() {
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,fog:false})
  const p=positionGeometry,a=sample(p.xz.mul(.011).add(clock.mul(.004))),b=sample(p.xz.mul(.034).add(p.y.mul(.03)).sub(clock.mul(.009)))
  const body=a.r.mul(.6).add(b.g.mul(.5))
  const beat=sin(clock.mul(1.9).add(p.x.mul(.05))).mul(sin(clock.mul(5.3).add(p.z.mul(.07)))).mul(sin(clock.mul(13.7)))
  const flash=rise(.52,.9,beat).mul(rise(.45,.75,b.r))
  m.colorNode=blend(vec3(.035,.035,.085),vec3(.28,.27,.45),rise(.3,.85,body)).add(vec3(1.5,1.3,3.2).mul(flash)).add(vec3(.24,.16,.4).mul(rim(2)).mul(.5))
  m.opacityNode=fall(.35,.95,rim(1)).mul(rise(.2,.55,body)).mul(.95)
  return m
}

/** Donneramboss: auf der Klippe steht ein Amboss wie ein Haus. Sechs Blitzfänger sind an ihn gekettet. */
export const stormAnvil:Builder=function*(s:Site) {
  const {hard,soft,rng}=s
  s.skin(stone({grain:.19,top:0x7d83a6,cover:.3,shine:.5,gloss:60,edge:0xa99bff,bump:.65}))
  const slate=0x2a2c44,pale=0x62688c,iron=0x3b3f52,copper=0xc77a42,violet=0x9a8bff,glow=0xd8ccff
  const pylons=[.72,1.62,2.5,-.72,-1.62,-2.5]
  const post=(a:number)=>Math.min(...pylons.map(p=>Math.abs(turned(a-p))))
  basalt(hard,{from:33,to:49,size:1.7,
    height:(a,r)=>{
      if(gate(a)<.22 || (Math.cos(a)<-.86 && r<46)) return 0
      const g=smooth(r,33,46)
      return Math.max(.4,(2+9*wobble(a,1.6)*g+noise(r*.8+a*22,a*31)*4*g)*smooth(gate(a),.2,.55)*(.45+.55*smooth(post(a),.06,.2)))
    },
    shade:(a,r)=>paint(slate,pale,noise(a*18,r*.6)),
    heat:()=>rng()<.12?1:0},rng)
  yield
  // Der Amboss: Fuß, Taille, Bahn, Horn.
  const z=-40,body=(_:number,v:number)=>paint(0x1c1e2c,0x565b76,v)
  hard.box([0,1,z],[19,4,11],body,{taper:.88})
  hard.box([0,4,z],[13,2.6,8],body,{taper:.8})
  hard.box([0,7.4,z],[9,5,6],body,{taper:1.08})
  hard.box([0,11.2,z],[13,3,7.4],body,{taper:1.16})
  hard.box([0,14.1,z],[19,3,8.8],(_,v)=>paint(0x343848,0x8088a8,v))
  hard.tube([[9.4,14,z],[13,14.3,z],[17,14.9,z],[21.5,16.2,z]],[[4.2,1.5],[3.4,1.5],[2,1.1],[.15,.1]],(u,v)=>paint(0x343848,0x8f97ba,.3+.6*v),{n:14,steps:4})
  hard.box([-11.4,14.4,z],[4.4,2.2,7],body,{taper:.9})
  // Glühende Schmiedezeichen und ein Werkstück, das nie kalt wird.
  for(let i=0;i<9;i++) {
    const x=(i-4)*1.9
    soft.tube([[x-.5,13.2,z+4.46],[x,14.9,z+4.46],[x+.5,13.2,z+4.46]],[.12],violet,{n:4,heat:1.9})
    soft.tube([[x-.4,14.1,z+4.46],[x+.4,i%2?14.1:14.7,z+4.46]],[.1],violet,{n:4,heat:1.9})
  }
  hard.place([-3,16.1,z],[0,.5,0],1,()=>{
    hard.tube([[-7,0,0],[7,.1,0]],[[.9,.4]],copper,{n:8,up:[0,1,0]})
    soft.blade([[-5.5,.5,0],[2,.6,0],[8.6,.6,0],[12,.7,0]],[1.2,1.4,1.2,.02],.22,[0,1,0],(_,v)=>paint(0xff7a2a,0xffe6b0,v),{heat:(_,v)=>.5+1.6*v})
  })
  for(const k of [-1,1]) {
    hard.lathe([k*13,0,z+4],[[2.6,-1],[2.6,.6],[1.8,.9],[1.5,5.4],[2.3,6],[2.6,7.6],[2.1,7.6],[1.4,6.5]],(_,v)=>paint(slate,iron,v),{n:10,flat:true})
    soft.ball([k*13,7.2,z+4],[1.8,.9,1.8],(u)=>paint(violet,glow,Math.abs(Math.sin(u*20))),{heat:1.8,rough:.4})
    for(let i=0;i<6;i++) {const a=i*tau/6;soft.blade([[k*13+1.5*Math.cos(a),7.2,z+4+1.5*Math.sin(a)],[k*13+1.3*Math.cos(a),9,z+4+1.3*Math.sin(a)],[k*13+.4*Math.cos(a+1),11+rng()*1.6,z+4+.4*Math.sin(a+1)]],[.5,.6,.01],.2,[Math.cos(a),0,Math.sin(a)],(_,v)=>paint(violet,glow,v),{heat:1.3})}
  }
  yield
  // Blitzfänger: Eisenmasten mit Kupferwicklung, jeder an den Amboss gekettet.
  for(const a of pylons) {
    const h=22+4*Math.abs(Math.sin(a*3)),c=at(a,35.5)
    hard.place(c,[0,a,0],1,()=>{
      hard.prism([0,-1,0],3.1,3.4,6,(_,v)=>paint(slate,pale,v),{taper:.86})
      hard.tube([[0,2,0],[0,h*.5,.2],[0,h,0]],[1,.72,.42],(_,v)=>paint(iron,0x7a809e,v),{n:8,flat:true})
      for(let k=0;k<3;k++) hard.blade([[Math.cos(k*tau/3)*.8,2.4,Math.sin(k*tau/3)*.8],[Math.cos(k*tau/3)*3,1.4,Math.sin(k*tau/3)*3],[Math.cos(k*tau/3)*3.6,-.6,Math.sin(k*tau/3)*3.6]],[.5,.55,.4],.3,[0,1,0],iron)
    })
    soft.place(c,[0,a,0],1,()=>{
      for(let k=0;k<7;k++) soft.lathe([0,h*.42+k*.9,0],[[.8,-.2],[1.25,-.1],[1.25,.1],[.8,.2]],copper,{n:12})
      for(const [y,r] of [[h-3,2.3],[h-1.6,1.7],[h-.4,1.1]]) {
        soft.ring([0,y,0],[0,1,0],r,.16,copper,{seg:28,heat:.25})
        for(let k=0;k<4;k++) soft.tube([[0,y,0],[r*Math.cos(k*tau/4),y,r*Math.sin(k*tau/4)]],[.1],iron,{n:4})
      }
      for(let k=0;k<5;k++) {const b=k*tau/5;soft.blade([[.3*Math.cos(b),h,.3*Math.sin(b)],[1.2*Math.cos(b),h+1.5,1.2*Math.sin(b)],[.7*Math.cos(b),h+3.6,.7*Math.sin(b)]],[.2,.3,.01],.1,[Math.cos(b),0,Math.sin(b)],copper)}
      soft.ball([0,h+1.8,0],.75,(u,v)=>paint(violet,glow,Math.abs(Math.sin(u*9+v*8))),{heat:2.2})
    })
    const top=at(a,35.2,h*.72),end:Point=[Math.sign(Math.sin(a))*8.6,13+Math.abs(Math.cos(a)),z+(Math.cos(a)>0?4:0)]
    if(Math.cos(a)<.2) soft.chain(top,end,2.5,.62,paint(iron,0x8a8fae,.4))
    else soft.chain(top,at(a*1.7,36,8),1.8,.62,paint(iron,0x8a8fae,.4))
    yield
  }
  // Riesige verworfene Hämmer stecken im Fels.
  for(const [a,r,tip,l] of [[1.15,38,.5,9],[-1.2,40,-.7,11],[2.05,42,.35,8]]) hard.place(at(a,r,1),[.3,a,tip],1,()=>{
    hard.tube([[0,-1,0],[0,l,0]],[.5,.42],0x4a3430,{n:8})
    hard.box([0,l,0],[5,2.7,2.7],(_,v)=>paint(iron,0x7a809e,v));for(const k of [-1,1]) {hard.box([k*2.7,l,0],[.7,3.2,3.2],copper);soft.ring([k*1.2,l,0],[1,0,0],1.95,.16,violet,{seg:4,heat:1.2})}
  })
  boulders(hard,26,30,34,1.2,slate,pale,rng)
  for(let i=0;i<22;i++) {const a=rng()*tau;if(gate(a)<.3) continue;const l=3+rng()*5;hard.blade([at(a,46,2),at(a,48,2+l*.6),at(a,51,3+l)],[1.6,1.2,.02],.9,at(a,1),paint(slate,pale,rng()))}
  yield
  const cloud=new Mold(false,141)
  cloud.grid(90,16,(u,v,o)=>{
    const a=u*tau,b=v*tau,n=noise(Math.sin(a)*5+9,Math.cos(a)*5+9)+.5*noise(u*31,v*9),w=7+5.5*n
    const r=43+Math.cos(b)*w*1.35;o.set(r*Math.sin(a),37+Math.sin(b)*w*.62+2*Math.sin(a*3),r*Math.cos(a))
  },0xffffff,{},true)
  const ring=cloud.mesh(s.group,thunderhead(),false)
  ring.renderOrder=4
  s.tick(t=>{ring.rotation.y=t*.035})
  const beams=new Mold()
  for(const a of pylons) beams.tube([at(a,35.5,20),at(a,35.5,38)],[.5,2.4],0xffffff,{n:10,open:true,heat:(_,v)=>.4*(1-v*.7)})
  beams.mesh(s.group,shaft(0x9a8bff,1.1,.2),false).renderOrder=2
  s.add(motes(150,(_,r)=>at(r()*tau,6+Math.sqrt(r())*38,r()*22),{color:0x9f92ff,blend:0xe6e0ff,size:.24,power:3.2,drift:[1.5,1.7,1.5],sway:1.9,height:22,seed:91}))
  s.add(motes(150,(_,r)=>at(r()*tau,Math.sqrt(r())*40,r()*24),{color:0x6b7099,blend:0xaeb4d8,size:.13,power:1.1,drift:[4,-9,2],sway:.3,height:24,seed:92}))
  s.floor(floorSkin(35,(p,r,n,fine)=>{
    const {edge,id}=hexes(p.mul(.3).add(n.ba.sub(.5).mul(.12))),one=chance(id),a=p.x.atan(p.y)
    const slab=blend(vec3(.035,.038,.07),vec3(.17,.18,.27),one.mul(.55).add(fine.g.mul(.45))).mul(rise(0,.05,edge).mul(.6).add(.4))
    const wet=rise(.55,.66,sample(p.mul(.051)).r)
    // Kupferbahnen laufen von den Masten in die Mitte und führen Strom.
    const lane=fall(.1,.2,a.mul(6/6.2832).add(.5).fract().sub(.5).abs().mul(r).mul(1.05)).mul(rise(5.4,5.5,r)).mul(fall(24.3,24.5,r))
    const rings=fall(.2,.32,r.sub(24.6).abs()).max(fall(.16,.28,r.sub(5.3).abs())).max(fall(.07,.15,r.sub(13).abs()))
    const metal=lane.max(rings),run=rise(.72,1,sin(r.mul(.42).add(clock.mul(5)).add(a.mul(3).floor().mul(2.1))))
    return {color:blend(blend(slab,slab.mul(.45),wet),vec3(.42,.2,.09).mul(fine.g.add(.4)),metal),
      light:vec3(.62,.5,1.5).mul(metal.mul(run.mul(1.4).add(.16))).add(vec3(.1,.09,.22).mul(fall(0,.035,edge)).mul(rise(.5,.8,n.r))),shine:wet.mul(1.1).add(metal.mul(.6)).add(.1)}
  }))
  void vec2;void mix
}
