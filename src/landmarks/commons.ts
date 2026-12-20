import { noise, smooth, tau, type Point } from '../geometry'
import { lerp, type Kit } from './kit'
import { as, flame, lamp, masonry, metal, rock, rune, shade, shell, straw, surface, wood, type Dye } from './stuff'
import { gold, granite, ink, iron, lantern, oak, pale, rope, sides } from './timber'

// Teile, die mehrere Dörfer und freie Bauwerke brauchen.

/** Stellt n Dinge auf einen Kreis, Vorderseite (+z) zur Mitte. `from` in Grad, 0 = Süden (+z), im Uhrzeigersinn von oben gegen Osten. */
export function ring(kit:Kit,angles:number[],r:number|((i:number)=>number),build:(i:number,yaw:number)=>void) {
  angles.forEach((deg,i)=>{
    const a=deg*Math.PI/180,d=typeof r==='number'?r:r(i),x=Math.sin(a)*d,z=Math.cos(a)*d
    kit.plant(x,z,a+Math.PI,()=>build(i,a))
  })
}
/** Platten in Ringen. Am Rand lückig und überwachsen. */
export function paving(kit:Kit,r0:number,r1:number,c:Dye,accent:Dye|null=null,x=0,z=0) {
  let k=0
  for(let r=r0;r<r1;r+=.68,k++){
    const n=Math.max(3,Math.round(tau*r/(.8+(k%3)*.16))),fade=smooth(r,r1-2.4,r1)
    for(let i=0;i<n;i++){
      if(kit.rng()<fade*.72) continue
      const a=(i+(k%2)*.5+kit.between(-.05,.05))*tau/n,u=x+Math.sin(a)*r,v=z+Math.cos(a)*r
      kit.at(u,kit.ground(u,v)+kit.between(.015,.04),v,a,()=>kit.trim.box(0,0,0,tau*r/n*.94,.09,.62,kit.vary(accent&&k%4===2?accent:c,.16)))
    }
  }
}
/** Geschwungener Weg aus Platten oder Bohlen. */
export function walk(kit:Kit,from:[number,number],to:[number,number],w:number,c:Dye,bend=1) {
  const run=Math.hypot(to[0]-from[0],to[1]-from[1]),n=Math.round(run/.66),yaw=Math.atan2(to[0]-from[0],to[1]-from[1])
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,s=Math.sin(t*Math.PI)*bend
    const x=from[0]+(to[0]-from[0])*t+Math.cos(yaw)*s,z=from[1]+(to[1]-from[1])*t-Math.sin(yaw)*s
    const split=kit.chance(.5),shift=kit.between(-.1,.1)
    for(const k of split?[-1,1]:[0]) kit.at(x,kit.ground(x,z),z,yaw+kit.between(-.08,.08),()=>
      kit.trim.box(shift+k*w*.26,.025,0,split?w*.48:w*kit.between(.8,1),.08,.58,kit.vary(c,.18)))
  }
}
/** Getreide, Schilf oder Gras als bewegtes Feld. */
export function field(kit:Kit,x:number,z:number,w:number,d:number,yaw:number,stem:Dye,ear:Dye,h=.95,gap=.5) {
  kit.at(x,0,z,yaw,()=>{
    for(let a=-w/2;a<w/2;a+=gap) for(let b=-d/2;b<d/2;b+=gap){
      const u=a+kit.between(0,gap),v=b+kit.between(0,gap),y=kit.ground(u,v),t=kit.rng()*Math.PI,s=h*kit.between(.8,1.2)
      for(const k of [0,1]) {
        const c=Math.cos(t+k*1.57)*.26,e=Math.sin(t+k*1.57)*.26
        kit.cloth.sheet((p,q)=>[u+c*(p*2-1)*(.6+.5*q),y-.08+s*q,v+e*(p*2-1)*(.6+.5*q)],3,3,(_,q)=>({...(q>.6?ear:stem),s:q*q*1.6}))
        for(const p of [-.6,0,.6]) kit.cloth.tri([u+c*p-c*.2,y+s*.9,v+e*p-e*.2],[u+c*p+c*.2,y+s*.9,v+e*p+e*.2],[u+c*p,y+s*1.18,v+e*p],{...ear,s:1.8})
      }
    }
  })
}
export function haystack(kit:Kit,x:number,z:number,s:number,c:Dye=straw(0xe0ad4c)) {
  kit.plant(x,z,kit.rng()*3,()=>{
    kit.hull.lathe(0,-.2,0,[[1.1*s,0],[1.3*s,.5*s],[1.22*s,1.1*s],[.8*s,1.75*s],[.3*s,2.2*s],[0,2.35*s]],kit.vary(c,.1),14,true)
    kit.hull.rod([0,1.8*s,0],[.1*s,2.8*s,0],.05,.04,oak,6)
    kit.post(0,.7*s,0,1.1*s,1.7*s)
  })
}
/** Boot mit hochgezogenem Bug, Länge l. Nullpunkt: Wasserlinie mittschiffs, Bug nach +z. */
export function boat(kit:Kit,l:number,c:Dye,trim:Dye=ink) {
  const w=l*.17,hull=(drop:number)=>(u:number,v:number):Point=>{
    const t=v*2-1,a=(u*2-1)*1.25,b=w*(1-Math.abs(t)**2.6)+.015
    return [Math.sin(a)/Math.sin(1.25)*(b-drop),.5-Math.cos(a)*.62+.18+l*.085*Math.abs(t)**3+drop,t*l/2*(1+.06*Math.abs(Math.sin(a)))]
  }
  kit.firm(()=>kit.hull.sheet(hull(0),8,12,as(c,surface.planks),{flip:false}))
  for(const s of [0,1]) kit.hull.tube(Array.from({length:13},(_,i)=>hull(0)(s,i/12)),.05,trim,6)
  for(const t of [.3,.52,.72]) {
    const p=hull(0)(0,t),q=hull(0)(1,t)
    kit.trim.beam([p[0],p[1]-.12,p[2]],[q[0],q[1]-.12,q[2]],.22,.05,shade(c,1.2))
  }
  const bow=hull(0)(.5,1)
  kit.hull.tube([[0,bow[1]-.2,l*.48],[0,bow[1]+.35,l*.53],[0,bow[1]+.7,l*.5]],t=>.07*(1-t*.6),trim,6)
}
/** Angestrahlter Teich mit Seerosen. */
export function pond(kit:Kit,x:number,z:number,r:number,c:Dye=shell(0x2c6a72),leaf:Dye|null=rock(0x4a8a48),bloom:Dye=shell(0xff9db4)) {
  const y=kit.ground(x,z)+.05
  kit.hull.sheet((u,v)=>{
    const a=u*tau,d=r*v*(1+.13*Math.sin(a*3)+.07*Math.sin(a*5+1))
    return [x+Math.sin(a)*d,y,z+Math.cos(a)*d]
  },24,3,c,{up:true})
  for(let i=0;i<20;i++){
    const a=i*tau/20,d=r*(1+.13*Math.sin(a*3)+.07*Math.sin(a*5+1)),u=x+Math.sin(a)*d,v=z+Math.cos(a)*d
    kit.hull.boulder(u,kit.ground(u,v)+.06,v,kit.between(.28,.5),kit.between(.2,.34),kit.between(.26,.44),kit.vary(rock(0x77787c)),a,.55)
  }
  if(leaf) for(let i=0;i<r*3;i++){
    const a=i*2.4,d=r*.78*Math.sqrt(kit.rng()),u=x+Math.sin(a)*d,v=z+Math.cos(a)*d,s=kit.between(.16,.3)
    kit.trim.lathe(u,y+.015,v,[[s,0],[s*.4,.012],[0,0]],kit.vary(leaf),9)
    if(i%3===0) for(let j=0;j<6;j++) kit.trim.lump(u+Math.sin(j)*.07,y+.1,v+Math.cos(j)*.07,.04,.1,.06,bloom,j)
  }
}
/** Bogenbrücke, begehbar. Von −l/2 bis l/2 entlang z. */
export function moonBridge(kit:Kit,l:number,w:number,h:number,c:Dye,rail:Dye) {
  const n=14,top=(t:number)=>h*Math.sin(Math.PI*t)
  kit.firm(()=>kit.hull.sheet((u,v)=>[(u*2-1)*w/2,top(v)+.06,(v-.5)*l],1,n,as(c,surface.planks),{up:true,turn:true}))
  for(const s of sides){
    kit.hull.sheet((u,v)=>[s*w/2,top(v)+.06-u*(.18+.3*Math.abs(v*2-1)),(v-.5)*l],1,n,rail)
    const hand:Point[]=[]
    for(let i=0;i<=n;i++){
      const t=i/n,y=top(t)
      hand.push([s*w/2,y+.95,(t-.5)*l])
      if(i%2===0) {
        kit.hull.box(s*w/2,y+.5,(t-.5)*l,.11,1.1,.11,rail)
        kit.trim.lump(s*w/2,y+1.12,(t-.5)*l,.09,.12,.09,gold)
      }
      if(i<n) kit.solid(s*w/2,(y+top((i+1)/n))/2+.5,((i+.5)/n-.5)*l,.12,1,l/n)
    }
    kit.hull.tube(hand,.055,rail,6)
    kit.hull.tube(hand.map(([x,y,z]):Point=>[x,y-.42,z]),.035,rail,5)
  }
}
/** Hängendes Schild an einem Galgen. */
export function sign(kit:Kit,x:number,z:number,yaw:number,c:Dye,mark:(kit:Kit)=>void) {
  kit.plant(x,z,yaw,()=>{
    kit.hull.box(0,1.5,0,.16,3.4,.16,oak)
    kit.trim.box(.5,2.9,0,1.2,.12,.12,oak)
    kit.trim.box(.6,2.3,0,.82,.82,.08,c)
    for(const s of sides) kit.trim.rod([.6+s*.3,2.7,0],[.6+s*.3,2.88,0],.015,.015,iron,4)
    kit.at(.6,2.3,.06,0,()=>mark(kit))
    kit.post(0,1.4,0,.14,2.8)
  })
}
/** Glühender Kristall oder Runenader. */
export function crystal(kit:Kit,x:number,y:number,z:number,h:number,r:number,c:Dye,lean=0,turn=0,glow=true) {
  const layer=glow?kit.glow:kit.hull
  kit.at(x,y,z,turn,()=>layer.lathe(0,-h*.15,0,[[r*.72,0],[r,h*.3],[r*.82,h*.8],[0,h*1.1]],c,6),lean)
}
/** Gebrochener Säulenstumpf oder ganze Säule. */
export function column(kit:Kit,x:number,z:number,r:number,h:number,c:Dye,capital=true) {
  const y=kit.ground(x,z)
  kit.hull.box(x,y+.1,z,r*3,.6,r*3,c)
  kit.hull.lathe(x,y+.38,z,[[r*1.35,0],[r*1.35,.16],[r*1.05,.3],[r,.42],[r*.9,h-.4]],c,14)
  for(let t=.9;t<h-.5;t+=.95) kit.trim.lathe(x,y+t,z,[[r*1.01-.1*r*t/h,0],[r*.96-.1*r*t/h,.02],[r*1.01-.1*r*t/h,.04]],shade(c,.6),14)
  if(capital) {
    kit.hull.lathe(x,y+h-.05,z,[[r*.9,0],[r*1.3,.26],[r*1.3,.4]],c,14)
    kit.hull.box(x,y+h+.46,z,r*3,.26,r*3,c)
  }else kit.at(x,y+h-.02,z,kit.rng()*6,()=>kit.hull.boulder(0,0,0,r*.95,r*.42,r*.95,kit.vary(c),0,.7),.2)
  kit.post(x,y+h/2+.2,z,r*1.05,h+(capital?.8:.4))
}
/** Wachstum: Korallenast oder kahler Zweig, verzweigt sich selbst. */
export function branch(kit:Kit,from:Point,dir:Point,length:number,r:number,depth:number,c:(t:number)=>Dye,spread=.7,curl=.3,tip?:(p:Point)=>void) {
  const line:Point[]=[from]
  let p=from,d=dir
  const n=4
  for(let i=0;i<n;i++){
    d=[d[0]+kit.between(-curl,curl),d[1]+kit.between(-curl*.4,curl*.6),d[2]+kit.between(-curl,curl)]
    const l=Math.hypot(...d)
    d=[d[0]/l,d[1]/l,d[2]/l]
    p=[p[0]+d[0]*length/n,p[1]+d[1]*length/n,p[2]+d[2]*length/n]
    line.push(p)
  }
  const tone=c(depth)
  kit.hull.tube(line,t=>r*(1-t*.42),tone,depth>1?8:6)
  if(depth<=0){tip?.(p);return}
  const m=depth>1?3:2
  for(let i=0;i<m;i++){
    const a=kit.rng()*tau,q=i?line[n-1]:line[n]
    branch(kit,q,[d[0]+Math.sin(a)*spread,d[1]+.25,d[2]+Math.cos(a)*spread],length*kit.between(.55,.78),r*.56,depth-1,c,spread,curl,tip)
  }
}
/** Wachsender Wall aus Felsen hinter einem Bauwerk. */
export function crag(kit:Kit,x:number,z:number,w:number,h:number,d:number,c:Dye,n=5) {
  for(let i=0;i<n;i++){
    const t=n>1?i/(n-1)*2-1:0,u=x+t*w*.42+kit.between(-.3,.3),v=z+kit.between(-.25,.25)*d,k=1-.45*Math.abs(t)+kit.between(-.12,.12)
    kit.hull.boulder(u,kit.ground(u,v)+h*k*.3,v,w/n*1.15,h*k*.78,d*.62,kit.vary(c,.14),kit.rng()*6,.55)
    kit.post(u,kit.ground(u,v)+h*k*.36,v,Math.min(w/n,d*.5)*.94,h*k*1.15)
  }
}
/** Pilzlaterne, Glaskugel oder Geisterlicht auf Stiel. */
export function bulb(kit:Kit,x:number,z:number,h:number,r:number,c:Dye,stem:Dye=ink) {
  const y=kit.ground(x,z),lean=kit.between(-.25,.25)
  kit.trim.tube([[x,y-.1,z],[x+lean*.3,y+h*.5,z],[x+lean,y+h,z]],t=>.06*(1.3-t*.6),stem,6)
  kit.glow.lathe(x+lean,y+h-r*.1,z,[[r,0],[r*.94,r*.34],[r*.6,r*.74],[0,r*.92]],c,12,true)
  kit.trim.lathe(x+lean,y+h-r*.12,z,[[r,0],[0,r*.1]],shade(stem,2),12)
}
export const wobble=(x:number,z:number,k:number)=>(noise(x*k,z*k)-.5)*2
export { flame, lamp, lantern, lerp, masonry, metal, pale, rope, rune, wood, granite }
