import * as T from 'three/webgpu'
import { atan, mix as blend, positionGeometry, sin, vec2, vec3, vec4 } from 'three/tsl'
import { clock, sample } from '../weather'
import { at, boulders, branches, type Builder, eaves, foliage, gate, mix, paint, tau, torii, type Site } from './arena-forms'
import { fall, floorSkin, motes, rise, shaft, stone } from './arena-skin'
import type { Point } from '../geometry'

/** Schwarzer Mond: eine Scheibe Nichts mit violetter Korona. */
function eclipse() {
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false})
  const p=positionGeometry.xy,r=p.length(),a=atan(p.x,p.y)
  const ray=sample(vec2(a.mul(1.1).add(clock.mul(.004)),r.mul(.018).sub(clock.mul(.006)))).g
  const fine=sample(vec2(a.mul(3.3),r.mul(.03).sub(clock.mul(.012)))).r
  const out=r.sub(14).max(0),crown=out.mul(-.34).exp().mul(1.9).add(out.mul(-.085).exp().mul(ray.mul(ray).mul(1.5).add(fine.mul(.22))))
  const disc=fall(13.9,14.1,r),edge=fall(.0,.5,r.sub(14.15).abs())
  const fade=fall(24,38,r)
  m.colorNode=blend(blend(vec3(.5,.06,.95),vec3(1.5,.55,1.5),fall(0,4,out)).mul(crown),vec3(.004,.001,.01),disc).add(vec3(2.6,1.5,2.9).mul(edge)).mul(fade)
  m.opacityNode=disc.max(crown.saturate().mul(fade))
  return m
}

