import { tau, type Point } from '../geometry'
import { lerp, type Kit } from './kit'
import { as, blend, flame, lamp, masonry, metal, paper, plaster, planks, rock, shade, shell, straw, surface, tile, wood, type Dye } from './stuff'

// Zimmermannsarbeit: Dächer, Fachwerk, Treppen, Laternen und Hausrat. Alle Orte bauen hieraus.

export const gold=metal(0xe8a93c),iron=metal(0x3d3a46),bronze=metal(0x8a6a3a),rope=straw(0xb98f55)
export const ink=wood(0x33222a),oak=wood(0x7a4429),pine=wood(0xa8693c),lacquer=wood(0x9c2519),pale=wood(0xc99a68)
export const granite=masonry(0x7d7a80),fieldstone=rock(0x757078),cream=plaster(0xf3e2c4),amber=lamp(0xffa83e)
export const sides=[-1,1] as const

export type Look={post:Dye,wall:Dye,sill:Dye,stone:Dye,roof:Dye,ridge:Dye,door:Dye,glow:Dye,accent:Dye}
export const look=(part:Partial<Look>):Look=>({post:ink,wall:cream,sill:oak,stone:granite,roof:tile(0x2f4a5c),ridge:tile(0x1f2c3a),
  door:lacquer,glow:paper(0xffcf8a),accent:gold,...part})

/* ---------- Dächer ---------- */

export type Roof={kind:'hip'|'irimoya'|'gable',w:number,d:number,h:number,over?:number,lift?:number,sag?:number,
  roof:Dye,ridge:Dye,trim:Dye,under?:Dye,gable?:Dye,thick?:number,fine?:boolean,crown?:boolean}
/** Geschwungenes Dach über einem Grundriss w × d. `y` ist die Oberkante der Wand. Gibt die Firsthöhe zurück. */
export function roof(kit:Kit,y:number,o:Roof) {
  const {w,d,h,over=.9,lift=.35,sag=.42,thick=.16,fine=true}=o
  const W=w/2+over,D=d/2+over,under=o.under??as(shade(o.trim,.9),surface.planks)
  const g=o.kind==='hip'?1:o.kind==='gable'?0:.5
  const peak=o.kind==='hip'?Math.max(.25,W-D):0,gableW=o.kind==='gable'?W:W-g*D+.35
  const rise=(t:number)=>h*(t*(1-sag)+t*t*sag)
  const eave=y-rise(over/D)+.06
  const half=(t:number)=>o.kind==='hip'?W+(peak-W)*t:t<=g?W-t*D:gableW
  const curl=(u:number,t:number)=>lift*Math.abs(u)**3*Math.max(0,1-t*1.6)**2
  const front=(s:number,a:number,b:number,drop=0)=>(u:number,v:number):Point=>{
    const t=a+(b-a)*v,k=u*2-1
    return [half(t===g&&a===g?t+1e-6:t)*k,eave+rise(t)+curl(k,t)-drop,s*D*(1-t)]
  }
  const side=(s:number,drop=0)=>(u:number,v:number):Point=>{
    const t=v*g,k=u*2-1
    return [s*half(t),eave+rise(t)+curl(k,t)-drop,-k*D*(1-t)]
  }
  const nu=fine?10:6
  kit.firm(()=>{
    for(const s of sides){
      if(g) kit.hull.sheet(front(s,0,g),nu,fine?5:3,o.roof,{up:true,along:0})
      if(g<1) kit.hull.sheet(front(s,g,1),4,fine?4:3,o.roof,{up:true,along:0})
      if(g) kit.hull.sheet(side(s),nu,fine?5:3,o.roof,{up:true,along:2})
    }
  })
  // Untersicht, Traufbrett und Sparrenköpfe
  for(const s of sides){
    kit.hull.sheet(front(s,0,g||1,thick),nu,2,under,{flip:s>0,along:0,turn:true})
    if(g<1&&g) kit.hull.sheet(front(s,g,1,thick),2,2,under,{flip:s>0,along:0,turn:true})
    if(g) kit.hull.sheet(side(s,thick),nu,2,under,{flip:s<0,along:2,turn:true})
    const strip=(f:(u:number,v:number)=>Point)=>(u:number,v:number):Point=>{
      const p=f(u,0)
      return [p[0],p[1]-thick*(1-v)+.01,p[2]]
    }
    kit.hull.sheet(strip(front(s,0,1)),nu,1,o.trim,{flip:s<0,turn:true})
    if(g) kit.hull.sheet(strip(side(s)),nu,1,o.trim,{flip:s<0,turn:true})
    if(fine) {
      const tails=(f:(u:number,v:number)=>Point,length:number)=>{
        const n=Math.max(4,Math.round(length/.55))
        for(let i=0;i<=n;i++){
          const u=.03+.94*i/n,a=f(u,0),b=f(.5+(u-.5)*.94,Math.min(1,over*.9/D/(g||1)))
          kit.trim.beam([a[0],a[1]-thick-.05,a[2]],[b[0],b[1]-thick-.05,b[2]],.09,.12,o.trim)
        }
      }
      tails(front(s,0,g||1),2*W)
      if(g) tails(side(s),2*D)
    }
  }
  // Gratziegel mit hochgezogenen Enden
  const r=.085+Math.min(.07,h*.012)
  if(g) for(const a of sides) for(const b of sides){
    const line:Point[]=[]
    for(let i=0;i<=6;i++){
      const p=front(b,0,g)(a>0?1:0,i/6)
      line.push([p[0],p[1]+r*.5,p[2]])
    }
    kit.hull.tube(line,r,o.ridge,7)
    const tip=line[0],q=line[1],out=[tip[0]-q[0],tip[2]-q[2]],l=Math.hypot(...out)||1
    kit.hull.tube([tip,[tip[0]+out[0]/l*.16,tip[1]+.1,tip[2]+out[1]/l*.16],[tip[0]+out[0]/l*.25,tip[1]+.32,tip[2]+out[1]/l*.25]],t=>r*(1-t*.9),o.ridge,6)
  }
  const top=eave+h,end=o.kind==='hip'?peak:gableW
  kit.hull.box(0,top+.06,0,2*end,.34,.3,o.ridge)
  kit.hull.tube([[-end-.05,top+.28,0],[end+.05,top+.28,0]],.12,o.ridge,7)
  if(o.crown!==false) for(const s of sides){
    kit.hull.tube([[s*(end-.1),top+.2,0],[s*(end+.08),top+.5,0],[s*(end-.06),top+.8,0],[s*(end-.3),top+1,0]],t=>.17*(1-t*.82),o.ridge,7)
    kit.trim.lump(s*(end+.1),top+.2,0,.09,.15,.15,gold)
  }
  if(g<1) for(const s of sides){
    const x=s*(gableW-(o.kind==='gable'?over*.8:.45))
    kit.hull.sheet((u,v)=>{
      const t=g+(1-g)*v
      return [x,eave+rise(t)-.1,(u*2-1)*D*(1-t)*(o.kind==='gable'?1-over*.2/D:.97)]
    },2,5,o.gable??cream,{flip:s>0})
    for(const b of sides) for(let i=0;i<4;i++){
      const at=(k:number):Point=>{
        const t=g+(1-g)*k/4
        return [s*gableW,eave+rise(t)-.09,b*D*(1-t)]
      }
      kit.hull.beam(at(i),at(i+1),.1,.24,o.trim)
    }
    const low=eave+rise(g+(1-g)*.55)
    kit.trim.beam([x+s*.06,eave+rise(g),0],[x+s*.06,top-.1,0],.12,.1,o.trim)
    kit.trim.beam([x+s*.06,low-.2,-D*(1-g)*.42],[x+s*.06,low-.2,D*(1-g)*.42],.1,.13,o.trim)
    kit.trim.lump(s*(gableW+.05),top-.34,0,.05,.26,.17,gold)
  }
  return top+.4
}

