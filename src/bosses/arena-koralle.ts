import * as T from 'three/webgpu'
import { attribute, mix as blend, sin, vec2, vec3 } from 'three/tsl'
import { clock, sample } from '../weather'
import { at, boulders, branches, type Builder, gate, mix, noise, paint, smooth, tau, type Site, flowing } from './arena-forms'
import { fall, floorSkin, motes, rise, rim, shaft, stone } from './arena-skin'
import { Mold } from './arena-mold'
import type { Point } from '../geometry'

/** Stehendes Meer: durchscheinende Wand mit Lichtnetz, Gischtkrone und fallenden Schleiern. */
function standingSea() {
  const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide,transparent:true,depthWrite:false})
  const f=attribute<'vec3'>('flow','vec3'),at=vec2(f.x,f.y)
  const warp=sample(at.mul(.03).add(clock.mul(.011))).ba.sub(.5).mul(.2)
  const a=sample(at.mul(vec2(.05,.026)).add(warp).add(vec2(0,clock.mul(.035)))),b=sample(at.mul(vec2(.11,.04)).sub(warp).add(vec2(0,clock.mul(.075))))
  const net=rise(.5,.78,a.g.mul(.6).add(b.g.mul(.46))),high=f.z
  const deep=blend(vec3(.004,.075,.13),vec3(.02,.42,.47),high.mul(.8).add(a.r.mul(.3)))
  const foam=rise(.78,1,high.add(b.r.sub(.5).mul(.5))).max(fall(.015,.09,high.add(b.g.sub(.5).mul(.05))))
  m.colorNode=blend(deep.add(vec3(.16,.72,.7).mul(net.mul(high.mul(.6).add(.35)))),vec3(1.25,1.35,1.3),foam.mul(.9)).add(vec3(.1,.6,.62).mul(rim(2)).mul(.7))
  m.opacityNode=net.mul(.16).add(.8).add(foam).saturate()
  return m
}

