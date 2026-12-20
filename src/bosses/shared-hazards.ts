import * as T from 'three/webgpu'
import { atan, attribute, cameraPosition, cos, dot, float, mix as blend, normalWorld, positionGeometry, positionWorld, sin, smoothstep, varying, vec2, vec3 } from 'three/tsl'
import type { Combat } from '../combat'
import type { Target } from '../contracts'
import { clamp, mix } from '../geometry'
import { clock, sample } from '../weather'
import type { Hazards, Warning } from './kit'
import type { Sparks } from './shared-sparks'

/*
 * Bodenzeichen: ein Viereck pro Fläche, ein Zeichenvorgang für alle. Der Rand steht sofort fest, die
 * Füllung läuft in der Vorwarnzeit von innen zum Rand. Erreicht sie ihn, schlägt es ein.
 * Grelles Rot mit Querstreifen: nicht parierbar. Andere Farben: ausweichen oder parieren.
 */
const capacity=44,bolts=48
const Form={circle:0,wave:1,line:2,cone:3}
/** Fallende Flanke: 1 unter `low`, 0 über `high`. */
const drop=(high:number,low:number,x:T.Node<'float'>)=>smoothstep(low,high,x).oneMinus()
type Field={form:number,x:number,z:number,angle:number,a:number,b:number,from:number,to:number,w:Warning,
  age:number,struck:boolean,wait:number,done:boolean,tint:T.Color,seed:number}
type Bolt={at:T.Vector3,v:T.Vector3,radius:number,life:number,w:Warning,homing:number,age:number,
  struck:boolean,back:boolean,tint:T.Color,trail:number}
export const alarm=0xff2238,ember=0xff8a3a

function signs() {
  const plane=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
  const g=new T.InstancedBufferGeometry()
  g.index=plane.index
  g.setAttribute('position',plane.getAttribute('position'))
  const [place,frame,size,tone]=['signPlace','signFrame','signSize','signTone'].map(name=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
    g.setAttribute(name,a)
    return a
  })
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false,side:T.DoubleSide})
  m.polygonOffset=true
  m.polygonOffsetFactor=m.polygonOffsetUnits=-4
  const o=attribute<'vec4'>('signPlace','vec4'),f=attribute<'vec4'>('signFrame','vec4')
  const s=attribute<'vec4'>('signSize','vec4'),c=attribute<'vec4'>('signTone','vec4')
  // Ortskoordinaten in Metern: x quer, y in Richtung `angle`.
  const local=vec2(positionGeometry.x.mul(f.x),positionGeometry.z.mul(f.y).add(f.z))
  const cs=cos(o.w),sn=sin(o.w)
  m.positionNode=vec3(o.x.add(local.x.mul(cs)).add(local.y.mul(sn)),o.y,o.z.sub(local.x.mul(sn)).add(local.y.mul(cs)))
  const q=varying(local),form=f.w,a=s.x,b=s.y,charge=s.z,heat=s.w
  const r=q.length(),phi=atan(q.x,q.y)
  const circle=r.sub(a),wave=r.sub(a).abs().sub(b)
  const line=q.x.abs().sub(a).max(q.y.sub(b.mul(.5)).abs().sub(b.mul(.5)))
  const cone=r.sub(a).max(phi.abs().sub(b).mul(r))
  const d=form.lessThan(.5).select(circle,form.lessThan(1.5).select(wave,form.lessThan(2.5).select(line,cone)))
  const along=form.lessThan(.5).select(r.div(a),form.lessThan(1.5).select(float(1),form.lessThan(2.5).select(q.y.div(b),r.div(a))))
  const strict=c.w.greaterThan(.5)
  const n=sample(positionWorld.xz.mul(.11).add(vec2(clock.mul(.021),clock.mul(-.034)))).g
  const inside=drop(.02,-.06,d)
  const rim=drop(.2,.05,d.add(.14).abs())
  const second=drop(.055,.015,d.add(.52).abs()).mul(.75)
  // Pfeile zeigen bei Streifen und Kegel die Richtung, beim Kreis laufen sie nach außen.
  const run=form.lessThan(1.5).select(r,q.y.sub(q.x.abs().mul(.55)))
  const arrows=smoothstep(.62,.86,run.mul(.42).sub(clock.mul(.9)).fract()).mul(.4)
  const hatch=smoothstep(.36,.5,q.x.add(q.y).mul(.6).fract().sub(.5).abs()).mul(strict.select(.8,0))
  const filled=drop(.035,-.02,along.sub(charge))
  const edge=drop(.09,0,along.sub(charge).abs()).mul(smoothstep(.02,.12,charge)).mul(drop(1,.94,charge))
  const body=filled.mul(n.mul(.3).add(.3)).add(.13).add(arrows.mul(filled.mul(.6).add(.4))).add(hatch.mul(.34))
  const flame=n.mul(1.5).add(sin(clock.mul(9).add(r.mul(3))).mul(.12)).mul(heat)
  const outer=d.max(0).mul(-3.4).exp().mul(smoothstep(0,.04,d)).mul(heat.mul(.8).add(.24))
  const light=rim.mul(charge.mul(1.2).add(1.7)).add(second).add(edge.mul(2.2)).add(inside.mul(flame.mul(1.9)))
  m.colorNode=blend(c.xyz.mul(.36),c.xyz.mul(light.add(.3)).add(vec3(light.sub(1.4).max(0).mul(.32))),light.add(outer).saturate())
  m.opacityNode=inside.mul(body.add(flame.mul(.5))).add(rim).add(second.mul(inside)).add(edge.mul(inside).mul(.7)).add(outer).saturate()
    .mul(smoothstep(0,.05,charge).max(heat).min(1))
  const mesh=new T.Mesh(g,m)
  mesh.frustumCulled=mesh.visible=false
  mesh.renderOrder=1
  return {mesh,place,frame,size,tone}
}