/** Vieleckiges Zeltdach mit geschweiften Graten. */
export function canopy(kit:Kit,x:number,y:number,z:number,o:{r:number,h:number,n:number,roof:Dye,ridge:Dye,trim:Dye,lift?:number,sag?:number,top?:number,finial?:boolean,turn?:number,fine?:boolean}) {
  const {r,h,n,lift=.3,sag=.45,top=.08,fine=true}=o,half=Math.sin(Math.PI/n)*r,reach=Math.cos(Math.PI/n)*r
  for(let i=0;i<n;i++) kit.at(x,y,z,(i+(o.turn??0))*tau/n,()=>{
    const p=(drop=0)=>(u:number,t:number):Point=>{
      const k=u*2-1,w=1-(1-top)*t
      return [half*k*w,h*(t*(1-sag)+t*t*sag)+lift*Math.abs(k)**3*(1-t)**2-drop,reach*w]
    }
    const f=p()
    kit.firm(()=>kit.hull.sheet(f,fine?6:4,fine?6:4,o.roof,{up:true,along:0}))
    kit.hull.sheet(p(.13),4,2,as(o.trim,surface.planks),{flip:true,along:0,turn:true})
    kit.hull.sheet((u,v)=>{const q=f(u,0);return [q[0],q[1]-.13*(1-v),q[2]]},4,1,o.trim,{turn:true})
    const line:Point[]=[]
    for(let j=0;j<=6;j++) line.push(f(1,j/6))
    kit.hull.tube(line,.075+h*.008,o.ridge,6)
    const [a,b,c]=line[0],l=Math.hypot(a,c)
    kit.hull.tube([line[0],[a+a/l*.14,b+.12,c+c/l*.14],[a+a/l*.18,b+.34,c+c/l*.18]],t=>.08*(1-t*.85),o.ridge,5)
    if(fine) for(let j=0;j<5;j++){
      const q=f(.1+.2*j,0),m=f(.14+.18*j,.3)
      kit.trim.beam([q[0],q[1]-.17,q[2]],[m[0],m[1]-.17,m[2]],.08,.1,o.trim)
    }
  })
  if(o.finial!==false){
    kit.hull.lathe(x,y+h-.1,z,[[r*top*1.5,0],[r*top*1.3,.2],[.12,.34],[.2,.5],[.2,.62],[.06,.78],[.04,1.3],[0,1.5]],o.ridge,10,true)
    kit.trim.orb(x,y+h+.72,z,.17,gold)
  }
}