/** Korallentor: Das Meer steht zu beiden Seiten wie eine Mauer, dazwischen wächst ein Tor aus lebender Koralle. */
export const coralGate:Builder=function*(s:Site) {
  const {hard,soft,rng}=s
  const skin=stone({grain:.22,top:0xffd9c0,cover:.22,shine:.35,gloss:60,edge:0xffb0c0,bump:.7,vary:.75})
  s.skin(skin)
  const pink=0xe84a72,rose=0xff9a9f,ivory=0xffeeda,violet=0x8c3f9c,orange=0xff8a3c,teal=0x2fb8a8,sand=0xe8c49a
  const sea=standingSea(),fish:{mesh:T.Object3D,side:number,a:number,y:number,v:number,r:number}[]=[]
  for(const k of [-1,1]) {
    const height=(u:number)=>23*Math.sin(Math.PI*Math.min(1,Math.max(0,u*1.02)))**.42*(.86+.28*noise(u*5,k+3))
    const wall=s.add(new T.Mesh(flowing(60,16,(u,v)=>{
      const a=k*mix(.4,2.48,u),h=height(u),lean=smooth(v,.62,1)
      const r=39.5+2.2*noise(u*8,v*3)+4.5*(1-v)**2-lean*4.2*(.6+.6*noise(u*13,2))
      return [...at(a,r,-.4+h*v-lean*lean*1.8),a*40,v*h,v]
    }),sea))
    wall.renderOrder=1
    // Dunkle Tiefe hinter der Wand, davor Schwärme.
    for(let i=0;i<9;i++) {
      const m=new Mold(false,120+i),big=i===0
      const l=big?9:1.1+rng()*1.3
      m.tube([[0,0,l*.5],[0,0,l*.3],[0,0,0],[0,0,-l*.3],[0,0,-l*.46]],[[.02*l,.03*l],[.11*l,.15*l],[.15*l,.2*l],[.07*l,.1*l],[.015*l,.04*l]],big?0x0c3a4c:paint(orange,0xffe19a,rng()),{n:10,steps:3,heat:big?0:.35})
      for(const q of [-1,1]) {m.blade([[0,0,-l*.42],[0,q*l*.13,-l*.56],[0,q*l*.24,-l*.64]],[.07*l,.09*l,.01],.03*l,[1,0,0],big?0x0c3a4c:pink);m.blade([[q*.1*l,0,l*.12],[q*.28*l,-.05*l,0],[q*.42*l,-.04*l,-l*.14]],[.06*l,.08*l,.01],.02*l,[0,1,0],big?0x0f4a5c:rose)}
      const mesh=m.mesh(s.group,skin,false)
      fish.push({mesh,side:k,a:rng()*2,y:big?11:4+rng()*13,v:(big?.03:.05+rng()*.06)*(rng()<.5?-1:1),r:big?37.5:36.4+rng()*1.8})
    }
  }
  s.tick(t=>{for(const f of fish) {
    const u=.5+.5*Math.sin(f.a*3+t*f.v*2),a=f.side*mix(.62,2.2,u),dir=Math.sign(Math.cos(f.a*3+t*f.v*2)*f.v)*f.side
    f.mesh.position.set(...at(a,f.r,f.y+.7*Math.sin(t*.8+f.a*5)))
    f.mesh.rotation.y=a+dir*Math.PI/2+.16*Math.sin(t*5+f.a*9)
  }})
  yield
  // Das Tor: zwei Stämme neigen sich und verflechten ihre Kronen.
  for(const k of [-1,1]) {
    const trunk:Point[]=[[k*16,-1.5,-37],[k*14.8,5,-37.6],[k*14,11,-38],[k*10.8,17,-38],[k*5.2,21,-38],[-k*1.4,22.2,-38.2],[-k*6.6,20,-38.6]]
    hard.tube(trunk,[3.6,2.9,2.5,2.1,1.6,1.1,.3],(u,v)=>paint(violet,pink,v*1.1+.3*Math.sin(u*25+v*30)),{n:14,steps:4,rough:.3})
    for(let i=1;i<6;i++) for(let j=0;j<3;j++) {
      const p=trunk[i],b=rng()*tau
      branches(i<3?hard:soft,[p[0],p[1],p[2]],new T.Vector3(Math.cos(b)+k*.2,.75,Math.sin(b)*.8),3.6+rng()*2.4,.9-.08*i,2,d=>(_,v)=>paint(paint(rose,pink,d/2),ivory,(1-v*.6)*(d===0?.4+.6*v:.06)),rng,{spread:.8,split:3,rise:.2,bend:.26},q=>{
        soft.ball(q,.34+rng()*.2,ivory,{n:7,heat:.7})
      })
    }
    yield
  }
  soft.ring([0,11.5,-38.3],[0,0,1],5.4,.5,0xffc9a0,{seg:60,rough:.4})
  soft.ball([0,11.5,-38.4],[1.5,1.5,1.5],(u,v)=>paint(0xfff4ea,0xffb8d8,.5+.5*Math.sin(v*8+u*5)),{n:20,heat:1.1})
  for(let i=0;i<10;i++) {const a=i*tau/10;soft.tube([[5*Math.sin(a),11.5+5*Math.cos(a),-38.3],[3*Math.sin(a+.3),11.5+3*Math.cos(a+.3),-38.2],[1.6*Math.sin(a+.5),11.5+1.6*Math.cos(a+.5),-38.3]],[.22,.14,.04],ivory,{n:5,steps:3})}
  // Rippen eines Wals bilden den Gang im Süden.
  for(let i=0;i<6;i++) {
    const z=29+i*3.4,h=10.5-i*.7
    for(const k of [-1,1]) hard.tube([[k*5.4,-1,z],[k*(7.2-i*.15),h*.45,z+.5],[k*5.4,h*.85,z+1],[k*1.3,h,z+1.3]],[.55,.5,.4,.16],(_,v)=>paint(0xcdb094,ivory,.4+v*.6),{n:8,steps:4})
    soft.ball([0,h+.3,z+1.3],[.9,.8,1.15],ivory,{n:10,rough:.3})
    soft.blade([[0,h+.7,z+1.3],[0,h+1.8,z+1.8],[0,h+2.8,z+2.8]],[.3,.22,.02],.14,[1,0,0],ivory)
  }
  yield
  // Riff am Rand: Hirn-, Fächer-, Röhren- und Tischkorallen, jede anders.
  for(let i=0;i<64;i++) {
    const a=rng()*tau,r=29+rng()*7.5
    if(gate(a)<.28 || Math.cos(a)<-.93) continue
    const [x,,z]=at(a,r),w=.8+rng()**2*2.6,kind=i%6,m=w>1.5?hard:soft,c=[pink,orange,violet,teal,rose][Math.floor(rng()*5)]
    if(kind===0) m.ball([x,w*.25,z],[w,w*.8,w],(u,v)=>paint(paint(c,0x2a1030,.5),paint(c,ivory,.5),.5+.5*Math.sin(u*44+Math.sin(v*21)*2.4)),{n:22,rough:.12})
    else if(kind===1) {
      // Fächer aus verzweigten Adern in einer Ebene.
      const t=a+(rng()-.5),d=at(t+Math.PI/2,1)
      for(let k=0;k<9;k++) {const b=(k-4)*.26,l=w*(2-Math.abs(k-4)*.13);soft.tube([[x,-.2,z],[x+d[0]*Math.sin(b)*l*.5,Math.cos(b)*l*.55,z+d[2]*Math.sin(b)*l*.5],[x+d[0]*Math.sin(b*1.3)*l,Math.cos(b*1.3)*l,z+d[2]*Math.sin(b*1.3)*l]],[.12,.08,.03],paint(c,ivory,.2),{n:5,steps:3,heat:.12})}
      for(let k=1;k<7;k++) {const l=w*.3*k;soft.tube(Array.from({length:9},(_,j):Point=>{const b=(j-4)*.3;return [x+d[0]*Math.sin(b)*l,Math.cos(b)*l,z+d[2]*Math.sin(b)*l]}),[.045],paint(c,ivory,.35),{n:4,heat:.15})}
    } else if(kind===2) for(let k=0;k<7;k++) {
      const b=k*2.4,q=w*.3*Math.sqrt(k),h=w*(.9+rng()*1.3)
      m.lathe([x+q*Math.cos(b),-.2,z+q*Math.sin(b)],[[w*.1,0],[w*.15,h*.5],[w*.2,h],[w*.14,h],[w*.1,h*.6]],(_,v)=>paint(violet,v>.7?0xffd9f0:c,v),{n:9,heat:(_,v)=>v>.7?.5:0})
    } else if(kind===3) {m.tube([[x,-.3,z],[x,w*.7,z]],[w*.3,w*.24],violet,{n:8});m.lathe([x,w*.7,z],[[0,-.05],[w*.9,.1*w],[w*1.5,.24*w],[w*1.5,.32*w],[w*.7,.24*w],[0,.2*w]],(u,v)=>paint(c,ivory,.4+.3*Math.sin(u*40+v*9)),{n:18,rough:.2})}
    else if(kind===4) branches(soft,[x,-.2,z],new T.Vector3(0,1,0),w*1.1,w*.2,2,()=>(_,v)=>paint(c,ivory,v*.5),rng,{spread:.8,rise:.25},p=>soft.ball(p,.1*w,ivory,{n:6,heat:.6}))
    else for(let k=0;k<16;k++) {const b=k*2.4,q=w*.32*Math.sqrt(k/16),l=w*(.6+.3*rng());soft.tube([[x+q*Math.cos(b),0,z+q*Math.sin(b)],[x+q*1.7*Math.cos(b),l*.7,z+q*1.7*Math.sin(b)],[x+q*2.8*Math.cos(b+.3),l,z+q*2.8*Math.sin(b+.3)]],[.09,.07,.05],(_,v)=>paint(teal,0xe8ff9a,v),{n:5,steps:2,heat:(_,v)=>v*.6})}
  }
  yield
  // Mördermuschel mit Perle.
  const [cx,,cz]=at(-2.35,31)
  for(const k of [-1,1]) hard.place([cx,1,cz],[k*.62-.25,-2.35+Math.PI,0],1,()=>hard.grid(40,8,(u,v,o)=>{const a=(u-.5)*2.9,q=4.2*v*(1+.07*Math.sin(u*tau*6));o.set(q*Math.sin(a)*1.15,k*(1.35*Math.sin(v*Math.PI*.5)-.1)*(1+.1*Math.sin(u*tau*6)),q*Math.cos(a))},(u,v)=>paint(violet,paint(ivory,rose,.5+.5*Math.sin(u*tau*6)),v)))
  soft.ball([cx+Math.sin(-2.35+Math.PI)*1.5,1.6,cz+Math.cos(-2.35+Math.PI)*1.5],.95,0xfff0f6,{heat:1.4,n:18})
  for(let i=0;i<16;i++) {
    const a=rng()*tau,r=28.5+rng()*4
    if(gate(a)<.3) continue
    const [x,,z]=at(a,r),w=.3+rng()*.5
    soft.tube(Array.from({length:26},(_,j):Point=>{const t=j*.5,q=w*.16*(26-j)/6;return [x+q*Math.cos(t),w*.3+j*w*.05,z+q*Math.sin(t)]}),Array.from({length:26},(_,j)=>w*.4*(1-j/26)),(u,v)=>paint(ivory,orange,.5+.5*Math.sin(v*60)),{n:7})
  }
  boulders(hard,26,30,46,1.7,0x7a4656,sand,rng)
  yield
  const rays=new Mold()
  for(let i=0;i<9;i++) {const a=mix(.5,tau-.5,i/8),w=.8+rng()*1.8;rays.tube([at(a,35,26),at(a+.15,17+rng()*8,0)],[w,w*2.2],0xffffff,{n:10,open:true,heat:.16})}
  rays.mesh(s.group,shaft(0x8ffff0,.55),false).renderOrder=2
  s.add(motes(190,(_,r)=>{const a=(r()<.5?-1:1)*mix(.4,2.5,r());return at(a,34+r()*4,r()*24)},{color:0xffffff,blend:0x9ffff0,size:.34,power:1.1,drift:[.8,-3.6,.8],sway:.9,height:24,seed:81}))
  s.add(motes(110,(_,r)=>at(r()*tau,Math.sqrt(r())*34,r()*18),{color:0xbffff4,blend:0xffd0e0,size:.22,power:1.7,drift:[.4,.9,.4],height:18,seed:82}))
  s.floor(floorSkin(45,(p,r,n,fine)=>{
    const ripple=sin(p.x.mul(1.6).add(p.y.mul(3.2)).add(n.r.mul(9)).add(sin(p.x.mul(.3)).mul(2))).mul(.5).add(.5)
    const bed=blend(vec3(.56,.35,.24),vec3(.98,.76,.54),ripple.mul(.5).add(fine.g.mul(.5)))
    const wet=rise(27,38,r.add(n.r.mul(6)))
    const t=clock.mul(.035),net=sample(p.mul(.075).add(vec2(t,t.mul(.6)))).g.mul(sample(p.mul(.097).sub(vec2(t.mul(.7),t))).g)
    const a=p.x.atan(p.y),shell=fall(.06,.2,r.sub(sin(a.mul(12)).abs().mul(1.7).add(22)).abs()),fan=fall(.02,.07,sin(a.mul(12)).abs()).mul(rise(8,9,r)).mul(fall(21.6,22,r))
    const pearl=fall(.1,.22,r.sub(7.6).abs())
    return {color:blend(bed,vec3(.1,.24,.24),wet.mul(.75)).mul(blend(vec3(1),vec3(.9,.42,.42),shell.max(pearl).max(fan.mul(.45)))),
      light:vec3(.25,.8,.75).mul(rise(.34,.58,net)).mul(.55).add(vec3(1,.34,.4).mul(shell.max(pearl)).mul(.45)),shine:wet.mul(.7)}
  }))
}
