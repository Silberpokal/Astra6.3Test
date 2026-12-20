import * as T from 'three/webgpu'
import { atan, cos, mix as blend, sin, vec3 } from 'three/tsl'
import { clock } from '../weather'
import { at, boulders, branches, type Builder, foliage, gate, mix, paint, tau, type Site } from './arena-forms'
import { fall, floorSkin, motes, rise, shaft, stone } from './arena-skin'
import { Mold } from './arena-mold'
import type { Point } from '../geometry'

/** Mooshain: Acht Wurzeln wachsen zu einer Kuppel zusammen. Durch das Auge oben fällt der einzige Lichtstrahl. */
export const rootDome:Builder=function*(s:Site) {
  const {hard,soft,rng}=s
  s.skin(stone({grain:.17,top:0x5f9a34,cover:.92,shine:.05,edge:0xd8ffa0,bump:.75}))
  const bark=0x5a4034,old=0x2d1f22,count=8
  for(let i=0;i<count;i++) {
    const a=(i+.5)*tau/count,j=()=>(rng()-.5)*.09
    const path:Point[]=[at(a-.08,50,-2.5),at(a+j(),43,2.2),at(a+.09+j(),38.5,9.5),at(a+.2+j(),33,18),at(a+.36+j(),24.5,25.5),at(a+.6,15,30.5),at(a+.98,9,31.5),at(a+1.5,8,30.2)]
    hard.tube(path,[3.6,3.1,2.5,2.1,1.75,1.4,1.05,.5],(u,v,p)=>paint(old,bark,.35+.65*Math.abs(Math.sin(u*9+p.y*.35))),
      {n:12,steps:4,rough:.3,profile:t=>1+.14*Math.sin(t*5)})
    // Begleitwurzeln winden sich um die Hauptwurzel.
    for(let k=0;k<3;k++) {
      const turn=rng()*tau,w=2.6+rng()*1.4
      const twin=path.map((p,m):Point=>{const t=turn+m*1.15,q=w*(1-m*.085);return [p[0]+Math.cos(t)*q,p[1]+Math.sin(t)*q*.6,p[2]+Math.sin(t*1.3)*q]})
      soft.tube(twin,[1.1,.95,.8,.7,.55,.42,.3,.1],(u,v)=>paint(old,bark,.2+.7*Math.abs(Math.sin(u*6+v*20))),{n:7,steps:4,rough:.25})
    }
    for(let k=0;k<4;k++) {
      const b=a+(k-1.5)*.15,r=37-rng()*6
      if(gate(b)<.2) continue
      hard.tube([at(a,43,3),at(mix(a,b,.6),40,1.8),at(b,r,.7+rng()*.5),at(b+.05,r-3.4,-.8)],[1.7,1.1,.62,.18],paint(old,bark,rng()),{n:8,steps:4,rough:.25})
    }
    // Leuchtende Hängefrüchte an Ranken.
    for(let k=0;k<5;k++) {
      const t=2.4+rng()*3.4,m=Math.floor(t),p=path[m],q=path[m+1],f=t-m
      const c:Point=[mix(p[0],q[0],f),mix(p[1],q[1],f)-1.4,mix(p[2],q[2],f)],l=2.5+rng()*8
      soft.tube([c,[c[0]+rng()-.5,c[1]-l*.6,c[2]+rng()-.5],[c[0]+rng()-.5,c[1]-l,c[2]+rng()-.5]],[.09,.06,.04],0x4d6b2d,{n:4,steps:4})
      soft.ball([c[0],c[1]-l-.5,c[2]],[.34,.62,.34],(_,v)=>paint(0xfff2a8,0x5dff9c,v),{n:8,heat:2.1})
      for(let z=0;z<4;z++) foliage(soft,[c[0],c[1]-l*z/4,c[2]],[.5,.5,.5],4,.4,0x1d4b2c,0x86c24a,rng)
    }
    yield
  }
  // Verwachsener Kranz um das Auge der Kuppel.
  for(let k=0;k<5;k++) soft.tube(Array.from({length:17},(_,i):Point=>{
    const a=i*tau/16+k,w=1.1*Math.sin(i*tau/16*5+k*1.3)
    return at(a,8.6+w+k*.25,31+Math.cos(i*tau/16*5+k*1.3))
  }),[.75-.06*k],paint(old,bark,k/5),{n:7,steps:3,open:true,rough:.2})
  yield
  // Laubdach über den Wurzeln, außen aufgehellt.
  for(let i=0;i<44;i++) {
    const a=i*2.4+rng(),r=11+31*((i+.5)/44)**.7,h=37.5-.0148*r*r+rng()*2
    foliage(soft,at(a,r,h),[6.2,2.6,6.2],170,.95,0x0f3d2c,paint(0x77b63a,0xc9e15a,rng()),rng)
    if(i%5===4) yield
  }
  // Thron aus einem geborstenen Stamm, dahinter der alte Baumgeist im Holz.
  hard.lathe(at(Math.PI,39),[[6.2,-1],[5.4,1],[4.3,4],[3.9,8],[4.4,10.5],[3.4,10.9],[2.6,8.6],[0,7.6]],(u,v)=>paint(old,bark,.5+.5*Math.sin(u*tau*7+v*5)),{n:26,rough:0})
  for(let i=0;i<11;i++) {
    const t=i/10-.5
    hard.blade([at(Math.PI+t*.26,39.5,6),at(Math.PI+t*.36,41,14+7*Math.cos(t*2.6)),at(Math.PI+t*.5,39,18+9*Math.cos(t*2.6))],[1.1,.8,.02],.45,[0,0,1],(_,v)=>paint(bark,0xc9a36a,v))
  }
  // Höhlung im Stamm: Hier schlief der Hüter, das Moos glimmt noch.
  soft.ball([0,4,-35.9],[2.3,3.4,1.2],(_,v)=>paint(0x1c6a3a,0x03100a,Math.abs(v-.4)*2.4),{n:18,heat:.6})
  for(let i=0;i<15;i++) {
    const a=i*tau/15
    soft.tube([[2.2*Math.sin(a),4+3.3*Math.cos(a),-35],[2.6*Math.sin(a+.35),4+3.8*Math.cos(a+.35),-34.6],[3.1*Math.sin(a+.8),4+4.6*Math.cos(a+.8),-35.6]],[.5,.42,.1],paint(old,bark,rng()),{n:6,steps:3,rough:.2})
  }
  yield
  // Bannsteine: Schrift glimmt, wo der Hüter atmet.
  for(let i=0;i<13;i++) {
    const a=(i+1)*tau/14,h=2.6+rng()*2.1
    const lean:Point=[(rng()-.5)*.2,a+Math.PI,(rng()-.5)*.22]
    hard.place(at(a,29.3,0),lean,1,()=>{
      hard.rock([0,0,0],[1.3,.5,1],0x55604f)
      hard.box([0,h/2-.4,0],[1.5,h+.8,.8],paint(0x5d6a64,0x8d9a88,rng()),{taper:.74})
    })
    soft.place(at(a,29.3,0),lean,1,()=>{
      for(let k=0;k<4;k++) {
        const y=h*.24+k*h*.17
        soft.tube([[-.3,y,.47-k*.014],[(rng()-.5)*.3,y+.2,.47-k*.014],[.3,y+(rng()-.5)*.25,.47-k*.014]],[.045],0x9dffb4,{n:4,heat:2})
      }
    })
  }
  // Pilze, Farne, Findlinge.
  for(let i=0;i<46;i++) {
    const a=rng()*tau,r=28.5+rng()*17
    if(gate(a)<.28) continue
    if(i%2) {
      const w=.5+rng()**2*2.6,h=w*(.9+rng()*.8),[x,,z]=at(a,r)
      soft.tube([[x,-.3,z],[x+.1*w,h*.5,z],[x,h,z]],[w*.17,w*.12,w*.14],0xe9dcc0,{n:8})
      soft.lathe([x,h-.05*w,z],[[0,.48*w],[.3*w,.43*w],[.72*w,.22*w],[w,0],[.96*w,-.08*w],[.1*w,.02*w]],(u,v)=>paint(0xc9432f,0xffb05c,v>.75?1:.25*Math.sin(u*40)),{n:14,heat:(_,v)=>v>.7?.5:.05})
    } else for(let k=0;k<9;k++) {
      const b=k*tau/9+rng(),l=1.3+rng()*1.2,[x,,z]=at(a,r)
      soft.blade([[x,0,z],[x+Math.cos(b)*l*.55,l*.75,z+Math.sin(b)*l*.55],[x+Math.cos(b)*l*1.15,l*.55,z+Math.sin(b)*l*1.15]],[.06,.32,.01],.03,[0,1,0],(_,v)=>paint(0x1f5a30,0xa6d850,v))
    }
  }
  boulders(hard,30,30,46,1.5,0x4c5a4e,0x7a8672,rng)
  // Zwei junge Bäume rahmen den Eingang.
  for(const k of [-1,1]) branches(soft,at(k*.34,40),new T.Vector3(-k*.12,1,-.1),6,.75,3,()=>paint(old,bark,.6),rng,{},p=>
    foliage(soft,p,[2,1.4,2],46,.5,0x1c5331,0xa8d64e,rng))
  yield
  const ray=shaft(0xcfffa0,.5)
  const beams=new Mold()
  for(let i=0;i<7;i++) {
    const a=i*tau/7,w=1.3+rng()*1.6,top=at(a,4.6,32),low=at(a+.4,5+rng()*8,.2)
    beams.tube([top,low],[w*.6,w*1.5],0xffffff,{n:10,open:true,heat:(_,v)=>.05+.2*Math.sin(Math.PI*Math.min(1,v*1.06))})
  }
  beams.mesh(s.group,ray,false).renderOrder=2
  s.add(motes(150,(_,r)=>at(r()*tau,Math.sqrt(r())*34,r()*14),{color:0xd9ff8a,blend:0x6dffb0,size:.34,power:2.6,drift:[.6,.12,.6],height:14,seed:3}))
  s.add(motes(70,(_,r)=>at(r()*tau,Math.sqrt(r())*30,r()*30),{color:0x9ccf45,blend:0xe6d64a,size:.3,drift:[1,-.8,1],sway:1.6,height:30,leaf:true,seed:8}))
  s.floor(floorSkin(43,(p,r,n,fine)=>{
    const a=atan(p.x,p.y),moss=blend(vec3(.026,.075,.022),vec3(.17,.3,.05),n.r.mul(.7).add(fine.g.mul(.4)))
    // Wurzeladern laufen spiralig zur Mitte und tragen das Licht des Hüters.
    const twist=a.mul(8/tau).add(r.mul(.028)).add(n.r.sub(.5).mul(.34)).fract().sub(.5).abs()
    const vein=fall(.02,.075,twist.mul(r.mul(.09).add(.35))).mul(rise(5,9,r)).mul(fall(25,28,r))
    const ring=fall(.1,.24,r.sub(24.6).abs()).max(fall(.07,.18,r.sub(6.2).abs()))
    const dots=fall(.12,.3,a.mul(30/tau).fract().sub(.5).abs().mul(5).add(r.sub(23.5).abs()))
    const wood=vec3(.12,.07,.045).mul(fine.g.add(.4))
    const beat=sin(clock.mul(1.1).sub(r.mul(.3))).mul(.35).add(.75)
    return {color:blend(moss,wood,vein.max(ring.mul(.7))).mul(cos(r.mul(.1)).mul(.2).add(.9)),
      light:vec3(.2,1,.42).mul(vein.mul(fine.g).mul(.5).add(ring.mul(.9)).add(dots)).mul(beat).mul(.75)}
  }))
}