/** Schattenpagode: ein Duellplatz aus geharktem Kies unter dem schwarzen Mond. Alles ist schwarz, nur das Papier glüht. */
export const blackMoon:Builder=function*(s:Site) {
  const {hard,soft,rng}=s
  s.skin(stone({grain:.22,top:0x8c5aa8,cover:.16,shine:.45,gloss:64,edge:0xd98bff,bump:.45,vary:.8}))
  const black=0x17101f,lacquer=0x3a1030,gold=0xc9924a,paper=0xff5a78,stoneC=0x4b4058,pale=0x8d7fa0
  // Fünfstöckige Pagode.
  const z=-41
  hard.box([0,.4,z],[21,2.8,15],(_,v)=>paint(stoneC,pale,v*.5),{taper:.94})
  hard.box([0,1.9,z],[18,.5,13],lacquer)
  for(let i=0;i<7;i++) hard.box([0,.2+i*.28,z+10.4-i*.5],[6.4,.3,.8],paint(stoneC,pale,.3+i*.05))
  let y=2.1
  for(let f=0;f<5;f++) {
    const w=6.4-f*.82,h=4.6-f*.28
    hard.box([0,y+h/2,z],[w*1.5,h,w*1.5],black)
    for(const t of [0,1,2,3]) soft.place([0,y,z],[0,t*tau/4,0],1,()=>{
      for(let i=0;i<=6;i++) {const x=(i/6-.5)*w*1.56;soft.box([x,h/2,w*.78],[.26,h,.26],lacquer);soft.box([x,h-.3,w*.82],[.5,.36,.5],gold)}
      for(let i=0;i<6;i++) {
        const x=((i+.5)/6-.5)*w*1.56,door=f===0 && (i===2 || i===3)
        soft.box([x,h*(door?.42:.48),w*.765],[w*.2,h*(door?.8:.5),.1],(_,v)=>paint(0xd92a5a,paper,v),{heat:door?.5:.9})
        for(let k=0;k<3;k++) soft.box([x+(k-1)*w*.065,h*.48,w*.785],[.05,h*(door?.8:.5),.05],black)
        soft.box([x,h*.48,w*.785],[w*.2,.06,.05],black)
      }
      for(const v of [.5,.9]) soft.box([0,v,w*.98],[w*1.96,.1,.1],lacquer)
      for(let i=0;i<=10;i++) soft.box([(i/10-.5)*w*1.96,.5,w*.98],[.09,1,.09],lacquer)
    })
    hard.box([0,y,z],[w*2.02,.3,w*2.02],lacquer)
    eaves(hard,[0,y+h,z],w*1.62,w*.46,0x1c1428,0x3b2b52,gold,lacquer,rng,.46)
    for(const a of [0,1,2,3]) {
      const c=at(a*tau/4+tau/8,w*1.62*Math.SQRT2),p:Point=[c[0],y+h+w*.06,c[2]+z]
      soft.chain(p,[p[0],p[1]-1.5,p[2]],0,.14,gold)
      soft.lathe([p[0],p[1]-2.4,p[2]],[[.05,.95],[.34,.8],[.44,.2],[.5,0]],gold,{n:8})
    }
    y+=h+w*.3
    yield
  }
  hard.tube([[0,y-.5,z],[0,y+8,z]],[.32,.06],gold,{n:8})
  for(let i=0;i<7;i++) soft.ring([0,y+1+i*.8,z],[0,1,0],1.05-i*.12,.12,gold,{seg:20,heat:.2})
  soft.ball([0,y+8,z],[.4,.6,.4],paper,{heat:2})
  const moon=s.add(new T.Mesh(new T.CircleGeometry(38,96),eclipse()))
  moon.position.set(9,41,-74)
  moon.lookAt(0,4,0)
  moon.renderOrder=-8
  yield
  // Torweg im Süden, außen von Laternen begleitet.
  for(let i=0;i<5;i++) torii(hard,[0,0,30.5+i*4.2],0,.92,0x6b1230,black,gold)
  for(let i=0;i<5;i++) for(const k of [-1,1]) {
    const c:Point=[k*6.2,0,31+i*4]
    hard.lathe(c,[[.7,-1],[.7,.3],[.3,.5],[.26,1.6],[.62,1.8],[.62,1.95]],stoneC,{n:6,flat:true})
    soft.box([c[0],2.25,c[2]],[.72,.6,.72],paper,{heat:1.5})
    hard.lathe([c[0],2.5,c[2]],[[1.05,0],[.75,.3],[.2,.65],[.16,.9],[0,1]],stoneC,{n:6,flat:true})
  }
  // Schwarze Kirschbäume, deren Blüten glimmen.
  for(const [a,r,h] of [[.68,36,6.6],[1.28,38,7.8],[2.02,37.5,7],[-.7,37,7.4],[-1.36,36.5,6.8],[-2.05,38.5,8]]) {
    branches(hard,at(a,r,-.6),new T.Vector3(-Math.sin(a)*.5+(rng()-.5)*.4,1.5,-Math.cos(a)*.5),h*.8,1.05,3,()=>(_,v)=>paint(0x0d0912,0x33263f,v),rng,{spread:.95,rise:.02,bend:.36,shrink:.76},p=>{
      foliage(soft,p,[2.3,1.2,2.3],34,.42,0x5a0f4a,paint(0xff4f9a,0xd14bff,rng()),rng,.42)
    })
    const c=at(a,r)
    for(let k=0;k<6;k++) {const b=k*tau/6+rng();hard.tube([[c[0],.8,c[2]],[c[0]+Math.cos(b)*1.8,.35,c[2]+Math.sin(b)*1.8],[c[0]+Math.cos(b)*3.2,-.4,c[2]+Math.sin(b)*3.2]],[.6,.36,.1],0x1a1322,{n:6,steps:3,rough:.2})}
    yield
  }
  // Laternenseile zwischen schlanken Masten; die Banner tragen den roten Strich der Maske.
  const masts=[.42,.95,1.5,2.12,-.42,-.95,-1.5,-2.12]
  for(const a of masts) {
    hard.tube([at(a,29,-1),at(a,29,9.5)],[.26,.16],lacquer,{n:7})
    soft.ball(at(a,29,9.7),[.3,.4,.3],gold)
    const d=at(a+tau/4,1),c=at(a,29),q=(x:number,h:number):Point=>[c[0]+d[0]*x,h,c[2]+d[2]*x]
    soft.grid(3,9,(u,v,o)=>{const p=q(.25+1.25*u,9-5.4*v);o.set(p[0]+.22*Math.sin(v*7+a),p[1],p[2]+.22*Math.cos(v*6))},(u,v)=>Math.abs(u-.5)<.25 && v>.18 && v<.84?0xd9284a:0x1d1426,{heat:(u,v)=>Math.abs(u-.5)<.25 && v>.18 && v<.84?.7:0})
  }
  for(const side of [masts.slice(0,4),masts.slice(4)]) for(let i=0;i<3;i++) {
    const a=side[i],b=side[i+1],line=(t:number)=>at(mix(a,b,t),29,9-1.9*4*t*(1-t))
    soft.tube(Array.from({length:9},(_,j)=>line(j/8)),[.04],black,{n:4})
    for(let j=1;j<6;j++) {const c=line(j/6);soft.lathe([c[0],c[1]-1.15,c[2]],[[.1,1.1],[.28,1],[.47,.7],[.5,.5],[.47,.3],[.28,0],[.1,-.08]],(_,v)=>v<.12 || v>.9?black:paint(0xff2f5c,0xffa07a,v),{n:10,heat:(_,v)=>v<.12 || v>.9?0:1.5})}
  }
  yield
  // Gebrochene Schwerter: Hier endeten alle, die sie stellen wollten.
  for(let i=0;i<34;i++) {
    const a=rng()*tau,r=29+rng()*5
    if(gate(a)<.28 || Math.cos(a)<-.88) continue
    hard.place(at(a,r,-.1),[(rng()-.5)*.7,rng()*tau,(rng()-.5)*.7],.9+rng()*.9,()=>{
      hard.blade([[0,-.3,0],[.05,.9,0],[.14,1.9,0]],[.12,.12,.09],.035,[1,0,0],(_,v)=>paint(0x6a6480,0xd8d2ea,v),{steps:2})
      hard.lathe([.15,1.95,0],[[.26,0],[.26,.06],[0,.07]],gold,{n:10})
      hard.tube([[.15,2,0],[.22,2.7,0]],[.065],lacquer,{n:6})
    })
  }
  boulders(hard,18,30,46,1.5,0x241c30,stoneC,rng)
  yield
  const veil=s.soft.count
  void veil
  s.add(motes(240,(_,r)=>at(r()*tau,Math.sqrt(r())*42,r()*22),{color:0xff5aa8,blend:0xc04bff,size:.26,power:1.35,drift:[2.4,-.9,1.6],sway:1.7,height:22,leaf:true,seed:95}))
  s.add(motes(70,(_,r)=>at(r()*tau,Math.sqrt(r())*38,r()*10),{color:0xd98bff,blend:0xff6a9a,size:.3,power:1.8,drift:[.7,.3,.7],height:10,seed:96}))
  s.floor(floorSkin(45,(p,r,n,fine)=>{
    // Geharkter Kies: Kreise um den Platz, gerade Bahnen dahinter.
    const bent=r.add(n.r.sub(.5).mul(.5)),inner=sin(bent.mul(8.2)),outer=sin(p.x.mul(6.4).add(sin(p.y.mul(.22)).mul(3)))
    const rake=blend(inner,outer,rise(27,28.5,r)).mul(.5).add(.5)
    const grit=sample(p.mul(1.9)).g,gravel=blend(vec3(.085,.07,.125),vec3(.36,.31,.46),rake.mul(.62).add(grit.mul(.36)))
    // Innen schwarzes Wasser, in dem nur der Mond steht.
    const pond=fall(8.6,8.9,r),shore=fall(.1,.28,r.sub(9.05).abs())
    const a=atan(p.x,p.y),petal=sin(a.mul(5)).mul(1.1).add(4.6),flower=fall(.05,.13,r.sub(petal).abs()).max(fall(.04,.1,r.sub(1.3).abs()))
    const ring=fall(.09,.2,r.sub(24.6).abs()),slash=fall(.05,.5,p.x.sub(p.y.mul(.42)).abs().sub(fall(0,22,r).mul(.18)))
    void slash
    const ripple=sample(p.mul(.16).add(clock.mul(.011))).b.sub(.5)
    const glint=fall(0,3.2,vec4(p.x.sub(1).add(ripple.mul(9)),p.y.add(3.4).add(ripple.mul(6)),0,0).length().sub(1.6).abs())
    return {color:blend(gravel,vec3(.008,.004,.016),pond).mul(fine.g.mul(.3).add(.85)),
      light:vec3(1,.12,.5).mul(flower.mul(.8).add(ring).add(shore.mul(.55))).mul(sin(clock.mul(.8)).mul(.18).add(.7)).add(vec3(.45,.12,.75).mul(glint).mul(pond).mul(.5)),shine:pond.mul(1.6).add(.05)}
  }))
}