/* ---------- Wände und Häuser ---------- */

/** Felder einer Fachwerkwand: p Putz, w Papierfenster, l Gitterfenster, d Schiebetür, b Bretter, r Rundfenster, o offen. */
export function facade(kit:Kit,w:number,h:number,bays:string,k:Look) {
  const n=bays.length,step=w/n
  for(let i=0;i<=n;i++){
    if(bays[i-1]==='o'&&bays[i]==='o') continue
    kit.hull.box(-w/2+i*step,h/2,0,.19,h,.24,k.post)
  }
  kit.hull.box(0,h-.12,.02,w+.2,.24,.28,k.post)
  for(let i=0;i<n;i++){
    const x=-w/2+(i+.5)*step,c=bays[i],u=step-.18
    if(c!=='o'&&c!=='d') kit.hull.box(x,.1,.02,step,.2,.27,k.post)
    if(c==='o') continue
    if(c==='p'||c==='r'||c==='w'||c==='l'){
      const low=c==='w'?.78:c==='l'?1.15:h-.24,top=c==='w'?Math.min(h-.5,2.5):c==='l'?Math.min(h-.55,2.2):h-.24
      kit.hull.box(x,low/2,0,u,low,.12,k.wall)
      if(top<h-.3) kit.hull.box(x,(top+h-.2)/2,0,u,h-.2-top,.12,k.wall)
      if(c==='w'||c==='l'){
        kit.glow.box(x,(low+top)/2,0,u-.12,top-low,.07,k.glow)
        for(const s of sides) {
          kit.trim.box(x,(s<0?low:top),.05,u,.1,.18,k.sill)
          kit.trim.box(x+s*(u/2-.05),(low+top)/2,.05,.09,top-low,.15,k.sill)
        }
        if(c==='l') for(let j=1;j<6;j++) kit.trim.box(x-u/2+j*u/6,(low+top)/2,.08,.05,top-low,.06,k.post)
        else kit.trim.box(x,(low+top)/2,.05,.06,top-low,.11,k.sill)
      }
      if(c==='r'){
        const y=h*.55,a=Math.min(u*.36,.62)
        kit.at(x,y,.07,0,()=>{
          kit.glow.lathe(0,0,0,[[0,0],[a,0]],k.glow,20)
          kit.trim.tube(Array.from({length:21},(_,j):Point=>[Math.sin(j*tau/20)*a,0,Math.cos(j*tau/20)*a]),.06,k.sill,6)
          for(const s of sides) kit.trim.beam([-a,.03,s*a*.33],[a,.03,s*a*.33],.04,.04,k.post)
          kit.trim.beam([0,.03,-a],[0,.03,a],.04,.04,k.post)
        },Math.PI/2)
      }
    }else if(c==='b'){
      const m=Math.max(3,Math.round(u/.26))
      for(let j=0;j<m;j++) kit.hull.box(x-u/2+(j+.5)*u/m,h/2,j%2?.02:0,u/m-.01,h-.2,.09,kit.vary(k.wall,.2))
    }else if(c==='d'){
      const top=Math.min(h-.4,2.25)
      kit.hull.box(x,(top+h-.2)/2,0,u,h-.2-top,.12,k.wall)
      kit.hull.box(x,top,.04,u+.1,.16,.26,k.sill)
      for(const s of sides){
        const a=x+s*u*.25
        kit.glow.box(a,top*.62,s*.03,u*.46,top*.62,.05,k.glow)
        kit.hull.box(a,top*.16,s*.03,u*.48,top*.31,.07,k.door)
        for(const t of sides) kit.trim.box(a+t*u*.23,top/2,s*.03,.07,top,.1,k.door)
        kit.trim.box(a,top*.31,s*.03,u*.48,.07,.1,k.door)
        kit.trim.lump(x+s*.09,top*.48,.11,.03,.07,.03,gold)
      }
      kit.hull.box(x,.06,.3,u+.2,.14,.5,k.stone)
    }
  }
  if(h>2.9) kit.trim.box(0,h*.82,.06,w,.11,.18,k.sill)
}

export type House={w:number,d:number,h:number,front:string,back?:string,side:string,look:Look,roof:Roof['kind']|'none',rise?:number,
  over?:number,lift?:number,base?:number,solid?:boolean,fine?:boolean}