function orbs() {
  const m=new T.MeshBasicNodeMaterial({vertexColors:false,fog:false})
  const rim=dot(normalWorld,cameraPosition.sub(positionWorld).normalize()).abs()
  const swirl=sample(positionWorld.xy.mul(.4).add(clock.mul(.3))).g
  m.colorNode=blend(vec3(.55),vec3(2.6),rim.pow(1.6).mul(swirl.mul(.5).add(.6)))
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),m,bolts)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0,new T.Color())
  mesh.frustumCulled=mesh.visible=false
  mesh.count=0
  return mesh
}

export function hazards(scene:T.Scene,battle:Combat,player:T.Vector3,sparks:Sparks) {
  const fields:Field[]=[],shots:Bolt[]=[]
  const sign=signs(),orb=orbs()
  scene.add(sign.mesh,orb)
  const from=new T.Vector3(),goal=new T.Vector3(),pose=new T.Object3D(),white=new T.Color(0xffffff)
  let ground=0,owner:Target|null=null

  function add(form:number,x:number,z:number,angle:number,a:number,b:number,w:Warning,start=0,end=0) {
    if(fields.length>=capacity) fields.shift()
    fields.push({form,x,z,angle,a,b,from:start,to:end,w,age:0,struck:false,wait:0,done:false,
      tint:new T.Color(w.unblockable?alarm:w.color??ember),seed:Math.random()})
  }
  function touches(f:Field) {
    if(player.y-ground>(f.w.height??(f.form===Form.wave?.9:3.6))) return false
    const x=player.x-f.x,z=player.z-f.z,r=Math.hypot(x,z)
    if(f.form===Form.circle) return r<f.a-.12
    if(f.form===Form.wave) return Math.abs(r-f.a)<f.b+.12
    const s=Math.sin(f.angle),c=Math.cos(f.angle),u=x*c-z*s,v=x*s+z*c
    if(f.form===Form.line) return Math.abs(u)<f.a+.05 && v>-.2 && v<f.b+.1
    return r<f.a-.12 && (r<1 || Math.abs(Math.atan2(u,v))<f.b)
  }
  function strike(f:Field) {
    f.struck=true
    f.w.struck?.()
    if(f.w.quiet || f.form===Form.wave) return
    const color=f.tint,n=clamp(Math.round(6+f.a*(f.form===Form.line?f.b*.5:f.a)*.6),8,34)
    const s=Math.sin(f.angle),c=Math.cos(f.angle)
    for(let i=0;i<n;i++) {
      const u=Math.random()*2-1,v=Math.random()
      let x=f.x,z=f.z
      if(f.form===Form.line) {x+=c*u*f.a+s*v*f.b;z+=-s*u*f.a+c*v*f.b}
      else {
        const angle=f.form===Form.cone?f.angle+u*f.b:u*Math.PI,r=f.a*Math.sqrt(v)
        x+=Math.sin(angle)*r;z+=Math.cos(angle)*r
      }
      sparks.burst('shard',x,ground+.1,z,1,{color,up:7+f.a*.3,speed:1.6,size:.5,life:.62,gravity:15})
      if(i%3===0) sparks.burst('dust',x,ground+.3,z,1,{color:0x6b5c55,blend:color,up:1.6,speed:1.2,size:2.2,life:1.1,gravity:-.4})
    }
    if(f.form!==Form.line) sparks.ring(f.x,f.z,f.a*1.22,color)
  }
  function hurt(w:Warning,x:number,y:number,z:number) {
    const result=battle.wound({damage:w.damage,from:from.set(x,y,z),push:w.push??5,unblockable:w.unblockable})
    w.touched?.(result)
    return result
  }
  function step(f:Field,dt:number) {
    f.age+=dt
    const t=f.age-f.w.delay
    if(t<0) return
    if(!f.struck) strike(f)
    const hold=Math.max(f.w.hold??0,.11)
    if(f.form===Form.wave) f.a=mix(f.from,f.to,Math.min(1,t/hold))
    if(t-dt>hold || f.done) return
    f.wait-=dt
    if(f.wait>0 || !touches(f)) return
    hurt(f.w,f.x,ground,f.z)
    if(f.w.every) f.wait=f.w.every
    else f.done=true
  }
  const spent=(f:Field)=>f.age>f.w.delay+Math.max(f.w.hold??0,.11)+.42

  function fly(b:Bolt,dt:number) {
    b.age+=dt
    if(b.age<b.w.delay) return true
    if(!b.struck) {b.struck=true;b.w.struck?.()}
    const speed=b.v.length()
    if(b.back && owner) {
      goal.copy(owner.position);goal.y+=owner.height*.5
      b.v.lerp(goal.sub(b.at).setLength(speed),Math.min(1,dt*9)).setLength(speed)
      goal.copy(owner.position);goal.y+=owner.height*.5
      if(Math.hypot(goal.x-b.at.x,goal.z-b.at.z)<owner.radius+b.radius+.6) {
        owner.hit({damage:Math.round(b.w.damage*1.6),poise:34,from:from.copy(b.at),push:0,weapon:0,finisher:false})
        burst(b,1.6)
        return false
      }
    } else if(b.homing) {
      goal.copy(player);goal.y+=1.1
      b.v.lerp(goal.sub(b.at).setLength(speed),Math.min(1,dt*2.4*b.homing)).setLength(speed)
    }
    if(b.w.fall) b.v.y-=b.w.fall*dt
    b.at.addScaledVector(b.v,dt)
    b.trail-=dt
    if(b.trail<=0) {
      b.trail=.034
      sparks.burst('glow',b.at.x,b.at.y,b.at.z,1,{color:b.tint,speed:.3,size:b.radius*4.6,life:.3,shine:1.1})
      sparks.burst('shard',b.at.x,b.at.y,b.at.z,1,{color:b.tint,speed:1.5,size:b.radius*.9,life:.45,gravity:3})
    }
    if(!b.back) {
      const y=clamp(b.at.y,player.y+.35,player.y+1.5)
      if(Math.hypot(b.at.x-player.x,b.at.y-y,b.at.z-player.z)<b.radius+.34) {
        const result=hurt(b.w,b.at.x-b.v.x*.2,b.at.y,b.at.z-b.v.z*.2)
        if(result==='parry' && owner) {
          b.back=true;b.age=b.w.delay;b.life=4
          b.v.multiplyScalar(1.7);b.tint.set(0xffe08a);b.w={...b.w,fall:0}
          sparks.ring(b.at.x,b.at.z,2.6,0xffe9ad,3,b.at.y)
          return true
        }
        if(result!=='dodge') {burst(b,1);return false}
      }
    }
    if(b.at.y<ground+b.radius*.35) {
      b.at.y=ground+.1
      burst(b,1)
      b.w.landed?.(b.at.x,b.at.z)
      return false
    }
    return b.age<b.w.delay+b.life
  }
  function burst(b:Bolt,power:number) {
    sparks.burst('shard',b.at.x,b.at.y,b.at.z,Math.round(10*power),{color:b.tint,speed:8,up:2,size:.34+b.radius*.4,life:.5})
    sparks.burst('glow',b.at.x,b.at.y,b.at.z,2,{color:b.tint,speed:.4,size:b.radius*9*power,life:.26,shine:1.5})
    sparks.ring(b.at.x,b.at.z,1.6+b.radius*3*power,b.tint,1.7)
  }

  function draw() {
    const {place,frame,size,tone,mesh}=sign
    fields.forEach((f,i)=>{
      const {w}=f,hold=Math.max(w.hold??0,.11),t=f.age-w.delay
      const charge=w.delay?clamp(f.age/w.delay,0,1):1,out=clamp(1-(t-hold)/.42,0,1)
      const steady=w.hold && w.hold>.2?.52+.48*Math.max(0,1-t*3.2):1
      const heat=t<0?0:steady*out
      place.setXYZW(i,f.x,ground+.085+i*.0016,f.z,f.angle)
      if(f.form===Form.line) frame.setXYZW(i,f.a+1.4,f.b/2+1.4,f.b/2,Form.line)
      else frame.setXYZW(i,f.a+f.b*Number(f.form===Form.wave)+1.4,f.a+f.b*Number(f.form===Form.wave)+1.4,0,f.form)
      // Nach dem Einschlag verblasst auch der Rand.
      const dim=t>hold?out:1
      size.setXYZW(i,f.a,f.b,charge*dim,heat)
      tone.setXYZW(i,f.tint.r*dim,f.tint.g*dim,f.tint.b*dim,Number(!!w.unblockable))
    })
    mesh.geometry.instanceCount=fields.length
    mesh.visible=fields.length>0
    if(fields.length) for(const a of [place,frame,size,tone]) a.needsUpdate=true
    shots.forEach((b,i)=>{
      const grow=b.w.delay?clamp(b.age/b.w.delay,0,1):1
      pose.position.copy(b.at)
      pose.scale.setScalar(b.radius*(.25+.75*grow)*(1+.09*Math.sin(clock.value*23+i)))
      pose.updateMatrix()
      orb.setMatrixAt(i,pose.matrix)
      orb.setColorAt(i,b.tint)
    })
    orb.count=shots.length
    orb.visible=shots.length>0
    if(shots.length) orb.instanceMatrix.needsUpdate=orb.instanceColor!.needsUpdate=true
  }
  function update(dt:number) {
    for(let i=0;i<fields.length;i++) step(fields[i],dt)
    for(let i=fields.length-1;i>=0;i--) if(spent(fields[i])) fields.splice(i,1)
    for(let i=shots.length-1;i>=0;i--) if(!fly(shots[i],dt)) shots.splice(i,1)
    draw()
  }
  const api:Hazards={
    circle(x,z,radius,w){add(Form.circle,x,z,0,radius,0,w)},
    wave(x,z,start,end,width,w){add(Form.wave,x,z,0,start,width/2,{hold:Math.max(.3,Math.abs(end-start)/13),...w},start,end)},
    line(x,z,angle,length,width,w){add(Form.line,x,z,angle,width/2,length,w)},
    cone(x,z,angle,radius,spread,w){add(Form.cone,x,z,angle,radius,spread,w)},
    shot(at,v,radius,life,w,homing=0){
      if(shots.length>=bolts) shots.shift()
      shots.push({at:at.clone(),v:v.clone(),radius,life,w,homing,age:0,struck:false,back:false,
        tint:new T.Color(w.unblockable?alarm:w.color??ember).lerp(white,.12),trail:0})
    },
    clear(){fields.length=shots.length=0;draw()}
  }
  return {...api,update,
    /** Kampfplatz wechseln: Bodenhöhe und der Boss, zu dem parierte Geschosse zurückfliegen. */
    bind(y:number,boss:Target|null){ground=y;owner=boss}}
}
