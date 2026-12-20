import * as T from 'three/webgpu'
import { atan, mix as blend, positionGeometry, positionLocal, sin, vec2, vec3 } from 'three/tsl'
import { clock, sample, windAt } from '../weather'
import { at, type Builder, gate, mix, paint, smooth, tau, type Site } from './arena-forms'
import { chance, fall, floorSkin, motes, rise, shaft, stone } from './arena-skin'
import { Mold } from './arena-mold'
import type { Point } from '../geometry'

/** Goldthron: ein runder Dreschplatz, über dem eine Riesenmühle steht. Mannshoch war gestern: Der Weizen ist haushoch. */
export const threshing:Builder=function*(s:Site) {
  const {hard,soft,rng}=s
  const skin=stone({grain:.24,top:0xe6b84a,cover:.28,shine:.06,edge:0xffd27a,bump:.6})
  s.skin(skin)
  const straw=0xe0a436,pale=0xffe19a,wood=0x6b4128,dark=0x3a2320,red=0xb5301f,plaster=0xf1dcb2
  const sheaf=(m:Mold,c:Point,h:number,turn=0,tip=0)=>m.place(c,[tip,turn,tip*.4],h,()=>{
    for(let i=0;i<13;i++) {
      const a=i*2.4,r=.07+.2*Math.sqrt(i/13)
      m.tube([[r*1.5*Math.cos(a),0,r*1.5*Math.sin(a)],[r*.7*Math.cos(a),.48,r*.7*Math.sin(a)],[r*1.25*Math.cos(a),.82,r*1.25*Math.sin(a)]],[.085,.07,.05],paint(straw,0x9c6a22,rng()),{n:4,steps:2})
      m.tube([[r*1.25*Math.cos(a),.8,r*1.25*Math.sin(a)],[r*1.7*Math.cos(a),.98,r*1.7*Math.sin(a)],[r*2.2*Math.cos(a),1.04+.1*rng(),r*2.2*Math.sin(a)]],[.045,.075,.01],paint(pale,straw,rng()),{n:4,steps:2})
    }
    m.ring([0,.48,0],[0,1,0],.2,.04,red,{seg:14})
  })
  // Riesenmühle: achteckiger Turm, Galerie, Haube aus Stroh.
  const mx=0,mz=-41.5
  hard.prism([mx,-1,mz],8.2,4.6,8,(_,v)=>paint(0x6f6258,0x9c8a74,v),{taper:.9,twist:tau/16})
  hard.prism([mx,3.4,mz],6.5,23,8,(u,v)=>paint(plaster,0xb98b58,.25*(1-v)+.2*Math.abs(Math.sin(u*31))),{taper:.6,twist:tau/16})
  for(let j=0;j<6;j++) {
    const y=4+j*4.3,r=6.62-j*.49
    for(let i=0;i<8;i++) {
      const a=(i+.5)*tau/8,b=a+tau/8,p=(t:number,h:number,q=r):Point=>[mx+q*Math.sin(t),h,mz+q*Math.cos(t)]
      soft.tube([p(a,y),p(b,y)],[.24],wood,{n:4})
      soft.tube([p(a,y),p(a,y+4.3,r-.49)],[.3],wood,{n:4})
      if((i+j)%2) soft.tube([p(a,y),p(b,y+4.3,r-.49)],[.17],wood,{n:4})
      else if(j<5) {const c=p(a+tau/16,y+2.1,(r-.2)*.95);soft.place(c,[0,a+tau/16,0],1,()=>{soft.box([0,0,0],[1.3,1.7,.3],dark);soft.box([0,0,.1],[1,1.4,.26],0xffb347,{heat:1.1})})}
    }
  }
  hard.lathe([mx,8.2,mz],[[5.5,0],[8.8,.3],[8.8,.65],[5.5,.7]],wood,{n:24})
  for(let i=0;i<24;i++) {const a=i*tau/24;soft.tube([[mx+8.6*Math.cos(a),8.7,mz+8.6*Math.sin(a)],[mx+8.6*Math.cos(a),10.1,mz+8.6*Math.sin(a)]],[.09],dark,{n:4})
    if(i%3===0) soft.tube([[mx+8.2*Math.cos(a),8.4,mz+8.2*Math.sin(a)],[mx+6*Math.cos(a),5,mz+6*Math.sin(a)]],[.24],wood,{n:5})}
  soft.ring([mx,10.1,mz],[0,1,0],8.6,.12,dark,{seg:40})
  hard.lathe([mx,26,mz],[[4.9,-.5],[5.1,.1],[4.7,1.7],[3.5,4.2],[1.5,6],[.25,6.8],[.15,9],[0,9.1]],(u,v)=>paint(straw,0x8f5f22,Math.abs(Math.sin(u*40+v*6))*.6),{n:22})
  yield
  // Flügel mit geflicktem Segel; sie kommen nur langsam in Gang.
  const sail=new Mold(false,9)
  sail.tube([[0,0,-3],[0,0,2.2]],[.75,.6],wood,{n:10})
  sail.ball([0,0,2.4],[1,1,.7],0xc9853a,{n:12})
  for(let k=0;k<4;k++) sail.place([0,0,1.2],[0,0,k*tau/4],1,()=>{
    sail.tube([[0,0,0],[0,18.5,0]],[.42,.16],wood,{n:6})
    for(let j=0;j<12;j++) sail.tube([[-.5,3.4+j*1.28,.05],[3.6,3.4+j*1.28,-.5]],[.1,.07],wood,{n:4})
    for(const x of [1.5,3.5]) sail.tube([[x,3.2,-.12*x],[x,17.8,-.12*x]],[.08],wood,{n:4})
    sail.grid(6,16,(u,v,o)=>{const tear=Math.max(0,Math.sin(v*26+k*2)-.72)*u*3;o.set(.2+3.3*u-tear,3.4+14.2*v,.35*Math.sin(u*Math.PI)-.12*u*3.4+.12)},
      (u,v)=>paint(0xf7e3b4,Math.floor(v*5+k)%4===0?red:0xd9b77a,.35+.3*Math.sin(v*40+u*9)))
  })
  const pivot=new T.Group()
  pivot.position.set(mx,24.6,mz+6.8)
  sail.mesh(pivot,skin)
  s.add(pivot)
  s.tick((_,dt)=>{pivot.rotation.z-=dt*.22})
  yield
  // Der Thron: Pflugscharen und Sensen im Fächer, Garben als Lehnen.
  const back=-30.5
  hard.lathe([0,0,back],[[5.6,-1],[5.4,.6],[4.6,.75],[4.5,1.6],[3.7,1.7],[3.6,2.7],[0,2.8]],(u,v)=>paint(0x8c6a44,0xc79a5c,v),{n:9,flat:true})
  for(let i=0;i<15;i++) {
    const t=i/14*2-1,a=t*1.22,l=8.4+3.6*Math.cos(t*1.5),o:Point=[Math.sin(a)*1.6,3.1,back-2.2]
    const q=(k:number,z=0):Point=>[o[0]+Math.sin(a)*k,o[1]+Math.cos(a)*k,o[2]+z]
    if(i%2) hard.blade([q(0),q(l*.6,-.4),q(l*.92,-.1),[q(l)[0]+Math.sign(t||1)*1.7,q(l)[1]-.5,q(l)[2]+.6]],[.4,.6,.9,.02],.16,[0,0,1],(_,v)=>paint(0x8a6a3a,0xffe6a8,v),{heat:(_,v)=>.22*v})
    else {hard.tube([q(0),q(l*1.08,-.5)],[.2,.15],wood,{n:6});sheaf(soft,q(l*.98,-.5),2.2,rng()*6,0)}
  }
  soft.ring([0,8.2,back-2],[0,0,1],2.1,.3,0xffc543,{seg:36,heat:.5})
  for(let i=0;i<16;i++) {const a=i*tau/16;soft.blade([[2.2*Math.sin(a),8.2+2.2*Math.cos(a),back-2],[2.9*Math.sin(a),8.2+2.9*Math.cos(a),back-1.9],[(i%2?3.4:4)*Math.sin(a),8.2+(i%2?3.4:4)*Math.cos(a),back-2]],[.3,.26,.01],.1,[0,0,1],0xffd56a,{heat:.5})}
  for(const k of [-1,1]) for(let i=0;i<3;i++) sheaf(hard,[k*(3.4+i*.8),1.4-i*.6,back+1.2-i*1.2],3.6-.4*i,i,-.1)
  yield
  // Pfostenkranz mit Strohseil und Papierstreifen.
  const posts:number[]=[]
  for(let i=0;i<12;i++) {
    const a=(i+.5)*tau/12
    posts.push(a)
    if(Math.cos(a)<-.9) continue
    hard.tube([at(a,29,-1),at(a,29,7.2)],[.5,.4],wood,{n:9})
    hard.lathe(at(a,29,0),[[.95,-1],[.95,.5],[.6,.8]],0x8c7a68,{n:8,flat:true})
    soft.lathe(at(a,29,7.1),[[.4,0],[.75,.15],[.85,.5],[.1,1.3],[0,1.35]],straw,{n:10})
    soft.ring(at(a,29,6.1),[0,1,0],.5,.15,red,{seg:14})
  }
  for(let i=0;i<12;i++) {
    const a=posts[i],b=a+tau/12
    if(gate((a+b)/2)<.1 || Math.cos(a)<-.9 || Math.cos(b)<-.9) continue
    const rope=(t:number,tw:number):Point=>{const q=at(mix(a,b,t),29/Math.cos((t-.5)*tau/12)*Math.cos(tau/24),6.2-1.7*4*t*(1-t));return [q[0]+.17*Math.cos(tw),q[1]+.17*Math.sin(tw),q[2]+.17*Math.sin(tw)]}
    for(let k=0;k<2;k++) soft.tube(Array.from({length:21},(_,j)=>rope(j/20,j*1.5+k*Math.PI)),[.1,...Array.from({length:19},(_,j)=>.17+.12*Math.sin((j+1)/20*Math.PI)),.1],paint(straw,pale,k*.5),{n:5})
    for(const t of [.22,.5,.78]) {
      const c=rope(t,0),d=at(mix(a,b,t)+tau/4,1);let x=0,y=c[1]-.3
      for(let k=0;k<4;k++) {const w=.42,n=x+(k%2?-.3:.3);soft.quad([c[0]+d[0]*(x-w/2),y,c[2]+d[2]*(x-w/2)],[c[0]+d[0]*(x+w/2),y,c[2]+d[2]*(x+w/2)],[c[0]+d[0]*(n+w/2),y-.55,c[2]+d[2]*(n+w/2)],[c[0]+d[0]*(n-w/2),y-.55,c[2]+d[2]*(n-w/2)],0xfff6e0,{heat:.12});x=n;y-=.5}
    }
  }
  yield
  // Garben, Strohrollen, ein umgestürzter Wagen.
  for(let i=0;i<34;i++) {
    const a=rng()*tau,r=31+rng()*5
    if(gate(a)<.26 || Math.cos(a)<-.86) continue
    if(i%5===0) hard.place(at(a,r,1.5),[0,rng()*tau,0],1,()=>{
      hard.tube([[-1.2,0,0],[1.2,0,0]],[1.6],(u)=>paint(straw,0x8f5f22,.5+.5*Math.sin(u*60)),{n:18})
      for(const x of [-1.23,1.23]) soft.grid(60,1,(u,v,o)=>{const q=.1+1.45*u+.1*v,t=u*tau*5;o.set(x,q*Math.cos(t),q*Math.sin(t))},(_,v)=>v?pale:0x8f5f22)
    })
    else sheaf(hard,at(a,r),2.1+rng()*1.3,rng()*6,(rng()-.5)*.24)
  }
  hard.place(at(1.35,33,1.4),[0,.6,.42],1,()=>{
    hard.box([0,0,0],[5.2,.3,2.6],wood)
    for(const k of [-1,1]) {hard.box([0,.8,k*1.3],[5.2,1.3,.16],paint(wood,red,.4));soft.ring([k*1.6,-.5,1.6],[0,0,1],1.25,.15,dark,{seg:24});soft.ring([k*1.6,-.5,-1.6],[0,0,1],1.25,.15,dark,{seg:24})
      for(let j=0;j<8;j++) {const a=j*tau/8;for(const z of [-1.6,1.6]) soft.tube([[k*1.6,-.5,z],[k*1.6+1.2*Math.cos(a),-.5+1.2*Math.sin(a),z]],[.07],wood,{n:4})}}
    for(let j=0;j<5;j++) sheaf(soft,[-2+j*.9,.2,(rng()-.5)],2.4,j,.5)
  })
  yield
  // Haushoher Weizen als Wand um den Platz, er wiegt sich im Wind.
  const wheat=new Mold(false,61)
  for(let i=0;i<430;i++) {
    const a=rng()*tau,r=36.5+12*Math.sqrt(rng())
    if(gate(a)<.2 || (Math.cos(a)<-.78 && r<47)) continue
    const h=6+rng()*5.5,lean=(rng()-.5)*1.6,[x,,z]=at(a,r),tw=rng()*tau
    const c=(t:number):Point=>[x+lean*t*t,h*t,z+lean*.6*t*t]
    wheat.tube([c(0),c(.5),c(.86)],[.11,.09,.06],(_,v)=>paint(0x7d7a24,straw,v),{n:4,steps:1,open:true})
    for(let j=0;j<9;j++) {
      const y=.8+j*.026,q=c(y),b=tw+j*2.5,w=.34*(1-j*.05)
      wheat.blade([q,[q[0]+Math.cos(b)*w,q[1]+.34,q[2]+Math.sin(b)*w],[q[0]+Math.cos(b)*w*.9,q[1]+1.15,q[2]+Math.sin(b)*w*.9]],[.05,.2,.005],.14,[0,0,1],(_,v)=>paint(0xc98522,pale,v),{steps:1,open:true})
    }
    for(let j=0;j<2;j++) {const q=c(.25+.2*j),b=rng()*tau,l=2+rng();wheat.blade([q,[q[0]+Math.cos(b)*l*.5,q[1]+l*.5,q[2]+Math.sin(b)*l*.5],[q[0]+Math.cos(b)*l,q[1]+.1*l,q[2]+Math.sin(b)*l]],[.05,.14,.01],.02,[0,1,0],paint(0x9c9430,straw,rng()),{steps:1,open:true})}
    if(i%90===89) yield
  }
  const sway=stone({grain:.3,shine:.04,edge:0xffe19a,bump:.2,vary:.4})
  const bend=windAt(positionLocal).mul(positionGeometry.y.mul(.1).pow(2)).mul(.62)
  sway.positionNode=positionLocal.add(vec3(bend,bend.abs().mul(-.12),bend.mul(.5)))
  wheat.mesh(s.group,sway)
  yield
  const sunbeam=new Mold()
  for(let i=0;i<6;i++) {const a=Math.PI+(i-2.5)*.36;sunbeam.tube([at(a,46,30),at(a*.98,14-i,0)],[1.6+rng()*2,3.4+rng()*2],0xffffff,{n:10,open:true,heat:.13})}
  sunbeam.mesh(s.group,shaft(0xffc96a,.6),false).renderOrder=2
  s.add(motes(260,(_,r)=>at(r()*tau,Math.sqrt(r())*44,r()*20),{color:0xffd45a,blend:0xfff0b8,size:.24,drift:[2,-.55,1.6],sway:1.5,height:20,leaf:true,seed:62}))
  s.add(motes(120,(_,r)=>at(r()*tau,Math.sqrt(r())*40,r()*16),{color:0xffd98a,size:.16,power:1.8,drift:[1.4,.1,1.4],height:16,seed:63}))
  s.floor(floorSkin(38,(p,r,n,fine)=>{
    const a=atan(p.x,p.y),row=r.mul(.72).floor(),count=row.mul(4).add(7)
    const u=a.mul(count).div(6.2832).add(row.mul(.37)),id=vec2(u.floor().mod(count),row)
    const seam=u.fract().sub(.5).abs().mul(-1).add(.5).mul(r).mul(6.2832).div(count).min(r.mul(.72).fract().sub(.5).abs().mul(-1).add(.5).mul(1.4))
    const one=chance(id),cobble=blend(vec3(.16,.1,.06),vec3(.46,.31,.17),one.mul(.5).add(fine.g.mul(.5))).mul(rise(0,.13,seam).mul(.65).add(.35))
    // Halme liegen in Drehrichtung des Dreschens.
    const swirl=sample(vec2(a.mul(2.2).add(r.mul(.05)),r.mul(.42))),thin=sample(vec2(a.mul(5),r.mul(1.9)))
    const litter=rise(.46,.68,swirl.g.mul(.6).add(thin.g.mul(.42)).sub(fall(0,9,r).mul(.16)).add(rise(22,32,r).mul(.22)))
    const hay=blend(vec3(.42,.24,.05),vec3(.98,.68,.2),thin.r.mul(.8).add(fine.g.mul(.3)))
    const rays=fall(.0,.16,sin(a.mul(8)).mul(1.5).add(6.6).sub(r).abs()).max(fall(.08,.2,r.sub(24.6).abs())).max(fall(.05,.14,r.sub(3).abs()))
    return {color:blend(blend(cobble,hay,litter),vec3(.9,.5,.08),rays.mul(.7)),light:vec3(1.1,.62,.12).mul(rays).mul(sin(clock.mul(.9)).mul(.15).add(.45)),shine:n.r.mul(.06)}
  }))
  void smooth
}