/** Haus mit Steinsockel bis unter den Hang. Gibt Wandoberkante und First zurück. */
export function house(kit:Kit,o:House) {
  const {w,d,h,look:k,base=.36}=o,{low,high}=kit.span(w+.6,d+.6)
  const y=Math.max(0,high)+base
  kit.hull.box(0,(low-.6+y)/2,0,w+.6,y-low+.6,d+.6,k.stone,.965)
  kit.hull.box(0,y-.05,0,w+.75,.16,d+.75,shade(k.stone,1.16))
  kit.solid(0,(low-.6+y)/2,0,w+.7,y-low+.6,d+.7)
  kit.at(0,y,0,0,()=>{
    for(const [yaw,span,depth,bays] of [[0,w,d,o.front],[Math.PI,w,d,o.back??o.side],[Math.PI/2,d,w,o.side],[-Math.PI/2,d,w,o.side]] as const)
      kit.at(Math.sin(yaw)*depth/2,0,Math.cos(yaw)*depth/2,yaw,()=>facade(kit,span,h,bays,k))
    if(o.solid!==false) kit.solid(0,h/2,0,w+.2,h,d+.2)
  })
  let top=y+h
  if(o.roof!=='none') top=roof(kit,y+h,{kind:o.roof,w,d,h:o.rise??Math.min(w,d)*.46,over:o.over,lift:o.lift,roof:k.roof,ridge:k.ridge,trim:k.sill,gable:k.wall,fine:o.fine})
  if(y-kit.ground(0,d/2+1.2)>.32) steps(kit,0,d/2+.36,1.6,y,k.stone)
  return {y,top,wall:y+h}
}

/** Stufen von der Kante (Höhe y) nach vorn bis auf den Boden. Oben glatt begehbar. */
export function steps(kit:Kit,x:number,z:number,w:number,y:number,c:Dye,depth=.34) {
  let n=1
  while(n<60 && y-n*.2>kit.ground(x,z+n*depth)) n++
  for(let i=0;i<n;i++){
    const top=y-i*.2,v=z+(i+.5)*depth,low=Math.min(kit.ground(x-w/2,v),kit.ground(x+w/2,v))-.3
    kit.hull.box(x,(top-.2+low)/2,v,w+i*.03,top-.2-low,depth+.02,kit.vary(c,.1))
    kit.hull.box(x,top-.235,v+.02,w+i*.03+.06,.07,depth+.03,kit.vary(shade(c,1.14),.08))
  }
  const run=z+n*depth
  kit.ramp([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y-n*.2,run],[x-w/2,y-n*.2,run])
}

/** Frei stehende Treppe oder Rampe aus Dielen von a nach b, Breite w, optional mit Geländer. */
export function flight(kit:Kit,a:Point,b:Point,w:number,c:Dye,rail:Dye|null=null) {
  const n=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/.34)),yaw=Math.atan2(b[0]-a[0],b[2]-a[2])
  const ox=Math.cos(yaw)*w/2,oz=-Math.sin(yaw)*w/2
  for(const s of sides) kit.hull.beam([a[0]+ox*s*.92,a[1]-.14,a[2]+oz*s*.92],[b[0]+ox*s*.92,b[1]-.14,b[2]+oz*s*.92],.1,.2,shade(c,.75))
  for(let i=0;i<=n;i++){
    const p=lerp(a,b,i/n)
    kit.at(p[0],p[1]-.04,p[2],yaw,()=>kit.hull.box(0,0,0,w,.07,.27,kit.vary(c,.2)))
  }
  kit.ramp([a[0]-ox,a[1],a[2]-oz],[a[0]+ox,a[1],a[2]+oz],[b[0]+ox,b[1],b[2]+oz],[b[0]-ox,b[1],b[2]-oz])
  if(rail) for(const s of sides) railing(kit,[a[0]+ox*s,a[1],a[2]+oz*s],[b[0]+ox*s,b[1],b[2]+oz*s],rail)
}

/** Geländer, hält auch fest. */
export function railing(kit:Kit,a:Point,b:Point,c:Dye,h=.92) {
  const run=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.max(1,Math.round(run/1.3))
  for(let i=0;i<=n;i++){
    const p=lerp(a,b,i/n)
    kit.hull.box(p[0],p[1]+h/2,p[2],.11,h+.12,.11,c)
    kit.trim.lump(p[0],p[1]+h+.1,p[2],.085,.1,.085,gold)
  }
  for(const k of [.48,.97]) kit.hull.beam([a[0],a[1]+h*k,a[2]],[b[0],b[1]+h*k,b[2]],.07,k>.5?.09:.06,c)
  const m=lerp(a,b,.5)
  kit.at(m[0],m[1]+h/2,m[2],Math.atan2(b[0]-a[0],b[2]-a[2]),()=>kit.solid(0,0,0,.12,h+Math.abs(b[1]-a[1])*.3,run))
}

