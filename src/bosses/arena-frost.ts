import * as T from 'three/webgpu'
import { atan, mix as blend, sin, vec3 } from 'three/tsl'
import { clock, sample } from '../weather'
import { at, boulders, type Builder, crystals, gate, mix, noise, paint, smooth, tau, type Site } from './arena-forms'
import { fall, floorSkin, motes, rise, shaft, stone } from './arena-skin'
import { Mold } from './arena-mold'
import type { Point } from '../geometry'

/** Frostorgel: fünfzig Pfeifen aus Eis im Norden, im Osten eine gefrorene Riesenwelle, im Westen bricht die Scholle. */
export const iceOrgan:Builder=function*(s:Site) {
  const {hard,soft,rng}=s
  s.skin(stone({grain:.14,top:0xf2faff,cover:.9,shine:.8,gloss:110,edge:0xbfe0ff,bump:.35}))
  const ice=0x7fb4dc,deep=0x1d3f70,white=0xeaf6ff,silver=0xc3d2e6
  const swell=(t:number)=>Math.abs(Math.cos(t*Math.PI*1.5))**.75
  // Pfeifenwerk: hinten die Bässe, vorne der Prospekt.
  for(const [row,n,r0] of [[0,27,40.5],[1,23,36]]) {
    for(let i=0;i<n;i++) {
      const t=i/(n-1)*2-1,a=Math.PI+t*(row?1.02:1.16),h=(row?7:13)+(row?11:25)*swell(t)+(i%2)*.6
      const w=(row?.5:.82)+(row?.18:.4)*swell(t),base=at(a,r0,row?2.4:4.6)
      const g=(_:number,v:number)=>paint(paint(deep,ice,.25+v*.75),white,v**3*.6)
      hard.lathe(base,[[.1,0],[w,1.9*w],[w,1.95*w]],silver,{n:12})
      hard.lathe([base[0],base[1]+1.95*w,base[2]],[[w,0],[w*1.01,h*.33],[w,h*.66],[w,h-1.95*w],[w*1.14,h-1.95*w+.1],[w*1.14,h-1.95*w+.5],[w*.8,h-1.95*w+.5],[w*.7,h*.5]],g,{n:12,heat:(_,v)=>.04+.2*v**2})
      // Labium: der Mund der Pfeife, darin kaltes Licht.
      const q=at(a,r0-w*.96,base[1]+2.1*w),d=at(a,1),m:Point=[d[2],0,-d[0]]
      soft.tri3([q[0]-m[0]*w*.5,q[1]+.1,q[2]-m[2]*w*.5],[q[0]+m[0]*w*.5,q[1]+.1,q[2]+m[2]*w*.5],[q[0],q[1]+1.9*w,q[2]],0x8fe0ff,.9)
      soft.tube([[q[0]-m[0]*w*.6,q[1],q[2]-m[2]*w*.6],[q[0]+m[0]*w*.6,q[1],q[2]+m[2]*w*.6]],[.1],white,{n:5})
      if(i%3===0) crystals(soft,at(a,r0-1,row?1:3.4),4,1.9,ice,white,rng,.1)
    }
    yield
  }
  // Gehäuse: Stufenbank, Rundbögen und drei Türme mit Eisspitzen.
  for(const [r,h,w] of [[38.4,2.2,9],[33.6,.9,3.4],[42.5,4.6,5]]) hard.tube(Array.from({length:29},(_,i)=>at(Math.PI+(i/14-1)*1.2,r,h/2-.5)),[[w/2,h/2+.5]],paint(silver,ice,.5),{n:4,up:[0,1,0],flat:true,profile:()=>1.35})
  for(const t of [-1.22,-.4,.4,1.22]) {
    const a=Math.PI+t,h=Math.abs(t)>1?25:17,r=Math.abs(t)>1?38:33.4
    hard.tube([at(a,r,-1),at(a,r,h*.7),at(a,r,h)],[1.15,.95,.8],(_,v)=>paint(deep,silver,v),{n:8,flat:true})
    for(let k=0;k<4;k++) hard.ring(at(a,r,2+k*h*.26),[0,1,0],1.25,.22,white,{seg:16})
    soft.tube([at(a,r,h),at(a,r,h+7)],[1.2,.01],white,{n:6,flat:true,heat:(_,v)=>.3*v})
    for(let k=0;k<6;k++) {const b=k*tau/6,c=at(a,r,h-.4);soft.tube([[c[0]+Math.cos(b),c[1],c[2]+Math.sin(b)],[c[0]+1.5*Math.cos(b),c[1]+2.8,c[2]+1.5*Math.sin(b)]],[.36,.01],white,{n:5,flat:true})}
  }
  for(const k of [-1,1]) soft.tube(Array.from({length:17},(_,i):Point=>{const t=i/16;return at(Math.PI+k*mix(.4,1.22,t),mix(33.4,38,t),17+8*t+4.5*Math.sin(t*Math.PI))}),[[.55,.7]],silver,{n:6,up:[0,1,0]})
  soft.tube(Array.from({length:13},(_,i):Point=>{const t=i/6-1;return at(Math.PI+t*.4,33.4,17+6.5*(1-Math.abs(t)**1.7)**.7)}),[[.55,.7]],silver,{n:6,up:[0,1,0]})
  // Spieltisch: Tasten aus Schnee und Schatten.
  for(let i=0;i<27;i++) {const a=Math.PI+(i/13-1)*.2;hard.box(at(a,31.2,1.75),[.4,.22,1.5],i%7===2 || i%7===5?0x22345c:white)}
  hard.tube([at(Math.PI-.23,31.8,.7),at(Math.PI+.23,31.8,.7)],[[1.2,1.1]],silver,{n:4,flat:true,up:[0,1,0]})
  yield
  // Gefrorene Riesenwelle.
  const crest=(u:number,v:number,o:T.Vector3)=>{
    const a=mix(.42,1.72,u),power=Math.sin(Math.PI*Math.min(1,u*1.12))**.6,n=noise(u*9,v*5)
    const t=v*1.36,k=power*(.84+.3*noise(u*14,3))
    const r=49-13*Math.sin(Math.min(t,1.36)*1.7)**2*k-smooth(t,1,1.36)*3.5*k+n*1.2
    const y=-1+23*k*Math.sin(Math.min(1.2,t)*Math.PI/2.4)-smooth(t,1,1.36)*9*k+n*1.2*v
    const p=at(a,r,y);o.set(p[0],p[1],p[2])
  }
  hard.grid(44,18,crest,(u,v)=>paint(paint(deep,ice,v*1.1+.25*Math.sin(u*60+v*14)),white,smooth(v,.68,1)),{heat:(_,v)=>.22*smooth(v,.3,.75)*(1-smooth(v,.85,1))})
  const tip=new T.Vector3()
  for(let i=0;i<64;i++) {
    crest(i/63,1,tip)
    const l=(.8+rng()**2*5)*Math.sin(Math.PI*i/63)
    soft.tube([[tip.x,tip.y+.4,tip.z],[tip.x*.985,tip.y-l,tip.z*.985]],[.16+l*.06,.005],(_,v)=>paint(white,0xa5dcff,v),{n:5,flat:true,heat:.2})
  }
  for(let i=0;i<20;i++) {crest(rng(),.72+rng()*.2,tip);crystals(soft,[tip.x,tip.y,tip.z],3,1.5+rng()*1.5,ice,white,rng,.15,1)}
  yield
  // Westen: aufgestellte Schollen mit blauer Tiefe und eine gebrochene Eisbrücke.
  for(let i=0;i<26;i++) {
    const a=-mix(.5,1.75,rng()),r=30+rng()*17,w=1.8+rng()*3.4
    hard.place(at(a,r,-.2+rng()*.5),[(rng()-.5)*1,rng()*tau,(rng()-.5)*.9],1,()=>hard.prism([0,-.7,0],w,1.1+rng()*.8,5+i%3,(_,v)=>paint(deep,white,v),{tilt:(rng()-.5)*.3}))
  }
  for(let i=0;i<10;i++) {
    const t=i/9,a=mix(-.62,-1.5,t)
    if(i===4 || i===5) continue
    hard.place(at(a,39,3+7*Math.sin(t*Math.PI)),[0,a+Math.PI/2,-.75*Math.cos(t*Math.PI)],1,()=>{
      hard.box([0,0,0],[6.2,1.1,4.2],paint(ice,white,.5+.4*rng()))
      for(const k of [-1,1]) hard.box([0,1.1,k*1.9],[5.6,1.2,.4],white)
    })
    crystals(soft,at(a,39,1.8+7*Math.sin(t*Math.PI)),5,-3,white,ice,rng,.1)
  }
  for(const t of [-.62,-1.5]) hard.tube([at(t,39,-1),at(t,39,5)],[3,2.2],(_,v)=>paint(deep,white,v),{n:7,flat:true})
  for(let i=0;i<22;i++) {
    const a=rng()*tau,r=29+rng()*3
    if(gate(a)<.22 || Math.cos(a)<-.35) continue
    crystals(i%2?hard:soft,at(a,r),6,1.4+rng()*2.6,ice,white,rng,.16)
  }
  boulders(hard,14,31,47,1.6,0x8ea6c8,0xd8e8f6,rng)
  yield
  const veil=new Mold()
  for(let k=0;k<3;k++) veil.grid(40,5,(u,v,o)=>{
    const a=Math.PI+(u*2-1)*1.5,r=47+k*7+4*Math.sin(u*9+k*2),p=at(a,r,26+k*7+v*(16+6*Math.sin(u*7+k)))
    o.set(p[0],p[1],p[2])
  },(u,v)=>paint(paint(0x49ffc0,0x5a8cff,u+k*.2),0xc06bff,v),{heat:(u,v)=>.55*Math.sin(Math.PI*u)*(1-v)**1.5*smooth(v,0,.12)})
  veil.mesh(s.group,shaft(0xffffff,.9,.03,false),false).renderOrder=2
  s.add(motes(420,(_,r)=>at(r()*tau,Math.sqrt(r())*46,r()*28),{color:0xffffff,blend:0xcfe6ff,size:.17,power:1.5,drift:[2,-1.9,1.4],sway:1.4,height:28,seed:41}))
  s.floor(floorSkin(47,(p,r,n,fine)=>{
    const far=sample(p.mul(.021)),a=atan(p.x,p.y)
    const crack=fall(0,.03,n.r.sub(.5).abs()).max(fall(0,.022,far.r.sub(.47).abs())).max(fall(0,.012,fine.r.sub(.5).abs()).mul(.4))
    const snow=rise(.5,.72,n.g.mul(.62).add(fine.g.mul(.3)).add(rise(21,30,r).mul(.3)))
    const pane=blend(vec3(.018,.07,.17),vec3(.12,.34,.52),far.g.mul(.8).add(n.r.mul(.3)))
    // Notenlinien im Eis: fünf Ringe, auf denen der Wind spielt.
    const staff=fall(.02,.05,r.sub(22).mul(1.1).fract().sub(.5).abs()).mul(rise(19.4,19.5,r)).mul(fall(24.4,24.5,r))
    const note=fall(.2,.34,a.mul(26/6.2832).fract().sub(.5).abs().mul(4.6).add(r.sub(21.5).sub(sin(a.mul(5)).mul(1.8)).abs()))
    const wave=sin(a.mul(3).sub(clock.mul(.9))).mul(.5).add(.5)
    return {color:blend(blend(pane,vec3(.6,.82,.95),crack.mul(.75)),vec3(.78,.87,.97),snow),
      light:vec3(.25,.66,1).mul(staff.mul(.5).add(note)).mul(wave.mul(.8).add(.35)).mul(snow.mul(.6).oneMinus()).add(vec3(.02,.1,.2).mul(crack)),
      shine:snow.oneMinus().mul(1.1)}
  }))
}
