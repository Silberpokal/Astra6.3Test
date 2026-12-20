import * as T from 'three/webgpu'
import { atan, cos, mix as blend, sin, vec2, vec3 } from 'three/tsl'
import { clock, sample } from '../weather'
import { at, type Builder, column, crystals, gate, mix, noise, paint, tau, type Site } from './arena-forms'
import { chance, fall, floorSkin, hexes, motes, rise, shaft, stone } from './arena-skin'
import { Mold } from './arena-mold'
import type { Point } from '../geometry'

/** Salzkathedrale: zwölf Pfeiler, ein geborstenes Gewölbe und eine Fensterrose, durch die Licht wie Wasser fällt. */
export const cathedral:Builder=function*(s:Site) {
  const {hard,soft,rng}=s
  s.skin(stone({grain:.16,top:0xffffff,cover:.4,shine:.35,gloss:70,edge:0xbff4ff,bump:.45}))
  const salt=0xf2e9dc,shade=0xa8b4c4,gold=0xd9a24a,count=12,step=tau/count,radius=31
  for(let i=0;i<count;i++) {
    const a=(i+.5)*step,broken=i===2 || i===8
    const h=broken?12+i*.5:22
    column(hard,at(a,radius),1.35,h,paint(salt,shade,rng()*.4),gold,{bands:[.12,.5,.93],n:16,broken})
    for(let k=0;k<6;k++) {
      const t=k*tau/6+a,[x,,z]=at(a,radius)
      hard.tube([[x+Math.cos(t)*1.65,-1,z+Math.sin(t)*1.65],[x+Math.cos(t)*1.6,h,z+Math.sin(t)*1.6]],[.4,.34],salt,{n:8})
    }
    // Gewölberippen steigen spitz zur Krone; zwei sind gebrochen.
    if(!broken) {
      const end=i===5 || i===10?.52:1
      const rib=(t:number):Point=>at(a,mix(radius,3.4,t),22+15*Math.sin(Math.min(1,t*1.06)*Math.PI/2)**.72)
      hard.tube(Array.from({length:11},(_,j)=>rib(j/10*end)),[[.75,1.05],[.62,.85]],salt,{n:8,up:[0,1,0]})
      soft.tube(Array.from({length:11},(_,j):Point=>{const p=rib(j/10*end);return [p[0],p[1]-1,p[2]]}),[.2],gold,{n:6,heat:.15})
      for(let j=1;j<7;j++) {
        const p=rib(j/10*end),l=.8+rng()**2*3.4
        soft.tube([[p[0],p[1]-.7,p[2]],[p[0],p[1]-.7-l,p[2]]],[.26,.01],(_,v)=>paint(salt,0xbfeeff,v),{n:6,flat:true,heat:(_,v)=>v*.4})
      }
    }
    // Spitzbogen mit Maßwerk zum nächsten Pfeiler.
    const b=a+step,open=gate((a+b)/2)<.1 || i===5
    if(!open) {
      const arch=(t:number,lift:number,r=radius):Point=>{
        const u=t*2-1
        return at(mix(a,b,t),r*(1/Math.cos(Math.abs(u)*0)),lift+9.5*(1-Math.abs(u)**1.8)**.62)
      }
      if(!broken && i!==1 && i!==7) {
        hard.tube(Array.from({length:15},(_,j)=>arch(j/14,11.5)),[[.55,.75]],salt,{n:8,up:at((a+b)/2,1)})
        for(const r of [-.6,.6]) soft.tube(Array.from({length:15},(_,j)=>arch(j/14,10.7,radius+r)),[.16],gold,{n:5,up:at((a+b)/2,1)})
        for(let k=1;k<4;k++) soft.tube([at(mix(a,b,k/4),radius,3),at(mix(a,b,k/4),radius,k===2?15:12.8)],[.16],salt,{n:6})
        soft.ring(at((a+b)/2,radius,16.2),at(a+step/2,1),1.7,.17,salt,{seg:24})
        for(let k=0;k<4;k++) {const t=k*tau/4,c=at((a+b)/2,radius,16.2),d=at((a+b)/2+tau/4,1);soft.ring([c[0]+d[0]*.8*Math.cos(t),c[1]+.8*Math.sin(t),c[2]+d[2]*.8*Math.cos(t)],at(a+step/2,1),.75,.1,salt,{seg:14})}
      }
      // Brüstung, zum Teil zerbröckelt.
      for(let k=0;k<5;k++) if(rng()<.8) {
        const t=(k+.5)/5,h=1.2+rng()*1.9
        hard.place(at(mix(a,b,t),radius+.4,h/2-.3),[(rng()-.5)*.08,mix(a,b,t),0],1,()=>hard.box([0,0,0],[radius*step/5*.98,h+.6,.9],paint(salt,shade,rng())))
      }
    }
    // Strebewerk nach außen.
    if(i%2===0 && !broken) {
      hard.box(at(a,44,4),[2.2,10,2.2],paint(salt,shade,.3),{taper:.72})
      hard.tube(Array.from({length:8},(_,j):Point=>{const t=j/7;return at(a,mix(32.4,44,t),18.5-9.4*t*t)}),[[.5,.7]],salt,{n:6,up:[0,1,0]})
      soft.tube([at(a,44,9),at(a,44,14.5)],[.8,.01],salt,{n:6,flat:true})
    }
    crystals(soft,at(a+.1,radius+1.8),9,2.6+rng()*2.4,0xd7e2ea,0xffffff,rng,.25)
    if(i%3===2) yield
  }
  // Schlussring des Gewölbes mit hängendem Salzkristall.
  soft.ring([0,36.9,0],[0,1,0],3.3,.75,salt,{seg:30})
  soft.ring([0,36.1,0],[0,1,0],3.3,.2,gold,{seg:30,heat:.4})
  soft.tube([[0,36,0],[0,31,0],[0,25.5,0]],[.01,1.3,.01],(_,v)=>paint(0xffffff,0x7df0ff,v),{n:6,flat:true,heat:1})
  for(let k=0;k<3;k++) soft.chain([3*Math.cos(k*tau/3),36.6,3*Math.sin(k*tau/3)],[.4*Math.cos(k*tau/3),33.4,.4*Math.sin(k*tau/3)],.3,.3,gold)
  yield
  // Westwerk im Norden: Giebelwand mit Rose, 13 m hoch, vor der Sonne.
  const z=-40.5,cy=17.5
  for(let i=0;i<40;i++) {
    const u=(i%10)/9*2-1,row=Math.floor(i/10),y=[1.5,5.2,27.6,31][row]
    const w=3.4,x=u*15.4,limit=33-Math.abs(x)*.9-rng()*3
    if(y>limit || (row<2 && Math.abs(x)<2.6)) continue
    hard.box([x,y,z-.4+(rng()-.5)*.35],[w,3.8,1.9],paint(salt,shade,rng()*.6))
  }
  for(const k of [-1,1]) for(let j=0;j<7;j++) {
    const y=8.8+j*3,inner=Math.sqrt(Math.max(0,11.2**2-(y-cy)**2))
    for(let x=inner+1.2;x<17.5;x+=2.8) if(y<35-x*.9) hard.box([k*x,y,z-.4+(rng()-.5)*.3],[2.9,3.1,1.9],paint(salt,shade,rng()*.6))
  }
  for(const [r,w] of [[11,.75],[7.3,.34],[3.1,.4],[1.3,.5]]) hard.ring([0,cy,z],[0,0,1],r,w,w>.4?salt:gold,{seg:56})
  const glass=[0x2fd6ff,0x5f7dff,0xffd98a,0x8ffff0,0xff9fd0]
  for(let i=0;i<12;i++) {
    const a=i*tau/12,dir=(r:number,t=a):Point=>[r*Math.sin(t),cy+r*Math.cos(t),z]
    hard.tube([dir(1.3),dir(11)],[.3,.24],salt,{n:6})
    soft.ring(dir(8.95,a+tau/24),[0,0,1],1.62,.16,salt,{seg:18})
    const pane=(a0:number,a1:number,r0:number,r1:number,c:number,heat:number)=>soft.grid(4,3,(u,v,o)=>{const p=dir(mix(r0,r1,v),mix(a0,a1,u));o.set(p[0],p[1],p[2]+.05)},(u,v)=>paint(c,0xffffff,.28*noise(u*7+i,v*6)),{heat})
    pane(a+.03,a+tau/12-.03,3.4,7.1,glass[i%3],.95)
    pane(a+.02,a+tau/12-.02,7.5,10.7,glass[(i+3)%5],.75)
    pane(a,a+tau/12,1.5,2.9,glass[2],1.2)
  }
  soft.ball([0,cy,z+.1],[1.05,1.05,.5],0xfff2c0,{heat:2})
  for(const k of [-1,1]) {
    column(hard,[k*18,0,z],1.6,30,salt,gold,{bands:[.2,.5,.8]})
    soft.tube([[k*18,31,z],[k*18,42,z]],[2.2,.01],salt,{n:8,flat:true})
    for(let j=0;j<8;j++) {const t=j*tau/8;soft.tube([[k*18+1.9*Math.cos(t),31,z+1.9*Math.sin(t)],[k*18+1.9*Math.cos(t),35,z+1.9*Math.sin(t)]],[.36,.01],salt,{n:5,flat:true})}
  }
  yield
  // Trümmer der Rippen und Salzstöcke.
  for(let i=0;i<30;i++) {
    const a=rng()*tau,r=33+rng()*13
    if(gate(a)<.28) continue
    if(i%3) hard.rock(at(a,r,.3),[1+rng()*1.6,.8+rng()*1.3,1+rng()*1.6],paint(salt,shade,rng()))
    else crystals(hard,at(a,r),7,3+rng()*4.5,0xc9dbe6,0xffffff,rng,.18)
  }
  for(const [a,r,t] of [[1.1,36,.5],[4.6,35,2.1],[5.5,38,.9]]) hard.place(at(a,r,.9),[0,t,1.46],1,()=>{
    hard.tube(Array.from({length:8},(_,j):Point=>[.9*Math.sin(j*.35),j*1.35-4,0]),[[.7,1]],salt,{n:8})
  })
  yield
  const beam=new Mold()
  for(let i=0;i<7;i++) {
    const a=i*tau/6,x=i?6.2*Math.sin(a):0,y=cy+(i?6.2*Math.cos(a):0)
    beam.tube([[x,y,z+1],[x*1.55,y*.1,-3+(y-cy)*1.5]],[i?1.9:2.4,i?3.4:4],[0xffffff,0x9fe8ff,0xbfd0ff,0xffe9b0,0x9ffff0,0xc7dcff,0xffe9b0][i],{n:12,open:true,heat:(_,v)=>.26*(1-v*.75)})
  }
  beam.mesh(s.group,shaft(0xd8f6ff,.8),false).renderOrder=2
  s.add(motes(170,(_,r)=>at(r()*tau,Math.sqrt(r())*36,r()*26),{color:0xe9fbff,blend:0xffe2b0,size:.17,power:2,drift:[.5,-.14,.5],height:26,seed:31}))
  s.floor(floorSkin(46,(p,r,n,fine)=>{
    const {edge,id}=hexes(p.mul(.19).add(n.ba.sub(.5).mul(.42))),one=chance(id)
    const crust=fall(0,.05,edge),plate=blend(vec3(.42,.43,.46),vec3(.84,.78,.68),one.mul(.45).add(fine.g.mul(.55)))
    const a=atan(p.x,p.y)
    // Wellenkranz in Blau und Gold um die Mitte.
    const swell=sin(a.mul(18)).mul(.62),band=fall(.16,.3,r.sub(swell).sub(21.5).abs()),two=fall(.1,.2,r.sub(swell.mul(.7)).sub(19.9).abs())
    const medal=fall(0,.14,cos(a.mul(6)).mul(1.8).add(5.4).sub(r).abs())
    const light=sample(p.mul(.09).add(vec2(clock.mul(.012),clock.mul(-.02)))).g.mul(sample(p.mul(.121).sub(vec2(clock.mul(.017),clock.mul(.01)))).g)
    const net=rise(.36,.62,light).mul(fall(16,30,r))
    const tint=blend(blend(plate,vec3(.95,.94,.92),crust.mul(.8)),vec3(.05,.24,.34),band.max(medal))
    return {color:blend(tint,vec3(.62,.36,.1),two),light:vec3(.28,.8,.95).mul(net.mul(.5)).add(vec3(.1,.7,.9).mul(band.max(medal)).mul(.35)),shine:crust.oneMinus().mul(.22)}
  }))
}