/** Dielenboden mit Balken darunter. Oberkante y, begehbar. */
export function deck(kit:Kit,x:number,y:number,z:number,w:number,d:number,c:Dye,legs:Dye|null=null,along=true) {
  const boards=as(c,surface.planks)
  kit.hull.box(x,y-.06,z,w,.12,d,boards)
  kit.solid(x,y-.1,z,w,.2,d)
  for(const s of sides) if(along) kit.hull.box(x+s*(w/2-.12),y-.22,z,.16,.22,d,shade(c,.7));else kit.hull.box(x,y-.22,z+s*(d/2-.12),w,.22,.16,shade(c,.7))
  if(!legs) return
  const nx=Math.max(1,Math.round(w/2.6)),nz=Math.max(1,Math.round(d/2.6))
  for(let i=0;i<=nx;i++) for(let j=0;j<=nz;j++){
    if(nx>1&&nz>1&&i%nx&&j%nz) continue
    const u=x-w/2+.16+(w-.32)*i/nx,v=z-d/2+.16+(d-.32)*j/nz,low=kit.ground(u,v)-.5
    if(low>y-.2) continue
    kit.hull.rod([u,low,v],[u,y-.1,v],.13,.11,kit.vary(legs,.2),8)
    kit.post(u,(low+y)/2-.1,v,.13,Math.max(.1,y-low-.2))
  }
}

/** Pfosten vom Boden bis Höhe `top`, mit Steinfuß und Beschlag. */
export function pillar(kit:Kit,x:number,z:number,top:number,r:number,c:Dye,foot:Dye|null=granite) {
  const low=kit.ground(x,z)
  kit.hull.rod([x,low-.3,z],[x,top,z],r,r*.92,c,12)
  if(foot) kit.hull.lathe(x,low-.25,z,[[r*2,0],[r*1.9,.36],[r*1.35,.5],[r*1.1,.52]],foot,10)
  kit.trim.lathe(x,top-.5,z,[[r*1.02,0],[r*1.1,.02],[r*1.1,.16],[r*1.02,.18]],gold,12)
  kit.post(x,(low+top)/2,z,r,top-low)
}

/* ---------- Licht und Stoff ---------- */

export function lantern(kit:Kit,x:number,y:number,z:number,s:number,c:Dye=amber) {
  kit.trim.rod([x,y,z],[x,y-.16*s,z],.02,.02,ink,4)
  kit.glow.lathe(x,y-1.12*s,z,[[.2*s,0],[.36*s,.16*s],[.43*s,.4*s],[.43*s,.56*s],[.36*s,.8*s],[.2*s,.94*s]],c,16,true)
  for(const h of [-.18,-1.12]) kit.trim.lathe(x,y+(h-.04)*s,z,[[0,0],[.22*s,0],[.22*s,.09*s],[0,.09*s]],ink,10)
  kit.trim.rod([x,y-1.16*s,z],[x,y-1.55*s,z],.03*s,.055*s,lacquer,5)
}
const loose=(c:Dye,t:number):Dye=>({...c,s:t*9.1})
/** Hängende Stoffbahn. Oben fest, unten frei im Wind. */
export function banner(kit:Kit,x:number,y:number,z:number,w:number,h:number,c:Dye,trim:Dye=gold,yaw=0) {
  kit.at(x,y,z,yaw,()=>{
    const n=10
    kit.cloth.sheet((u,v)=>[(u-.5)*w*(1-.06*v),-h*v,.04*Math.sin(u*9)*v],4,n,(_,v)=>loose(v>.08&&v<.17||v>.86&&v<.94?trim:c,Math.min(.62,v*h*.26)),{flip:true})
    kit.trim.rod([-w/2-.12,.02,0],[w/2+.12,.02,0],.035,.035,ink,6)
  })
}
/** Geteilter Türvorhang. */
export function noren(kit:Kit,x:number,y:number,z:number,w:number,h:number,c:Dye,n=4) {
  kit.trim.rod([x-w/2-.1,y,z],[x+w/2+.1,y,z],.03,.03,ink,6)
  for(let i=0;i<n;i++) kit.cloth.sheet((u,v)=>[x-w/2+(i+.04+u*.92)*w/n,y-h*v,z],1,4,(_,v)=>loose(v>.72&&v<.86?cream:c,v*.45),{flip:true})
}
/** Segel oder Plane zwischen vier Ecken, mit Durchhang. */
export function canvas(kit:Kit,a:Point,b:Point,c:Point,d:Point,sag:number,color:Dye|((u:number,v:number)=>Dye),free=.12) {
  const f=typeof color==='function'?color:()=>color
  kit.cloth.sheet((u,v)=>{
    const p=lerp(lerp(a,b,u),lerp(d,c,u),v)
    return [p[0],p[1]-sag*4*(u*(1-u)+v*(1-v))*.5,p[2]]
  },8,8,(u,v)=>loose(f(u,v),free*16*u*(1-u)*v*(1-v)),{up:true})
}
/** Durchhängendes Seil. Gibt die Punkte zurück. */
export function cord(kit:Kit,a:Point,b:Point,sag:number,r=.025,c:Dye=rope,n=10) {
  const line=Array.from({length:n+1},(_,i):Point=>{
    const t=i/n,p=lerp(a,b,t)
    return [p[0],p[1]-sag*4*t*(1-t),p[2]]
  })
  kit.trim.tube(line,r,c,5)
  return line
}
export function garland(kit:Kit,a:Point,b:Point,sag:number,n:number,s:number,colors:Dye[]=[amber]) {
  const line=cord(kit,a,b,sag,.022,ink,n*2)
  for(let i=1;i<n*2;i+=2) lantern(kit,...line[i],s,colors[(i>>1)%colors.length])
}
export function pennants(kit:Kit,a:Point,b:Point,sag:number,colors:Dye[],size=.34) {
  const n=Math.max(4,Math.round(Math.hypot(b[0]-a[0],b[2]-a[2])/size/1.4)),line=cord(kit,a,b,sag,.018,ink,n)
  for(let i=0;i<n;i++){
    const p=line[i],q=lerp(line[i],line[i+1],.72),c=colors[i%colors.length]
    kit.cloth.sheet((u,v)=>{const e=lerp(p,q,u);return [e[0],e[1]-size*1.2*v,e[2]]},1,2,(_,v)=>loose(c,v*.5))
  }
}

