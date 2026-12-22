import * as T from 'three/webgpu'
import { clamp } from './geometry'

// Rock, Umhang, Bänder und Haar als Ketten aus Punkten. Gerechnet wird in einem Rahmen, der mit Nami wandert:
// Tempo wirkt nur als Fahrtwind, deshalb reißt im Flug nichts ab.

type Kind={prefix:string,count:number,/** Rückstellung zur gebauten Form. */stiff:number,/** Luftwiderstand. */drag:number,gravity:number,
  /** Abstand zu Überwurf und Schal. */off?:number,/** Beine halten den Stoff ab. */thighs?:boolean,/** 0: folgt der Neigung des Körpers, 1: hängt immer lotrecht. */plumb?:number,/** Größter Knick je Gelenk. */bend:number,end?:readonly [number,number,number]}
const each=(name:string,list:readonly (string|number)[])=>list.map(i=>`${name}${i}`)
const kinds:readonly (Omit<Kind,'prefix'> & {names:string[]})[]=[
  {names:[-1,1].flatMap(s=>each(`Skirt${s}_`,[0,1,2])),count:2,stiff:18,drag:2.8,gravity:4,bend:.9,thighs:true},
  {names:each('Cape',[0,1,2]),count:3,stiff:5,drag:2.6,gravity:6,off:.012,thighs:true,plumb:.6,bend:.55},
  {names:[-1,1].map(s=>`Silk${s}`),count:6,stiff:2.6,drag:3.4,gravity:1.3,off:.05,thighs:true,plumb:1,bend:.5},
  {names:['Pony'],count:4,stiff:8,drag:2,gravity:6,off:.07,plumb:.8,bend:.6},
  {names:each('Lock',[-1,1]),count:1,stiff:24,drag:1.8,gravity:4,plumb:.5,bend:.8,end:[0,-.24,.03]}
]

/** Halbe Breite und Tiefe von Rock, Überwurf und Schal in der Höhe y über der Hüfte. */
function girth(y:number):[number,number] {
  if(y<.18) return [.345,.25]
  if(y<.46) {const t=(y-.18)/.28;return [.345-.055*t,.25-.055*t]}
  const t=(y-.46)/.2
  return [.29-.1*t,.212-.04*t]
}

