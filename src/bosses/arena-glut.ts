import * as T from 'three/webgpu'
import { mix as blend, sin, vec3 } from 'three/tsl'
import { clock } from '../weather'
import { at, basalt, boulders, type Builder, flowing, gate, mix, noise, paint, smooth, tau, turned, wobble, type Site } from './arena-forms'
import { chance, fall, floorSkin, hexes, motes, rise, shaft, stone, stream } from './arena-skin'
import { Mold } from './arena-mold'
import type { Point } from '../geometry'

/** Glutkessel: ein offener Krater aus Basaltpfeilern. Vier Lavafälle speisen den Ringgraben, hoch oben liegt der Horst. */
export const crucible:Builder=function*(s:Site) {
  const {hard,soft,rng}=s
  s.skin(stone({grain:.2,top:0x6b4f4d,cover:.55,shine:.2,gloss:50,edge:0xff7a2a,bump:.6}))
  const falls=[.86,2.2,4.08,5.42],lava=stream({deep:0xb81c04,bright:0xff6a12,foam:0xffe9a0,speed:3.4,power:1.75,crust:.75})
  const spout=(a:number)=>Math.min(...falls.map(f=>Math.abs(turned(a-f))))
  const lip=(a:number)=>13+9*wobble(a,1.3)+7*Math.max(0,-Math.cos(a))
  basalt(hard,{from:32.5,to:50,size:1.55,
    height:(a,r)=>{
      if(gate(a)<.2+.004*(r-32)) return 0
      const way=smooth(spout(a),.05,.16),grow=smooth(r,31,44)
      const top=lip(a)*(.16+.84*grow)+(wobble(a,9,3)-.5)*9*grow+noise(r*.9+a*30,a*25)*2.6
      return Math.max(1,top*way+(r>42?lip(a)*.88:-3)*(1-way))*smooth(gate(a),.18,.5)**.6
    },
    shade:(a,r,h)=>paint(paint(0x1d1720,0x4b3036,noise(a*20,r)),0x7c5148,h/60),
    heat:()=>.25+rng()*.5},rng)
  yield
  // Graben zwischen Kampfplatz und Pfeilern, am Eingang überbrückt.
  s.add(new T.Mesh(flowing(120,3,(u,v)=>{
    const a=.2+u*(tau-.4),r=28+v*5.4
    return [...at(a,r,.1),a*30,v*5,0]
  }),lava))
  hard.tube(Array.from({length:65},(_,i)=>at(.2+i*(tau-.4)/64,27.7,.1)),[[.9,.75]],(u)=>paint(0x2a1f27,0x54363a,Math.abs(Math.sin(u*5))),{n:6,rough:.5,flat:true})
  for(const k of [-1,1]) hard.tube([at(k*.2,27,.1),at(k*.205,31,.5),at(k*.21,35,1.6)],[1.1,1.4,1.9],0x35262c,{n:6,flat:true,rough:.4})
  for(const f of falls) {
    const h=lip(f)*.88,w=3.1+rng()*1.8
    s.add(new T.Mesh(flowing(8,22,(u,v)=>{
      const t=v*1.5,x=(u-.5)*2*w*(1+.35*v),drop=t<.5?0:(t-.5)**1.55
      const r=t<.5?46-t*12:40-smooth(t,.5,.95)*5.6-.6*Math.cos((u-.5)*3),y=h+.5-h*Math.min(1,drop)+.2*Math.sin(u*9)
      const a=f+x/r
      return [...at(a,r,Math.max(.16,y)),x,v*h*1.7,smooth(v,.85,1)+.35*smooth(Math.abs(u-.5),.38,.5)]
    }),lava))
    for(let i=0;i<9;i++) {
      const a=f+(i/8-.5)*w*2.6/34
      soft.ball(at(a,33.6+rng(),.25),[.9+rng(),.35+rng()*.5,.9+rng()],paint(0xff5a12,0xffd27a,rng()),{n:8,heat:1.5,rough:.3})
    }
  }
  yield
  // Obsidianfänge greifen nach innen.
  for(let i=0;i<14;i++) {
    const a=(i+.5)*tau/14+(rng()-.5)*.15
    if(gate(a)<.32 || spout(a)<.15) continue
    const l=9+rng()*9
    hard.blade([at(a,35.5,-1),at(a,36.5,l*.45),at(a,34.5,l*.8),at(a,30.5,l)],[2.1,1.6,.9,.02],1.1,at(a,1),(_,v)=>paint(0x120d16,0x6c2f3a,v),{heat:(_,v)=>.4*(1-v)})
    for(let k=0;k<3;k++) hard.blade([at(a+(k-1)*.07,34,-1),at(a+(k-1)*.085,34,l*.22),at(a+(k-1)*.1,31.8,l*.38)],[1,.7,.02],.6,at(a,1),0x1a1319)
  }
  yield
  // Der Horst über dem Nordgrat: verkohlte Äste um eine warme Schale.
  const top=26,nest:Point=at(Math.PI,43,top)
  hard.prism([nest[0],0,nest[2]],5.6,top-1.6,7,(_,v)=>paint(0x1a1119,0x4b3036,v),{twist:.4,taper:.82})
  for(let i=0;i<120;i++) {
    const a=rng()*tau,b=a+.5+rng()*.9,r=5.8+rng()*2.2,q=5.4+rng()*3,y=top-2.4+rng()*4
    soft.tube([[nest[0]+Math.cos(a)*r,y,nest[2]+Math.sin(a)*r],[nest[0]+Math.cos((a+b)/2)*(r+.4),y+rng(),nest[2]+Math.sin((a+b)/2)*(r+.4)],[nest[0]+Math.cos(b)*q,y+rng()*1.6-.4,nest[2]+Math.sin(b)*q]],
      [.14+rng()*.22,.2,.03],paint(0x150d12,0x5a3a33,rng()),{n:5,steps:2,heat:rng()<.2?.9:0})
  }
  for(let i=0;i<9;i++) {
    const a=i*tau/9+.2,c:Point=[nest[0]+Math.cos(a)*6.6,top+1,nest[2]+Math.sin(a)*6.6]
    soft.blade([c,[c[0]+Math.cos(a)*2.6,c[1]+4.4,c[2]+Math.sin(a)*2.6],[c[0]+Math.cos(a)*1.4,c[1]+9+rng()*4,c[2]+Math.sin(a)*1.4]],[.5,1.5,.02],.12,[Math.cos(a),0,Math.sin(a)],
      (_,v)=>paint(0x7a1420,0xffb02e,v),{heat:(_,v)=>.25+v})
  }
  for(const [x,z,r] of [[-1.6,.6,1.5],[1.5,-.4,1.7]]) soft.ball([nest[0]+x,top+1.3,nest[2]+z],[r*.8,r*1.15,r*.8],(u,v)=>paint(0xff7a24,0x7c1a22,Math.abs(Math.sin(u*21+v*17))),{heat:1.1})
  // Knochen eines alten Feuerwurms, halb im Grat.
  for(let i=0;i<9;i++) {
    const a=2.75-i*.085,l=9-Math.abs(i-4)*1.1
    for(const k of [-1,1]) soft.tube([at(a,37+k*.6,4+l*.2),at(a+.02,37+k*3.6,4+l*.75),at(a,37+k*2,4+l*1.15)],[.42,.34,.06],(_,v)=>paint(0x8d6f5e,0xe9cfa6,v),{n:6,steps:3})
  }
  soft.tube(Array.from({length:12},(_,i)=>at(2.84-i*.085,37,4.4+Math.sin(i)*.4)),[.8],0xbd9a78,{n:8,profile:(a,v)=>1+.22*Math.sin(v*70),steps:3})
  boulders(hard,16,28.6,31,1,0x271b22,0x4b3036,rng)
  yield
  const heatHaze=new Mold()
  for(const f of falls) heatHaze.tube([at(f,33,0),at(f,36,24)],[7,9],0xffffff,{n:12,open:true,heat:(_,v)=>.34*(1-v)})
  heatHaze.mesh(s.group,shaft(0xff5a1a,.9,.06),false).renderOrder=2
  s.add(motes(260,(_,r)=>at(r()*tau,8+Math.sqrt(r())*36,r()*30),{color:0xff7a1e,blend:0xffd15a,size:.26,power:3.4,drift:[1.4,2.6,1.4],sway:1.7,height:30,seed:21}))
  s.add(motes(90,(_,r)=>at(r()*tau,Math.sqrt(r())*42,r()*26),{color:0x2c2228,blend:0x6d5a58,size:.2,drift:[1,-.7,1],sway:2,height:26,leaf:true,seed:22}))
  s.floor(floorSkin(34,(p,r,n,fine)=>{
    const {edge,id}=hexes(p.mul(.46).add(n.ba.sub(.5).mul(.5))),one=chance(id)
    const slab=blend(vec3(.028,.02,.03),vec3(.13,.075,.07),one.mul(.6).add(fine.g.mul(.5))).mul(rise(0,.06,edge).mul(.6).add(.4))
    // Fugen glühen zum Graben hin und pulsieren mit dem Krater.
    const breath=sin(clock.mul(.8).sub(r.mul(.22))).mul(.5).add(.5)
    const melt=fall(.015,.085,edge.sub(one.mul(.03))).mul(rise(.42,.7,n.r.add(r.mul(.011)).add(breath.mul(.08))))
    const feather=fall(.12,.3,r.sub(24.7).abs())
    return {color:slab,light:vec3(3.2,.62,.07).mul(melt.mul(fine.g.add(.5)).add(feather.mul(.5))).mul(breath.mul(.4).add(.7)),shine:one.mul(.3).add(.1)}
  }))
}