export function stoneLantern(kit:Kit,x:number,z:number,s=1,c:Dye=granite,light:Dye=amber) {
  const y=kit.ground(x,z)
  kit.hull.lathe(x,y-.2,z,[[.46*s,0],[.46*s,.34*s],[.3*s,.44*s],[.17*s,.52*s],[.15*s,1.05*s],[.2*s,1.2*s],[.4*s,1.32*s],[.4*s,1.42*s]],c,8)
  kit.glow.lathe(x,y+1.22*s,z,[[.2*s,0],[.22*s,.36*s]],light,6)
  for(let i=0;i<6;i++){
    const a=i*tau/6
    kit.hull.box(x+Math.sin(a)*.25*s,y+1.4*s,z+Math.cos(a)*.25*s,.07*s,.38*s,.07*s,c)
  }
  kit.hull.lathe(x,y+1.56*s,z,[[.2*s,.02],[.52*s,0],[.54*s,.07*s],[.26*s,.26*s],[.1*s,.34*s],[.12*s,.46*s],[0,.62*s]],c,6)
  kit.post(x,y+.95*s,z,.3*s,2.1*s)
}

/** Feuer in einer Schale oder Grube. */
export function fire(kit:Kit,x:number,y:number,z:number,s:number) {
  for(let i=0;i<5;i++){
    const a=i*2.4,r=i?.2*s:0,h=s*(i?.5+.3*kit.rng():1.05)
    kit.glow.sheet((u,v)=>{
      const b=u*tau,w=s*(i?.14:.22)*Math.sin(Math.min(1,v*1.2+.12)*Math.PI)*(1-v*.55)
      return [x+Math.cos(a)*r+Math.sin(b)*w,y+h*v,z+Math.sin(a)*r+Math.cos(b)*w]
    },7,6,(_,v)=>flame(v<.35?0xffd27a:v<.7?0xff8a2a:0xe03a10))
  }
}
export function brazier(kit:Kit,x:number,z:number,s=1,c:Dye=iron) {
  const y=kit.ground(x,z)
  for(let i=0;i<3;i++){
    const a=i*tau/3
    kit.hull.rod([x+Math.sin(a)*.42*s,y-.1,z+Math.cos(a)*.42*s],[x+Math.sin(a)*.2*s,y+.85*s,z+Math.cos(a)*.2*s],.035*s,.035*s,c,6)
  }
  kit.hull.lathe(x,y+.8*s,z,[[.08*s,0],[.34*s,.1*s],[.46*s,.34*s],[.42*s,.34*s],[.3*s,.2*s]],c,12)
  fire(kit,x,y+.98*s,z,.7*s)
  kit.post(x,y+.6*s,z,.36*s,1.2*s)
}

/* ---------- Hausrat ---------- */