export function cloth(rig:T.Object3D,joint:(name:string)=>T.Object3D) {
  const coat=joint('Coat')
  const legs=[-1,1].map(s=>({hip:joint(`Leg${s}`),knee:joint(`Knee${s}`),foot:joint(`Foot${s}`),a:new T.Vector3(),b:new T.Vector3(),c:new T.Vector3()}))
  const chains=kinds.flatMap(({names,...kind})=>names.map((prefix,n)=>{
    const bones=Array.from({length:kind.count},(_,i)=>joint(kind.count===1?prefix:prefix==='Pony'?`Pony${i}`:`${prefix}_${i}`))
    const rest=bones.map((_,i)=>i+1<bones.length?bones[i+1].position.clone():kind.end?new T.Vector3(...kind.end):bones[i].position.clone())
    return {kind,bones,seed:n*1.7+prefix.length,rest,length:rest.map(v=>v.length()),way:rest.map(v=>v.clone().normalize()),
      root:new T.Vector3(),turn:new T.Quaternion(),aim:new T.Quaternion(),points:rest.map(()=>new T.Vector3()),speed:rest.map(()=>new T.Vector3())}
  }))
  const air=new T.Vector3(),old=new T.Vector3(),dir=new T.Vector3(),goal=new T.Vector3(),tmp=new T.Vector3(),line=new T.Vector3()
  const q=new T.Quaternion(),swing=new T.Quaternion(),straight=new T.Quaternion(),level=new T.Quaternion(),back=new T.Matrix4(),home=new T.Matrix4(),scale=new T.Vector3()
  const place=new T.Vector3(),last=new T.Vector3()
  let ready=false

  function push(p:T.Vector3,a:T.Vector3,b:T.Vector3,r:number) {
    line.subVectors(b,a);tmp.subVectors(p,a)
    const k=clamp(tmp.dot(line)/Math.max(1e-6,line.lengthSq()),0,1)
    tmp.addScaledVector(line,-k)
    const d=tmp.length()
    if(d<r && d>1e-5) p.addScaledVector(tmp,(r-d)/d)
  }
  function step(h:number,t:number,floor:number) {
    for(const c of chains) {
      const {kind,points,speed,length,way}=c
      const pull=1-Math.exp(-kind.stiff*h*3),slow=1-Math.exp(-kind.drag*h)
      q.copy(c.aim)
      for(let i=0;i<points.length;i++) {
        const p=points[i],v=speed[i],from=i?points[i-1]:c.root
        old.copy(p)
        // Flattern: jede Stelle spürt den Fahrtwind etwas später.
        const gust=Math.sin(t*(5+.5*air.length())+c.seed*2.3-i*1.15)*(.35+.13*air.length())
        v.x+=(air.x+gust*.7-v.x)*slow;v.z+=(air.z+gust*.45-v.z)*slow
        v.y+=(air.y*.8+gust*.12-v.y)*slow-kind.gravity*h
        p.addScaledVector(v,h)
        goal.copy(way[i]).applyQuaternion(q).multiplyScalar(length[i]).add(from)
        p.lerp(goal,pull)
        if(kind.thighs) for(const l of legs) {push(p,l.a,l.b,.128);push(p,l.b,l.c,.1)}
        if(kind.off!==undefined) {
          tmp.copy(p).applyMatrix4(back)
          if(tmp.y>-.24 && tmp.y<.66) {
            const [w,d]=girth(tmp.y),k=Math.hypot(tmp.x/(w+kind.off),tmp.z/(d+kind.off))
            if(k<1 && k>.05) {tmp.x/=k;tmp.z/=k;p.copy(tmp.applyMatrix4(home))}
          }
        }
        if(p.y<floor) p.y=floor
        dir.subVectors(p,from).normalize()
        swing.setFromUnitVectors(goal.copy(way[i]).applyQuaternion(q),dir)
        // Kein Glied knickt schärfer ab, als Stoff und Haar es tun.
        const angle=2*Math.acos(Math.min(1,Math.abs(swing.w))),most=i?kind.bend:kind.bend+.8
        if(angle>most) {swing.slerp(straight,1-most/angle);dir.copy(goal).applyQuaternion(swing)}
        p.copy(from).addScaledVector(dir,length[i])
        v.subVectors(p,old).divideScalar(h).clampLength(0,14)
        q.premultiply(swing)
      }
    }
  }
  /** Nach der Körperhaltung aufrufen. `velocity` in der Welt. */
  return (dt:number,t:number,velocity:T.Vector3)=>{
    rig.updateMatrixWorld(true)
    place.setFromMatrixPosition(rig.matrixWorld)
    const jump=place.distanceTo(last)>3
    last.copy(place)
    back.copy(coat.matrixWorld).setPosition(tmp.setFromMatrixPosition(coat.matrixWorld).sub(place))
    home.copy(back);back.invert()
    for(const l of legs) {
      l.a.setFromMatrixPosition(l.hip.matrixWorld).sub(place);l.b.setFromMatrixPosition(l.knee.matrixWorld).sub(place);l.c.setFromMatrixPosition(l.foot.matrixWorld).sub(place)
    }
    for(const c of chains) {
      const parent=c.bones[0].parent!
      parent.matrixWorld.decompose(tmp,c.turn,scale)
      // Lotrechte Richtung: nur die Drehung um die Hochachse bleibt.
      level.set(0,c.turn.y,0,c.turn.w)
      if(level.lengthSq()>1e-4) c.aim.copy(c.turn).slerp(level.normalize(),c.kind.plumb??0)
      else c.aim.copy(c.turn)
      c.root.copy(c.bones[0].position).applyMatrix4(parent.matrixWorld).sub(place)
      if(!ready || jump) {
        let from=c.root
        c.points.forEach((p,i)=>{p.copy(c.rest[i]).applyQuaternion(c.aim).add(from);c.speed[i].set(0,0,0);from=p})
      }
    }
    ready=true
    const pace=velocity.length()
    air.copy(velocity).multiplyScalar(-Math.min(1,10/Math.max(pace,1)))
    const steps=clamp(Math.ceil(dt/.011),1,5),h=Math.min(dt,.055)/steps
    if(h>1e-4) for(let n=0;n<steps;n++) step(h,t+n*h,.02)
    for(const c of chains) {
      q.copy(c.turn)
      c.bones.forEach((bone,i)=>{
        dir.subVectors(c.points[i],i?c.points[i-1]:c.root).normalize()
        swing.setFromUnitVectors(goal.copy(c.way[i]).applyQuaternion(q),dir)
        // Drehung der Welt in die Achsen des Vorgängers übersetzen.
        bone.quaternion.copy(q).invert()
        q.premultiply(swing)
        bone.quaternion.multiply(q)
      })
    }
  }
}