export function barrel(kit:Kit,x:number,y:number,z:number,s=1,c:Dye=pine) {
  kit.trim.lathe(x,y,z,[[.27*s,0],[.34*s,.22*s],[.36*s,.42*s],[.34*s,.62*s],[.27*s,.84*s],[0,.82*s]],kit.vary(c),12,true)
  for(const h of [.14,.6]) kit.trim.lathe(x,y+h*s,z,[[.335*s,0],[.35*s,.01],[.355*s,.07*s],[.34*s,.08*s]],iron,12)
}
export function crate(kit:Kit,x:number,y:number,z:number,s:number,c:Dye=pale,yaw=0) {
  kit.at(x,y+s/2,z,yaw,()=>{
    const b=as(c,surface.planks)
    kit.trim.box(0,0,0,s*.94,s*.94,s*.94,kit.vary(b,.15))
    for(const a of sides) for(const d of sides){
      kit.trim.box(a*s*.46,0,d*s*.46,s*.11,s,s*.11,shade(c,.82))
      kit.trim.box(0,a*s*.45,d*s*.47,s,s*.11,s*.08,shade(c,.9))
      kit.trim.box(a*s*.47,d*s*.45,0,s*.08,s*.11,s,shade(c,.9))
    }
  })
}
export function sack(kit:Kit,x:number,y:number,z:number,s=1,c:Dye=straw(0xc9aa78)) {
  const t=kit.rng()*tau
  kit.trim.lump(x,y+.3*s,z,.34*s,.36*s,.28*s,kit.vary(c),t)
  kit.trim.lathe(x,y+.6*s,z,[[.14*s,0],[.07*s,.07*s],[.14*s,.18*s],[0,.15*s]],kit.vary(c),8)
}
export function jar(kit:Kit,x:number,y:number,z:number,s:number,c:Dye) {
  kit.trim.lathe(x,y,z,[[.16*s,0],[.3*s,.16*s],[.34*s,.36*s],[.26*s,.56*s],[.14*s,.64*s],[.18*s,.72*s],[.12*s,.7*s]],kit.vary(c),12,true)
}
export function basket(kit:Kit,x:number,y:number,z:number,s:number,fill:Dye[]) {
  kit.trim.lathe(x,y,z,[[.26*s,0],[.36*s,.26*s],[.38*s,.28*s],[.33*s,.24*s]],straw(0xb88442),12)
  for(let i=0;i<9;i++){
    const a=i*2.4,r=.24*s*Math.sqrt(i/9)
    kit.trim.lump(x+Math.sin(a)*r,y+.3*s-r*.2,z+Math.cos(a)*r,.09*s,.085*s,.09*s,kit.vary(fill[i%fill.length],.12))
  }
}
export function table(kit:Kit,x:number,y:number,z:number,w:number,d:number,h:number,c:Dye,yaw=0) {
  kit.at(x,y,z,yaw,()=>{
    kit.hull.box(0,h-.04,0,w,.09,d,as(c,surface.planks))
    for(const a of sides) for(const b of sides) kit.trim.box(a*(w/2-.1),h/2,b*(d/2-.09),.1,h,.1,shade(c,.8))
    kit.trim.box(0,h*.3,0,w-.2,.07,.07,shade(c,.8))
    kit.solid(0,h/2,0,w,h,d)
  })
}
export function logs(kit:Kit,x:number,z:number,yaw:number,n=5,length=1.5,c:Dye=oak) {
  kit.plant(x,z,yaw,()=>{
    for(let j=0;j<3;j++) for(let i=0;i<n-j;i++){
      const u=(i-(n-j-1)/2)*.27,r=.115+kit.rng()*.02
      kit.trim.rod([u,.12+j*.23,-length/2+kit.rng()*.08],[u,.12+j*.23,length/2],r,r,kit.vary(c,.3),8)
    }
    kit.solid(0,.35,0,n*.27,.75,length)
  })
}
export function cart(kit:Kit,x:number,z:number,yaw:number,c:Dye=oak,load:()=>void=()=>{}) {
  kit.plant(x,z,yaw,()=>{
    kit.hull.box(0,.78,0,1.3,.1,2.3,as(c,surface.planks))
    for(const s of sides){
      kit.hull.box(s*.62,1.02,0,.07,.42,2.3,c)
      kit.trim.beam([s*.5,.74,1.1],[s*.36,.86,2.7],.08,.08,shade(c,.8))
      kit.at(s*.78,.56,-.2,Math.PI/2,()=>{
        kit.trim.tube(Array.from({length:17},(_,i):Point=>[Math.sin(i*tau/16)*.55,Math.cos(i*tau/16)*.55,0]),.055,ink,6)
        for(let i=0;i<8;i++) kit.trim.rod([0,0,0],[Math.sin(i*tau/8)*.53,Math.cos(i*tau/8)*.53,0],.028,.024,c,5)
        kit.trim.lump(0,0,0,.1,.1,.12,iron)
      })
    }
    kit.trim.rod([-.8,.56,-.2],[.8,.56,-.2],.05,.05,iron,6)
    load()
    kit.solid(0,.7,0,1.7,1.2,2.4)
  })
}
export function well(kit:Kit,x:number,z:number,k:Look) {
  kit.plant(x,z,kit.rng(),()=>{
    kit.hull.lathe(0,-.4,0,[[.98,0],[.94,1.16],[1.02,1.18],[1.02,1.32],[.72,1.32],[.7,.5]],k.stone,14)
    kit.hull.lathe(0,.5,0,[[0,0],[.74,0]],shell(0x2c5a72),14)
    for(const s of sides) kit.hull.box(s*.98,1.3,0,.14,2.8,.14,k.post)
    kit.hull.rod([-1.1,2.05,0],[1.1,2.05,0],.08,.08,k.sill,8)
    kit.trim.tube([[.1,2.05,.08],[.1,1.2,.08]],.02,rope,5)
    kit.trim.lathe(.1,.92,.08,[[.13,0],[.17,.28],[.14,.26]],pine,10)
    kit.at(0,2.62,0,0,()=>roof(kit,0,{kind:'gable',w:1.9,d:1.2,h:.7,over:.35,lift:.06,roof:k.roof,ridge:k.ridge,trim:k.sill,fine:false,crown:false}))
    kit.post(0,.4,0,1,1.2)
  })
}
export function fence(kit:Kit,points:[number,number][],c:Dye,h=.9,close=false) {
  for(let i=0;i<points.length-1;i++){
    const [a,b]=points[i],[p,q]=points[i+1],run=Math.hypot(p-a,q-b),n=Math.max(1,Math.round(run/(close?.22:1.5)))
    const at=(t:number,y:number):Point=>{
      const x=a+(p-a)*t,z=b+(q-b)*t
      return [x,kit.ground(x,z)+y,z]
    }
    for(let j=0;j<=n;j++) kit.trim.beam(at(j/n,-.2),at(j/n,h*(close?.86+.14*kit.rng():1)),close?.12:.1,close?.06:.1,kit.vary(c))
    const rails=Math.max(1,Math.round(run/3))
    for(let j=0;j<rails;j++) for(const y of [.36,.78]) kit.trim.beam(at(j/rails,h*y),at((j+1)/rails,h*y),.06,.09,kit.vary(c))
    const m=at(.5,h/2)
    kit.at(m[0],m[1],m[2],Math.atan2(p-a,q-b),()=>kit.solid(0,0,0,.14,h+.4,run))
  }
}
/** Kübelpflanze oder Bonsai. */
export function pot(kit:Kit,x:number,y:number,z:number,s:number,leaf:Dye,bloom:Dye|null=null,c:Dye=shell(0x2f6f78)) {
  kit.trim.lathe(x,y,z,[[.2*s,0],[.28*s,.26*s],[.32*s,.28*s],[.26*s,.24*s]],kit.vary(c),10)
  const t=kit.rng()*tau,tip:Point=[x+.12*s*Math.sin(t),y+.75*s,z+.12*s*Math.cos(t)]
  kit.trim.tube([[x,y+.2*s,z],[x-.07*s*Math.sin(t),y+.5*s,z],tip],k=>.05*s*(1-k*.5),oak,6)
  for(let i=0;i<4;i++){
    const a=t+i*2.1,r=i?.2*s:0
    kit.trim.boulder(tip[0]+Math.sin(a)*r,tip[1]+(i?.02:.14)*s-i*.05*s,tip[2]+Math.cos(a)*r,.21*s,.13*s,.2*s,kit.vary(leaf),a,.7)
    if(bloom) for(let j=0;j<3;j++) kit.trim.lump(tip[0]+Math.sin(a+j)*(r+.12*s),tip[1]+.14*s,tip[2]+Math.cos(a+j)*(r+.12*s),.045*s,.045*s,.045*s,bloom)
  }
}
export function bench(kit:Kit,x:number,z:number,w:number,yaw:number,c:Dye,cover:Dye|null=null) {
  kit.plant(x,z,yaw,()=>{
    kit.hull.box(0,.42,0,w,.1,.62,as(c,surface.planks))
    if(cover) kit.trim.box(0,.48,0,w*.82,.03,.66,as(cover,surface.straw))
    for(const s of sides) kit.trim.box(s*(w/2-.2),.2,0,.12,.44,.5,shade(c,.75))
    kit.solid(0,.24,0,w,.48,.62)
  })
}
/** Runder Torbogen oder Ring aus Keilsteinen in der xy-Ebene. `from`,`to` als Anteil des Vollkreises ab oben. */
export function arch(kit:Kit,x:number,y:number,z:number,r:number,w:number,d:number,from:number,to:number,c:Dye,n=14) {
  for(let i=0;i<n;i++){
    const a=(from+(to-from)*(i+.5)/n)*tau,half=Math.abs(to-from)*tau/n/2*(r+w/2)*.98
    kit.at(x+Math.sin(a)*r,y+Math.cos(a)*r,z,0,()=>{
      const k=.94+.12*kit.rng()
      kit.hull.box(0,0,0,half*2,w*k,d*k,kit.vary(c,.16))
      kit.solid(0,0,0,half*2,w*k,d*k)
    },0,-a)
  }
}
/** Verwitterter Stein im Boden. */
export function rubble(kit:Kit,x:number,z:number,r:number,n:number,c:Dye,size=.5) {
  for(let i=0;i<n;i++){
    const a=kit.rng()*tau,d=r*Math.sqrt(kit.rng()),s=size*(.4+kit.rng()),u=x+Math.sin(a)*d,v=z+Math.cos(a)*d
    const y=kit.ground(u,v)
    if(kit.chance(.45)) kit.at(u,y+s*.1,v,kit.rng()*tau,()=>kit.hull.box(0,0,0,s*1.2,s*.7,s*.9,kit.vary(c,.2)),kit.between(-.5,.5),kit.between(-.5,.5))
    else kit.hull.boulder(u,y,v,s*.6,s*.45,s*.55,kit.vary(c,.2),a,.6)
    if(s>.5) kit.post(u,y,v,s*.5,s*.7)
  }
}
export const mixDye=blend
export { planks }
