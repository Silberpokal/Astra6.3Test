import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { cameraPosition, cos, cross, dot, Fn, mix as blendNode, normalLocal, normalWorld, positionGeometry, positionWorld, sin, smoothstep, uniform, uv, vec2, vec3, vertexColor } from 'three/tsl'
import { clamp, mix, smooth } from './geometry'
import type { Combat } from './combat'
import type { Save } from './campaign'
import { gesture } from './choreography'
import { equipment } from './armory'
import { sound } from './chimes'
import { dragon as dragonBody } from './momo'
import { emit, playable, type PoseName, type Shot, skill, stage } from './contracts'
import { windTrails } from './resonance'
import { controls } from './controls'
import { airborne, arms, blend, C, cadence, cast, figure, gait, guard, idle, legs, P, pose, puppet, recoil, rest, ride, side, squash, stance, strike, tumble, wield } from './poses'
import { floor, ground } from './terrain'
import { clock, gust, sample, sun, traveler } from './weather'

const damp=T.MathUtils.damp
const up=T.Object3D.DEFAULT_UP
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const approach=(from:number,to:number,by:number)=>from<to?Math.min(to,from+by):Math.max(to,from-by)

function costumes() {
  const speed=uniform(0),flare=uniform(0),gale=uniform(0)
  const p=positionGeometry
  const cloth=sample(vec2(p.x.add(p.z),p.y).mul(3.6))
  const view=cameraPosition.sub(positionWorld).normalize()
  const rim=dot(view,normalWorld).abs().oneMinus().pow(3)
  const gold=vec3(1,.59,.21).mul(rim).mul(dot(normalWorld,sun).add(.31).saturate())
  function fabric(gloss:number) {
    const m=new T.MeshPhongNodeMaterial({side:T.DoubleSide,vertexColors:true,shininess:32})
    m.colorNode=vec3(cloth.g.mul(.24).add(.89))
    m.specularNode=vec3(gloss)
    m.emissiveNode=gold.mul(.83).add(vertexColor().rgb.mul(.058))
    return m
  }
  const coat=fabric(.035),silk=fabric(.12),cape=fabric(.06)
  const flicker=clock.mul(6.9).sub(p.z.mul(8))
  const ribbon=p.z.mul(speed.mul(.5).add(.66))
  silk.positionNode=p.add(vec3(sin(flicker.mul(.71)).mul(.15),sin(flicker).mul(.083),0).mul(ribbon))
  // Der Umhang schlägt vom Saum her, im Fahrtwind schneller und flacher.
  const drop=p.y.negate().max(0),rush=clock.mul(gale.mul(9).add(3.4)).sub(drop.mul(gale.mul(5).add(5)))
  cape.positionNode=p.add(vec3(sin(rush.mul(.6)).mul(.05),0,sin(rush.add(p.x.mul(5))).mul(gale.mul(.1).add(.035))).mul(drop.mul(drop).mul(2.2)))

  // Ellbogen, Knöchel und Rock biegt der Vertexshader; die Werte stehen je Teil in userData.flex.
  const state=uniform(new T.Vector4()).onObjectUpdate(({object})=>(object?.userData.flex as T.Vector4|undefined) ?? undefined)
  const spin=(v:T.Node<'vec3'>,axis:T.Node<'vec3'>,angle:T.Node<'float'>)=>{
    const c=cos(angle)
    return v.mul(c).add(cross(axis,v).mul(sin(angle))).add(axis.mul(dot(axis,v).mul(c.oneMinus())))
  }
  const hinge=(m:T.MeshPhongNodeMaterial,y:number,from:number,to:number,axis:T.Node<'vec3'>,angle:T.Node<'float'>)=>{
    m.positionNode=Fn(()=>{
      const turn=angle.mul(smoothstep(from,to,p.y.negate())).toVar()
      const pivot=vec3(0,y,0)
      normalLocal.assign(spin(normalLocal,axis,turn))
      return spin(p.sub(pivot),axis,turn).add(pivot)
    })()
    return m
  }
  const sleeve=hinge(fabric(.035),-.21,.13,.29,vec3(cos(state.y),0,sin(state.y).negate()),state.x)
  const boot=hinge(fabric(.06),-.293,.22,.3,vec3(1,0,0),state.x)
  // Der Rock liegt auf den Schenkeln auf, statt sie durchzulassen.
  const skirt=fabric(.035)
  skirt.positionNode=Fn(()=>{
    const low=smoothstep(.0,.17,p.y.negate())
    const half=smoothstep(-.13,.13,p.x),lift=blendNode(state.x,state.y,half),open=blendNode(state.z,state.w,half)
    const face=p.z.negate().div(.2).clamp(-1,1)
    const turn=lift.max(0).mul(face.max(0)).add(lift.min(0).mul(face.negate().max(0))).mul(low).mul(.94).toVar()
    normalLocal.assign(spin(normalLocal,vec3(1,0,0),turn))
    const q=spin(p,vec3(1,0,0),turn)
    const wide=open.max(0).mul(.42).add(flare.mul(.38)).mul(low)
    const wave=sin(clock.mul(17).add(p.x.mul(21)).add(p.z.mul(17))).mul(flare).mul(low).mul(.02)
    return q.add(vec3(p.x.mul(wide),flare.mul(low).mul(.13).add(wave),p.z.mul(wide).mul(.6)))
  })()
  return {coat,silk,cape,sleeve,boot,skirt,speed,flare,gale}
}

/** Lange Dreiecke quer teilen, damit sich Stoff biegen kann. Gemeinsame Kanten teilen sich gleich, also ohne Risse. */
function refine(source:T.BufferGeometry,limit:number,top:number) {
  const pos=source.getAttribute('position'),tint=source.getAttribute('color'),index=source.getIndex()!
  const points:number[]=[],colors:number[]=[]
  for(let i=0;i<pos.count;i++) {
    points.push(pos.getX(i),pos.getY(i),pos.getZ(i))
    colors.push(tint.getX(i),tint.getY(i),tint.getZ(i),1)
  }
  let faces=Array.from(index.array)
  for(let pass=0;pass<4;pass++) {
    const halves=new Map<string,number>(),next:number[]=[]
    const half=(i:number,j:number)=>{
      const y=points[i*3+1],v=points[j*3+1]
      if(Math.abs(y-v)<limit || Math.min(y,v)>top) return -1
      const key=i<j?`${i}:${j}`:`${j}:${i}`
      let k=halves.get(key)
      if(k===undefined) {
        k=points.length/3
        for(let n=0;n<3;n++) points.push((points[i*3+n]+points[j*3+n])/2)
        for(let n=0;n<4;n++) colors.push((colors[i*4+n]+colors[j*4+n])/2)
        halves.set(key,k)
      }
      return k
    }
    for(let f=0;f<faces.length;f+=3) {
      const v=[faces[f],faces[f+1],faces[f+2]],m=[half(v[0],v[1]),half(v[1],v[2]),half(v[2],v[0])]
      const ring:number[]=[]
      for(let i=0;i<3;i++) {ring.push(v[i]);if(m[i]>=0) ring.push(m[i])}
      if(ring.length===6) next.push(ring[0],ring[1],ring[5],ring[1],ring[2],ring[3],ring[5],ring[3],ring[4],ring[1],ring[3],ring[5])
      else if(ring.length===4) {
        // Vom neuen Punkt aus teilen, sonst bliebe die lange Seite stehen.
        const k=m.findIndex(n=>n>=0),a=v[k],b=v[(k+1)%3],c=v[(k+2)%3]
        next.push(a,m[k],c,m[k],b,c)
      } else if(ring.length===5) {
        const k=m.findIndex(n=>n<0),a=v[k],b=v[(k+1)%3],c=v[(k+2)%3],bc=m[(k+1)%3],ca=m[(k+2)%3]
        next.push(a,b,bc,a,bc,ca,ca,bc,c)
      } else next.push(...v)
    }
    if(!halves.size) break
    faces=next
  }
  const out=new T.BufferGeometry()
  out.setAttribute('position',new T.Float32BufferAttribute(points,3))
  out.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  out.setIndex(faces)
  out.computeVertexNormals()
  return out
}

function blink(t:number) {
  const phase=t%4.7
  return 1-.93*(1-smooth(Math.abs(phase-3.64),.015,.105))
}

export type Mood='calm'|'joy'|'fear'|'weak'|'roar'|'sad'
const moods=['joy','fear','weak','roar','sad'] as const

export async function player(scene:T.Scene,world:R.World,camera:T.PerspectiveCamera,canvas:HTMLCanvasElement,battle:Combat,save:Save) {
  const {scene:rig}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./companions.glb')
  const joints=new Map<string,T.Object3D>()
  const materials=costumes()
  rig.traverse(o=>{
    joints.set(o.name,o)
    if(o instanceof T.Mesh) {
      if(/^(Sleeve|Knee|Coat)/.test(o.name)) o.geometry=refine(o.geometry,o.name==='Coat'?.075:.05,o.name==='Coat'?.02:9)
      else o.geometry.computeVertexNormals()
      if(o.name.startsWith('Silk')) o.material=materials.silk
      else if(o.name==='Cape') o.material=materials.cape
      else if(o.name.startsWith('Sleeve')) o.material=materials.sleeve
      else if(o.name.startsWith('Knee')) o.material=materials.boot
      else if(o.name==='Coat') o.material=materials.skirt
      else o.material=materials.coat
      o.userData.flex=new T.Vector4()
      o.castShadow=o.receiveShadow=true
    }
  })
  function joint(name:string) {
    const object=joints.get(name)
    if(!object) throw new Error(`Gelenk fehlt: ${name}`)
    return object
  }
  const body3d=puppet(joint)
  const {coat}=body3d
  const momo=joint('Momo'),eyes=joint('Eyes'),hat=joint('Hat'),mantle=joint('Cape'),pony=[0,1,2,3].map(i=>joint(`Pony${i}`))
  const drake=dragonBody(momo)
  const limbs=body3d.parts.map(part=>{
    const {s,forearm}=part,palm=new T.Object3D()
    palm.position.y=-.528
    forearm.add(palm)
    // Die Lichtspur rechnet mit dem gestreckten Arm; der Unterarm hat dieselben Koordinaten.
    return {...part,palm,seal:equipment(forearm,coat,s),silk:joint(`Silk${s}`)}
  })
  const trails=windTrails(scene,battle,save,rig,drake.mouth,limbs.map((l,i)=>({s:l.s,sleeve:l.forearm,wing:drake.wingtips[i]})))
  const fight=battle.state,{intent,motion}=battle

  const shade=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,color:0x27172e})
  const dark=uniform(1)
  shade.opacityNode=uv().sub(.5).length().mul(2).oneMinus().saturate().pow(1.5).mul(.82).mul(dark)
  const shadow=new T.Mesh(new T.PlaneGeometry(1.85,1.52,8,8),shade)
  shadow.geometry.rotateX(-Math.PI/2)
  shadow.frustumCulled=false
  scene.add(rig,shadow)

  // ---------- Körper in der Welt ----------
  // `at` rechnet in festen Schritten, `p` ist der geglättete Ort für Bild, Kamera und alle anderen.
  const p=rig.position,at=new T.Vector3(),before=new T.Vector3(),shown=new T.Vector3()
  const v=new T.Vector3(),velocity=new T.Vector3(),wish=new T.Vector3(),wanted=new T.Vector3(),tmp=new T.Vector3(),tmp2=new T.Vector3()
  const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
  const capsule=world.createCollider(R.ColliderDesc.capsule(.55,.32).setTranslation(0,.87,0),body)
  const controller=world.createCharacterController(.025)
  controller.enableAutostep(.4,.24,false)
  controller.enableSnapToGround(.42)
  controller.setMaxSlopeClimbAngle(1.03)
  controller.setMinSlopeSlideAngle(1.06)
  const solid=R.QueryFilterFlags.EXCLUDE_KINEMATIC|R.QueryFilterFlags.EXCLUDE_DYNAMIC|R.QueryFilterFlags.EXCLUDE_SENSORS
  const ray=new R.Ray({x:0,y:0,z:0},{x:0,y:-1,z:0})
  function cast3(x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number) {
    ray.origin.x=x;ray.origin.y=y;ray.origin.z=z
    ray.dir.x=dx;ray.dir.y=dy;ray.dir.z=dz
    return world.castRayAndGetNormal(ray,far,true,solid,undefined,capsule)
  }
  const label=document.querySelector<HTMLElement>('#ride')

  const step=1/60
  world.timestep=step
  let accumulator=0
  let flying=false,landing=false,launch=0,grounded=true,coyote=0,hop=0,jumping=false,hops=0,sliding=0
  let direction=0,faceGoal:number|null=null,bank=0,wingsFree=true
  // Flug: Antritt, Fassrolle, Sturz und wie lange Nami schon ruhig gleitet.
  let surge=0,eager=false,rested=0,twirl=-1,twist=1,swoop=0,ease=0,pitchRide=0,hatDown=0
  let mount=0,cycle=0,air=0,pace=0,spring=0,springV=0,heavy=0,stun=0,roll=-1,flip=-1,lead=1
  let climb:{t:number,time:number,from:T.Vector3,to:T.Vector3,vault:boolean}|null=null
  let offset=0,beat=0,effort=0,drawn=1,tense=0,strafe=0,lean=0,slope=0,fastFlight=0,peak=0
  let goal:{x:number,z:number,speed:number}|null=null,goalFace:number|null=null,stuck=0
  const local=new T.Vector3() // geglättete Bewegung in Namis Blickrichtung: x rechts, z vorwärts

  const input=controls(canvas,{jump:()=>{hop=.18},ride:()=>toggle(),get flying(){return flying}})
  function mode(on:boolean,down=false) {
    flying=on;landing=down
    if(label) label.textContent=down?'Abbrechen':on?'Landen':'Momo rufen'
    document.body.classList.toggle('air',on)
  }
  /** Aufsitzen. Im Fall fängt Momo Nami auf, statt mit ihr aufzuschlagen. */
  function rise(time:number) {
    launch=time;climb=null;roll=flip=-1
    v.y=Math.max(v.y,-2)
    mode(true)
  }
  function toggle() {
    if(!playable() || stage.mode==='boss' || fight.index>=0 || (!flying && !wingsFree)) return
    if(!flying && fight.move) return
    if(!flying) rise(grounded?.8:.5)
    else {launch=0;mode(true,!landing)}
  }
  function fly(on:boolean) {
    if(on===flying && !landing) return
    if(on) rise(.8)
    else if(at.y-floor(at.x,at.z)<.6) mode(false)
    else mode(true,true)
  }
  function settle() {
    v.set(0,0,0);velocity.set(0,0,0);local.set(0,0,0)
    spring=springV=heavy=stun=coyote=hop=offset=pace=air=bank=lean=slope=accumulator=sliding=0
    climb=null;roll=flip=-1;jumping=false;hops=0;grounded=true;goal=null;goalFace=faceGoal=null
    before.copy(at);p.copy(at);shown.copy(at)
    body.setTranslation(at,true)
    eye.ready=false
    drift.ready=false
  }
  function warp(x:number,z:number) {
    mode(false)
    input.clear()
    battle.reset()
    input.view.yaw=direction=launch=mount=0
    input.view.pitch=.16;input.view.roll=input.view.swing=0
    at.set(x,floor(x,z)+.05,z)
    settle()
    world.step()
  }
  function face(yaw:number,instant=false) {
    faceGoal=yaw
    if(instant) direction=yaw
  }
  function direct(next:{x:number,z:number,speed:number}|null,yaw?:number) {
    goal=next?{...next}:null
    goalFace=yaw ?? null
    stuck=0
    if(!next && yaw!==undefined) faceGoal=yaw
  }

  // ---------- Kanten ----------
  const hull=new R.Capsule(.5,.28),still={x:0,y:0,z:0,w:1}
  // Baumstämme und die Wandkästen unter einem Dach haben oben keinen echten Tritt.
  const blunt=(c:R.Collider)=>{
    if(c.shapeType()===R.ShapeType.Cylinder) return c.radius()<.75
    const q=c.shapeType()===R.ShapeType.Cuboid?c.halfExtents():null
    return !!q && q.y>=2 && Math.max(q.x,q.z)>1.2 && Math.max(q.x,q.z)<6
  }
  function ledge(dx:number,dz:number) {
    for(const h of [1.25,.75,.45]) {
      const wall=cast3(at.x,at.y+h,at.z,dx,0,dz,.78)
      if(!wall || blunt(wall.collider) || wall.normal.y>.45 || wall.normal.x*dx+wall.normal.z*dz>-.5) continue
      const far=wall.timeOfImpact+.3,x=at.x+dx*far,z=at.z+dz*far
      const top=cast3(x,at.y+2.25,z,0,-1,0,2)
      if(!top || blunt(top.collider) || top.normal.y<.75 || top.timeOfImpact<.02) continue
      const y=at.y+2.25-top.timeOfImpact,rise=y-at.y
      if(rise<.42 || rise>2.15) continue
      // Kommt der Sprung von allein hinüber, stört kein Griff.
      if(v.y>0 && at.y+v.y*v.y/48>y+.12) return false
      if(cast3(at.x,at.y+1.2,at.z,0,1,0,Math.max(.3,rise+.55))) continue
      if(world.intersectionWithShape({x,y:y+.86,z},still,hull,solid,undefined,capsule)) continue
      climb={t:0,time:rise<.95?.3:.34+.14*rise,from:at.clone(),to:new T.Vector3(x,y+.03,z),vault:rise<.95}
      direction=Math.atan2(-wall.normal.x,wall.normal.z)
      v.set(0,0,0)
      jumping=false;flip=-1;roll=-1
      return true
    }
    return false
  }

  function takeoff(power:number) {
    v.y=power
    jumping=true
    grounded=false
    coyote=hop=0
    peak=at.y
    lead=-lead
    springV-=2.2
  }
  function land(speed:number,rushing:boolean) {
    if(speed>2.5) emit('player:land',{speed})
    springV+=clamp(speed*.95,0,20)
    if(speed>12.5) stage.shake=Math.max(stage.shake,clamp((speed-11)*.011,0,.17))
    if(speed>18.5 && !fight.move) {
      if(rushing) {roll=0;stun=0}
      else {heavy=1;stun=.42}
    }
    hops=0;flip=-1;jumping=false
  }

  function move() {
    before.copy(at)
    const held=input.read(step),free=playable()
    if(stage.mode==='training') {train();return}
    const yaw=input.view.yaw
    wish.set(held.right,0,-held.forward)
    if(wish.lengthSq()>1) wish.normalize()
    wish.applyAxisAngle(up,-yaw)
    let pacing=held.fast
    if(goal && !free) {
      const dx=goal.x-at.x,dz=goal.z-at.z,d=Math.hypot(dx,dz)
      const moved=Math.hypot(velocity.x,velocity.z)
      stuck=moved<.25?stuck+step:0
      if(stuck>2) {at.set(goal.x,floor(goal.x,goal.z)+.05,goal.z);before.copy(at)}
      if(d<.12+goal.speed*.03 || stuck>2) {goal=null;faceGoal=goalFace ?? faceGoal}
      else wish.set(dx/d,0,dz/d)
    } else if(free) goal=null
    const active=wish.lengthSq()>.01

    intent.grounded=grounded || coyote>0
    intent.flying=flying
    intent.heavy=held.heavy
    intent.guard=held.guard
    intent.dir.copy(wish)
    intent.yaw=yaw
    battle.tick(step,at)
    if(climb) {haul();world.step();return}

    hop=Math.max(0,hop-step)
    coyote=grounded?.12:Math.max(0,coyote-step)
    stun=Math.max(0,stun-step)
    if(flying) soar(held,active)
    else {
      if(hop>0 && free) {
        if((grounded || coyote>0) && (sliding<.1 || sliding>.6)) {
          if(!fight.move || battle.cancel()) {takeoff(9.7);roll=-1;stun=0}
        } else if(hops===0 && (save.skills&(1<<skill.doubleJump)) && !grounded && (!fight.move || battle.cancel())) {
          hops=1;flip=0
          takeoff(9)
        }
      }
      walk(held,active,pacing)
    }
    stepBody()
  }
  const battleTense=()=>fight.tense>0 || !!fight.move || fight.hurt>0 || fight.index>=0

  function walk(held:ReturnType<typeof input.read>,active:boolean,fast:boolean) {
    const speed=goal?goal.speed:(fast?8.9:5.1)*motion.haste
    const uphill=active?slope:0
    wanted.copy(wish).multiplyScalar(speed*motion.steer*(1-clamp(uphill*.34,-.1,.42))*(stun>0?.12:1))
    if(roll>=0) {
      // Abrollen trägt den Schwung weiter.
      wanted.set(Math.sin(direction),0,-Math.cos(direction)).multiplyScalar(mix(8.4,5.4,roll))
      roll+=step/.5
      if(roll>=1) roll=-1
    }
    const push=wanted.lengthSq(),now=v.x*v.x+v.z*v.z
    const rate=grounded?(push<.05?44:push<now*.8?34:27):(active?17:3.2)
    const dx=wanted.x-v.x,dz=wanted.z-v.z,d=Math.hypot(dx,dz),by=Math.min(1,rate*step/Math.max(d,.0001))
    v.x+=dx*by;v.z+=dz*by
    if(sliding>0) {v.x+=tmp2.x*step*16;v.z+=tmp2.z*step*16}
    if(motion.lift) {v.y=motion.lift;motion.lift=0;grounded=false;coyote=0;jumping=false}
    if(motion.fall>0) v.y=-motion.fall
    else {
      // Steigen weich, Fallen schwer; loslassen kürzt den Sprung, am Scheitel hängt er kurz.
      let pull=v.y>0?23.5:34
      if(jumping && v.y>0 && !held.hop) pull=52
      else if(jumping && held.hop && Math.abs(v.y)<2.1) pull=15
      v.y=Math.max(-27,v.y-pull*motion.hang*step)
      if(motion.hang<.2) v.y*=Math.exp(-step*6)
    }
    if(grounded && v.y<0) v.y=Math.max(v.y,-1.2)
    wanted.copy(v).add(motion.lunge)
  }

  function soar(held:ReturnType<typeof input.read>,active:boolean) {
    launch=Math.max(0,launch-step)
    const clear=at.y-floor(at.x,at.z),high=smooth(clear,14,70),pitch=input.view.pitch
    // Blick deutlich nach unten oder oben und vorwärts: Sturzflug und Steigflug.
    const dive=held.forward>.2?smooth(pitch,.42,1.05)-smooth(-pitch,.06,.55):0
    const cruise=held.fast?mix(27,50,high):15.5
    // Losrasen beginnt mit einem kräftigen Flügelschlag.
    rested=Math.max(0,rested-step)
    if(held.fast && !eager && active && rested<=0 && !landing) kick(1)
    eager=held.fast
    surge=Math.max(0,surge-step*.85)
    swoop=damp(swoop,landing?0:smooth(dive,.15,.8),4,step)
    const calm=!held.fast && !landing && clear>16 && Math.abs(held.rise)<.1 && now0()>9 && surge<=0 && Math.abs(bank)<.4
    ease=calm?Math.min(6,ease+step):Math.max(0,Math.min(ease,4.4)-step*3)
    const speed=cruise*(1+.42*Math.max(0,dive)-.16*Math.max(0,-dive)+.34*surge)*(landing?.45:1)
    if(goal) wanted.copy(wish).multiplyScalar(goal.speed)
    else wanted.copy(wish).multiplyScalar(speed)
    const now=Math.hypot(v.x,v.z),target=Math.hypot(wanted.x,wanted.z)
    // Schwung aus dem Sturzflug trägt noch lange weiter.
    const grip=target>now?2+2.4*surge:active?.62:1.9
    // Richtung schneller als Tempo: Momo legt sich in die Kurve und trägt seinen Schwung hindurch.
    if(active && now>4) {
      const from=Math.atan2(v.x,-v.z),turn=wrap(Math.atan2(wanted.x,-wanted.z)-from)
      const by=clamp(turn*(1-Math.exp(-step*3.4)),-step*2.5,step*2.5),size=now+(target-now)*(1-Math.exp(-step*grip))
      v.x=Math.sin(from+by)*size;v.z=-Math.cos(from+by)*size
      if(Math.abs(turn)>2.2) {v.x=damp(v.x,wanted.x,2.6,step);v.z=damp(v.z,wanted.z,2.6,step)}
    } else {v.x=damp(v.x,wanted.x,grip+1.2,step);v.z=damp(v.z,wanted.z,grip+1.2,step)}
    // Ohne Maus lenkt die Seitwärtstaste die Kamera mit, so fliegt man mit einem Daumen.
    if(held.forward>.2 && held.looked>.35) input.view.yaw+=held.right*step*(held.loose?1.25:.85)
    let climbing=held.rise*(held.fast?24:12.5)-dive*now*.62
    if(landing) climbing=-clamp(clear*2.4,2.2,27)
    else if(launch>0) climbing=Math.max(climbing,9.5)
    else {
      // Vor einem Hang steigt Momo von selbst.
      const ahead=1.15,next=Math.max(floor(at.x+v.x*ahead,at.z+v.z*ahead),floor(at.x+v.x*ahead*.45,at.z+v.z*ahead*.45))
      const gap=at.y-next-2.6
      if(gap<0 && held.rise>=0) climbing=Math.max(climbing,Math.min(34,-gap*2.6))
    }
    v.y=damp(v.y,climbing,landing?5:4.2,step)
    const roof=Math.max(300,floor(at.x,at.z)+110)
    v.y=Math.min(v.y,Math.max(0,roof-at.y)*1.4)
    wanted.copy(v)
  }

  const now0=()=>Math.hypot(v.x,v.z)
  function kick(power:number) {
    surge=power
    rested=1.6
    beat=Math.ceil(beat/(2*Math.PI))*2*Math.PI-.4
    const push=9*power
    v.x+=Math.sin(direction)*push;v.z-=Math.cos(direction)*push
    stage.shake=Math.max(stage.shake,.07*power)
    sound.gust(1.5,.85*power,980)
  }
  /** Fassrolle im Flug: weicht zur Seite aus und gibt Schwung. */
  function trick() {
    if(!flying || landing || twirl>=0 || mount<.8) return
    const side=wish.x*Math.cos(direction)+wish.z*Math.sin(direction)
    twist=Math.abs(side)>.2?Math.sign(side):-twist
    twirl=0
    v.x+=Math.cos(direction)*twist*13;v.z+=Math.sin(direction)*twist*13
    kick(.8)
  }

  function stepBody() {
    const rising=v.y>.5 || jumping && v.y>0
    if(rising || flying && !landing) controller.disableSnapToGround()
    else if(grounded) controller.enableSnapToGround(.42)
    else controller.enableSnapToGround(.05)
    const asked=wanted.y*step
    wanted.multiplyScalar(step)
    controller.computeColliderMovement(capsule,wanted,R.QueryFilterFlags.EXCLUDE_SENSORS)
    const delta=controller.computedMovement(),fallen=-v.y
    at.x+=delta.x;at.y+=delta.y;at.z+=delta.z
    // Notanker: nie unter das Gelände, auch nicht bevor eine neue Kachel in der Physik steht.
    const base=ground(at.x,at.z),water=at.y<-.31
    if(at.y<base-.3) at.y=base+.03
    if(water) at.y=Math.max(at.y,-.31)
    const was=grounded,touch=controller.computedGrounded() || water || at.y<=base+.03
    if(v.y>0 && delta.y<asked-.004 && !touch) {v.y*=.2}
    grounded=touch && !rising && !(flying && !landing && (launch>0 || v.y>-.4))

    // Steile Wände geben keinen Halt.
    let steep=false
    const under=cast3(at.x,at.y+.5,at.z,0,-1,0,1.5)
    if(under && under.normal.y<.5 && !water) {
      steep=grounded && !flying
      const n=Math.hypot(under.normal.x,under.normal.z)||1
      tmp2.set(under.normal.x/n,0,under.normal.z/n)
    }
    sliding=steep?sliding+step:0
    const fx=Math.sin(direction),fz=-Math.cos(direction)
    const tilt=under && under.normal.y>.35?-(under.normal.x*fx+under.normal.z*fz)/under.normal.y:0
    slope=damp(slope,grounded?clamp(tilt,-1.2,1.2):0,9,step)
    peak=grounded?at.y:Math.max(peak,at.y)

    if(grounded) {
      if(!was || v.y<-3) {
        if(flying) {springV+=4.5;emit('player:land',{speed:4});mode(false)}
        else if(fallen>2) land(fallen,Math.hypot(v.x,v.z)>2.4 || wish.lengthSq()>.1)
      }
      if(flying) mode(false)
      if(v.y<0) v.y=steep?Math.max(v.y,-9):0
      if(!rising) jumping=false
    } else if(!flying && wish.lengthSq()>.1 && v.y<6.5 && (!fight.move) && free()) {
      tmp.copy(wish).normalize()
      ledge(tmp.x,tmp.z)
    }

    velocity.subVectors(at,before).divideScalar(step)
    // Treppenstufen federn im Bild nach, statt zu springen.
    const run=Math.hypot(at.x-before.x,at.z-before.z),jump=at.y-before.y
    if(grounded && was) offset-=Math.sign(jump)*Math.max(0,Math.abs(jump)-run*1.05-.012)
    offset=clamp(offset*Math.exp(-step*13),-.42,.42)
    // An Wänden nicht weiter anschieben.
    if(Math.hypot(velocity.x,velocity.z)<Math.hypot(wanted.x,wanted.z)/step*.35) {v.x=mix(v.x,velocity.x,.5);v.z=mix(v.z,velocity.z,.5)}
    body.setNextKinematicTranslation(at)
    world.step()
    smoothing()
  }
  const free=()=>playable()

  function haul() {
    const c=climb!
    c.t=Math.min(1,c.t+step/c.time)
    const rise=c.vault?smooth(c.t,0,.7):smooth(c.t,.1,.68),across=c.vault?smooth(c.t,.15,1):smooth(c.t,.5,.95)
    at.set(mix(c.from.x,c.to.x,across),mix(c.from.y,c.to.y,rise)+(c.vault?.1*Math.sin(Math.PI*c.t):0),mix(c.from.z,c.to.z,across))
    velocity.subVectors(at,before).divideScalar(step)
    body.setNextKinematicTranslation(at)
    if(c.t>=1) {
      climb=null;grounded=true;coyote=.12
      v.set(Math.sin(direction),0,-Math.cos(direction)).multiplyScalar(wish.lengthSq()>.1?4.4:.6)
      v.y=0
      springV+=1.6
    }
    smoothing()
  }
  /** Im Windhaus führt der Chat „windhaus“ den Ort; hier bleiben nur Blick und Nachschwingen. */
  function train() {
    at.copy(p);before.copy(at)
    v.set(0,0,0);velocity.set(0,0,0)
    if(flying) mode(false)
    grounded=true;climb=null;roll=flip=-1;jumping=false
    intent.grounded=true;intent.flying=intent.heavy=intent.guard=false;intent.dir.set(0,0,0)
    battle.tick(step,at)
    body.setNextKinematicTranslation(at)
    world.step()
    smoothing()
  }

  function smoothing() {
    const flat=Math.hypot(velocity.x,velocity.z),fighting=battleTense()
    tense=fighting?4:Math.max(0,tense-step)
    const target=battle.target
    let turn:number|null=null,rate=15
    const near=target?Math.hypot(target.position.x-at.x,target.position.z-at.z)-target.radius:99
    const locked=!!target && tense>0 && near<8 && !flying && grounded && !input.state.fast && roll<0
    if(climb) turn=null
    else if(motion.facing!==null && !flying) {turn=motion.facing;rate=24}
    else if(locked) turn=Math.atan2(target!.position.x-at.x,at.z-target!.position.z)
    else if(flat>.45 && (wish.lengthSq()>.01 || flying)) {turn=Math.atan2(velocity.x,-velocity.z);faceGoal=null;rate=flying?6.5:grounded?13:7}
    else if(faceGoal!==null) {turn=faceGoal;rate=11}
    if(turn!==null) {
      const angle=wrap(turn-direction)
      direction=wrap(direction+angle*(1-Math.exp(-rate*step)))
      bank=damp(bank,flying?clamp(-angle*2.6,-1.12,1.12)*smooth(flat,3,18):clamp(-angle*.8,-.75,.75)*smooth(flat,2,8),flying?3.4:7,step)
    } else bank=damp(bank,0,5,step)

    const fx=Math.sin(direction),fz=-Math.cos(direction)
    const ahead=velocity.x*fx+velocity.z*fz,sideways=-velocity.x*fz+velocity.z*fx
    const kick=(ahead-local.z)/step
    local.x=damp(local.x,sideways,12,step);local.z=damp(local.z,ahead,12,step)
    lean=damp(lean,grounded?clamp(kick*.009,-.34,.2):0,9,step)
    pace=damp(pace,flat,10,step)
    strafe=damp(strafe,Number(locked),8,step)
    cycle+=flat*step/cadence(Math.max(flat,.2)).length
    if(cycle>64) cycle-=64
    air=damp(air,Number(!grounded && coyote<=.04 && !climb && !flying),!grounded?22:34,step)
    mount=damp(mount,Number(flying),5.5,step)
    if(flip>=0) {flip+=step/.46;if(flip>=1) flip=-1}
    heavy=damp(heavy,stun>.12?1:0,stun>.12?20:7,step)
    // Feder in Beinen und Rumpf nach der Landung.
    springV+=(-spring*320-springV*24)*step
    spring=clamp(spring+springV*step,-.16,.95)
    if(twirl>=0) {twirl+=step/.78;if(twirl>=1 || !flying) twirl=-1}
    if(!flying) {surge=Math.max(0,surge-step*3);swoop=damp(swoop,0,6,step);ease=0}
    pitchRide=damp(pitchRide,flying && !landing?clamp(Math.atan2(velocity.y,Math.max(flat,7))*.92,-1.05,.72)*smooth(flat,2,12):0,5,step)
    fastFlight=damp(fastFlight,smooth(flat,9,30),3,step)
    drawn=approach(drawn,api.armed && !stage.pose && !climb?1:0,step*7)
    effort=damp(effort,clamp(1-flat*.032+velocity.y*.07+Math.abs(bank)*.25+surge*.9,.1,1),4,step)
    beat+=step*(3.1+effort*(mount>.5?3.9:6.4)+surge*3.4)
  }

  // ---------- Bild ----------
  const target=figure(),layer=figure(),figureNow=figure(),trailing=figure()
  let fade=0,fadeTime=.12,phase='',lastPose:PoseName|''='',poseWeight=0,poseBeat=0
  const footing:[{lift:number,pitch:number},{lift:number,pitch:number}]=[{lift:0,pitch:0},{lift:0,pitch:0}]
  const drift={ready:false,place:new T.Vector3(),speed:new T.Vector3(),yaw:0}
  const feel:Record<typeof moods[number],number>={joy:0,fear:0,weak:0,roar:0,sad:0}
  const dragon={mood:'calm' as Mood}

  function plant(dt:number,w:number) {
    const c=Math.cos(direction),s=Math.sin(direction)
    for(const n of [0,1]) {
      const q=n?1:-1,l=side(q),foot=footing[n]
      let lift=0,pitch=0
      if(w>.02) {
        const x=q*figureNow[l+P.fx],z=-figureNow[l+P.fz]
        const hit=cast3(p.x+x*c-z*s,p.y+.55,p.z+x*s+z*c,0,-1,0,1.1)
        if(hit && hit.normal.y>.5) {
          lift=clamp(p.y+.55-hit.timeOfImpact-p.y,-.34,.3)
          pitch=clamp(Math.atan(-(hit.normal.x*s-hit.normal.z*c)/hit.normal.y),-.6,.6)
        }
      }
      foot.lift=damp(foot.lift,lift*w,20,dt)
      foot.pitch=damp(foot.pitch,pitch*w,16,dt)
    }
  }

  function compose(dt:number,t:number) {
    const a=gesture(fight,save.weapon),moving=smooth(pace,.25,1.3)
    const size=Math.max(.6,Math.hypot(local.x,local.z))
    idle(target,t)
    if(tense>0 && !flying) {stance(layer,save.weapon,t);blend(target,layer,smooth(tense,0,.7)*(1-moving*.4))}
    if(moving>0) {
      gait(layer,cycle,pace,clamp(local.z/size,-1,1),clamp(local.x/size,-1,1))
      layer[C.tp]+=lean+slope*.16*smooth(pace,1,4)
      if(tense>0 && strafe>.02) {
        // Im Kampf laufen die Beine, die Waffe bleibt oben.
        stance(trailing,save.weapon,t)
        arms(layer,trailing,strafe*.86)
        layer[C.tw]=mix(layer[C.tw],trailing[C.tw],strafe);layer[C.hw]=mix(layer[C.hw],trailing[C.hw]+trailing[C.pw],strafe)
        layer[C.pw]=mix(layer[C.pw],0,strafe)
      }
      blend(target,layer,moving)
    }
    let key=moving>.5?'run':'stand'
    if(air>.01) {
      airborne(layer,velocity.y,lead,t)
      layer[C.tp]+=clamp(local.z*.016,-.1,.16)
      if(flip>=0) tumble(layer,flip,0)
      blend(target,layer,air)
    }
    if(roll>=0) {tumble(target,roll,1);key='tumble'}
    else if(Math.abs(spring)>.004 || heavy>.02) squash(target,spring,heavy)
    if(climb) {
      pose('pull',climb.vault?mix(.5,1,climb.t):climb.t,layer)
      target.set(layer)
      key='climb'
    }
    if(mount>.01) {
      ride(layer,fastFlight,0,{bank,swoop,surge,free:smooth(ease,3,4.4),beat:Math.cos(beat+.35*Math.sin(beat))*effort,t})
      blend(target,layer,smooth(mount,0,1))
      target[C.oy]+=.22*Math.sin(Math.PI*mount)
    }
    // Kampf überschreibt den Körper; beim Laufen behalten die Beine etwas Schritt.
    const move:string=fight.move
    if(move && !flying && !climb) {
      const k=fight.progress,st=fight.strike
      trailing.set(target)
      if(move==='roll') {
        if(intent.grounded) tumble(target,k,1)
        else tumble(target,k,.1)
      } else if(move==='parry') {
        guard(layer,save.weapon,k,fight.guard?1:0)
        target.set(layer)
        legs(target,trailing,moving*.8)
      } else if(st) {
        strike(target,st,k,save.weapon,1-Number(grounded),fight.load)
        if(st.lunge<1.1 && !st.spin) legs(target,trailing,moving*.5)
        target[C.tp]+=.02*Math.sin(t*47)*fight.load
      } else cast(target,move==='call'?0:fight.skill,k,t)
      key=`${move}${fight.combo}${st?.name ?? fight.skill}`
    }
    if(a.call>.01 && !fight.move) key='call'
    const act=stage.pose
    if(act) {lastPose=act.name;poseBeat=act.beat}
    poseWeight=approach(poseWeight,act?clamp(act.weight,0,1):0,dt*(act?5:3.2))
    if(poseWeight>0 && lastPose) {
      pose(lastPose,poseBeat,layer)
      const w=smooth(poseWeight,0,1)
      for(let i=0;i<target.length;i++) target[i]+=(layer[i]-target[i])*w
      key=`pose ${lastPose}`
    }
    // Wechselt die Bewegung, trägt der alte Körper seinen Rest kurz weiter. So ruckt nichts.
    if(key!==phase) {
      const quick=key[0]==='l' || key[0]==='h' || key[0]==='a' || key.startsWith('parry') || key.startsWith('roll')
      for(let i=0;i<target.length;i++) trailing[i]=figureNow[i]-target[i]
      for(const i of [C.spin,C.turn]) trailing[i]=wrap(trailing[i])
      for(const s of [-1,1]) trailing[side(s)+P.wr]=wrap(trailing[side(s)+P.wr])
      for(let i=0;i<target.length;i++) carry[i]=trailing[i]
      fadeTime=quick?.085:key.startsWith('pose') || phase.startsWith('pose')?.34:.18
      fade=fadeTime
      phase=key
    }
    figureNow.set(target)
    if(fade>0) {
      fade=Math.max(0,fade-dt)
      const u=fade/fadeTime,w=u*u*(3-2*u)
      for(let i=0;i<target.length;i++) figureNow[i]+=carry[i]*w
    }
    const hurt=smooth(fight.hurt,0,.31)*(1-a.tuck)
    if(hurt) recoil(figureNow,hurt,1-Number(grounded))
    const onGround=(1-air)*(1-mount)*(1-Math.min(1,Math.abs(Math.sin(figureNow[C.spin]/2))*4))*(climb?0:1)
    plant(dt,onGround*(1-.35*smooth(pace,6,9)))
    body3d.apply(figureNow,footing,onGround)
    for(const l of limbs) {
      l.sleeve.userData.flex.set(l.flex.angle,l.flex.twist,0,0)
      l.knee.userData.flex.set(l.flex.ankle,0,0,0)
      wield(l.palm.quaternion,figureNow,l.s,l.forearm)
      l.seal(save.weapon,a,Math.max(smooth(mount,0,.6),1-drawn),t,smooth(tense,0,.8))
    }
    const [m,n]=limbs
    coat.userData.flex.set(m.flex.thigh,n.flex.thigh,m.flex.spread,n.flex.spread)
    const falling=air*smooth(-velocity.y,2,16)
    materials.flare.value=damp(materials.flare.value,falling+.35*mount*fastFlight+.5*Number(roll>=0)+Math.min(.7,Math.abs(a.spin)*a.drive*.6),9,dt)
    eyes.scale.y=blink(t)*(1-.91*hurt)*(lastPose==='meditate' && poseWeight>.5?.08:1)
    for(const {s,silk} of limbs) silk.rotation.set(.63-.5*smooth(pace,1,8)+mount*(figureNow[C.tp]+figureNow[C.pp])*.95-1.15*falling+.084*Math.cos(5*t+s)+.38*a.tuck,
      s*.23+.14*Math.sin(3.1*t+s)-bank*.4-.5*figureNow[C.tw],.32*s-.3*figureNow[C.tw])
    // Fahrtwind: Der Hut rutscht am Band in den Nacken, Zopf und Umhang wehen nach hinten.
    const gale=Math.max(smooth(pace,3,9)*.5,mount*smooth(pace,6,30)),stoop=figureNow[C.tp]+figureNow[C.hp]
    hatDown=damp(hatDown,mount*smooth(pace,19,27)>.5?1:0,hatDown>.5?3.4:5,dt)
    const h=smooth(hatDown,0,1)
    hat.position.set(0,-.27*h+.12*Math.sin(Math.PI*h),.3*h+.05*Math.sin(t*13)*h*gale)
    hat.rotation.set(-1.32*h+.05*Math.sin(t*11)*h,0,.07*Math.sin(t*7.3)*h)
    materials.gale.value=damp(materials.gale.value,gale,5,dt)
    mantle.rotation.set(-(.1+.5*smooth(pace,2,9)*(1-mount)+mount*Math.max(-.2,.35+1.05*smooth(pace,6,26)-(figureNow[C.tp]+figureNow[C.pp])*.95)+1.1*falling)+Math.max(0,figureNow[C.tp])*.55*(1-mount)+.05*Math.sin(t*2.3),0,-bank*.16+.03*Math.sin(t*1.9))
    for(const [i,part] of pony.entries())
      part.rotation.set(-(i?.1:.24)-gale*(i?.2:1.02)+(i?0:Math.min(0,stoop)*-.4)+(.05+.09*gale)*Math.sin(t*(4+7*gale)-i*.9),0,
        -bank*.16+(.04+.07*gale)*Math.sin(t*(3+5*gale)-i*.8+.7)-(i?0:.4*figureNow[C.hw]*gale))
    return a
  }

  function companion(dt:number,t:number,a:ReturnType<typeof gesture>) {
    const ride=smooth(mount,0,1),apart=1-ride
    for(const name of moods) feel[name]=damp(feel[name],Number(dragon.mood===name),3,dt)
    const {joy,fear,weak,roar,sad}=feel
    const cast=a.summon?a.drive:0,call=a.call
    // Momo folgt an einer weichen Feder neben der Schulter und bleibt in Kurven zurück.
    const c=Math.cos(direction),s=Math.sin(direction)
    const x=-1.3+.26*cast+.1*Math.sin(t*1.37)-.12*tense/4+.5*fear,z=.42+.14*Math.cos(t*1.69)+.2*smooth(pace,2,8)-.9*cast+.45*fear
    const y=1.5+.1*Math.sin(t*3.17)+.8*call-.72*weak-.3*sad+.3*joy*Math.abs(Math.sin(t*5.2))+.18*roar
    tmp.set(p.x+x*c-z*s,p.y+y,p.z+x*s+z*c)
    if(!drift.ready) {drift.place.copy(tmp);drift.speed.set(0,0,0);drift.yaw=direction;drift.ready=true}
    const stiff=mix(34,400,ride),calm=mix(8.6,40,ride)
    for(let left=Math.min(dt,.1);left>1e-5;left-=.008) {
      const h=Math.min(.008,left)
      drift.speed.addScaledVector(tmp2.subVectors(tmp,drift.place),stiff*h).multiplyScalar(Math.exp(-calm*h))
      drift.place.addScaledVector(drift.speed,h)
    }
    tmp2.subVectors(drift.place,tmp)
    if(tmp2.length()>2.2) {tmp2.setLength(2.2);drift.place.addVectors(tmp,tmp2);drift.speed.multiplyScalar(.6)}
    drift.yaw+=wrap(direction-drift.yaw)*(1-Math.exp(-dt*(4+30*ride)))
    // Von der Welt in Namis Rahmen.
    const u=drift.place.x-p.x,w=drift.place.z-p.z,hoverY=Math.sin(t*2.64)*.047-effort*Math.sin(beat-.66)*.069
    const liftOff=4*ride*apart
    momo.position.set((u*c+w*s)*apart,mix(drift.place.y-p.y,.61+hoverY,ride)+.18*liftOff,(-u*s+w*c)*apart)
    momo.scale.setScalar(.3+.72*Math.sqrt(ride)+.25*call*apart+.05*roar*apart)
    const flare=landing?ride*(1-smooth(p.y-floor(p.x,p.z),.4,7)):0
    momo.rotation.set(.16*call-.3*cast+.12*weak+.1*roar-.03*Math.sin(beat-.48)*effort,
      wrap(drift.yaw-direction)*-apart+.19*apart*Math.sin(t*1.54)*(1-call),
      -.26*bank*apart+.09*apart*Math.sin(t*1.37)+.22*joy*Math.sin(t*5.2)+.03*fear*Math.sin(t*31),'YXZ')
    drake.update(dt,t,{ride,beat,effort,go:Math.max(ride*smooth(pace,3,16),apart*smooth(pace,1,6)*.5),
      bank:bank*ride,climb:clamp(velocity.y*.03,-.8,.8)*ride,dive:ride*Math.max(swoop,twirl>=0?Math.sin(Math.PI*twirl)*.85:0),
      surge:surge*ride,flare,call,cast,joy,fear,weak,roar,sad,blink:blink(t*1.23+.91)*(1-.6*weak-.4*sad)*(1+.12*fear)*(1-.25*joy)})
    materials.speed.value=smooth(pace,1,6)
  }
  const carry=figure()

  // ---------- Kamera ----------
  const eye={ready:false,pivot:new T.Vector3(),open:1,distance:6,frame:0,fov:52,lift:0,wait:0,tilt:0,shift:new T.Vector3()}
  const scenePose={eye:new T.Vector3(),spin:new T.Quaternion(),fov:52},game={eye:new T.Vector3(),spin:new T.Quaternion(),fov:52}
  const from={eye:new T.Vector3(),spin:new T.Quaternion(),fov:52,k:1,time:1}
  const centre=new T.Vector3(),back=new T.Vector3(),arm=new T.Vector3(),rightward=new T.Vector3(),upward=new T.Vector3(),aimAt=new T.Vector3(),view=new T.Matrix4()
  const ball=new R.Ball(.2)
  let take:Shot|null=null,swap=0,lastNow=0,quake=0
  // Dünne Stämme und Pfosten schieben die Kamera nicht; das Laub blendet sich dort selbst aus.
  const wall=(c:R.Collider)=>!(c.shapeType()===R.ShapeType.Cylinder && c.radius()<.75)
  const eaves=1.5
  const house=(c:R.Collider)=>{
    const q=c.shapeType()===R.ShapeType.Cuboid?c.halfExtents():null
    return !!q && q.y>1.2 && Math.max(q.x,q.z)>1.2
  }
  /** Hochkant den Bildwinkel öffnen, damit links und rechts genug zu sehen ist. */
  function wide(fov:number) {
    const least=Math.min(1,Math.max(.62,camera.aspect)),half=Math.tan(fov*Math.PI/360)
    if(camera.aspect>=1.25) return fov
    return clamp(2*Math.atan(half*1.25/Math.max(camera.aspect,.35)*least*.92)*180/Math.PI,fov,84)
  }
  /** Unter `from` gibt der Winkel weich nach und endet bei `from-room`. */
  const sag=(angle:number,from:number,room:number)=>angle>from?angle:from-room*(1-Math.exp((angle-from)/room))
  /** Gegen null, höchstens um `most` je Bild. */
  const ease0=(a:number,rate:number,most:number,dt:number)=>a-clamp(a-damp(a,0,rate,dt),-most,most)
  const reachOut=(out:T.Vector3,yaw:number,pitch:number)=>out.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
  /** Der Blick folgt allein der Maus. Nur der Standort weicht Boden, Wänden und Gegnern aus, deshalb gibt es nach oben und unten kein Ende. */
  function follow(dt:number) {
    const sight=input.view
    // Eine einzige ungültige Zahl würde die Kamera sonst für immer verlieren.
    if(!Number.isFinite(sight.yaw+sight.pitch+sight.roll+sight.swing)) {sight.yaw=direction;sight.pitch=.16;sight.roll=sight.swing=0}
    if(!Number.isFinite(eye.pivot.x+eye.pivot.y+eye.pivot.z+eye.distance+eye.lift+eye.tilt+eye.open+eye.fov+eye.shift.x+eye.shift.y+eye.shift.z)) {
      eye.ready=false;eye.distance=6;eye.fov=52
    }
    const {looked,loose}=input.state
    // Kopfüber richtet sich das Bild auf, sobald die Hand ruht oder der Blick weit genug vom Scheitel weg ist.
    const upright=mix(5,1.1*smooth(-Math.abs(sight.pitch),-1.15,-.6),smooth(-looked,-.32,-.12))
    sight.roll=ease0(wrap(sight.roll),upright,3.6*dt,dt)
    sight.swing=ease0(wrap(sight.swing),4,2.6*dt,dt)
    const ride=smooth(mount,0,1),flat=Math.hypot(velocity.x,velocity.z)
    const height=mix(1.52-.5*heavy,1.95,ride)
    if(!eye.ready) {
      eye.pivot.set(p.x,p.y+height,p.z);eye.shift.set(0,0,0)
      eye.open=1;eye.frame=eye.lift=eye.wait=eye.tilt=0;eye.ready=true
    }
    // Vorhalt gegen den eigenen Nachlauf: Auch bei vollem Tempo bleiben Nami und Momo in der Mitte.
    const tight=mix(17,15,ride),ahead=mix(.45,.85,ride)/tight
    eye.pivot.x=damp(eye.pivot.x,p.x+velocity.x*ahead,tight,dt);eye.pivot.z=damp(eye.pivot.z,p.z+velocity.z*ahead,tight,dt)
    // Kleine Sprünge lassen den Horizont ruhig, tiefe Stürze holt die Kamera ein.
    const goalY=p.y+height+velocity.y*.07*ride,off=goalY-eye.pivot.y
    eye.pivot.y=damp(eye.pivot.y,goalY,air>.3?mix(3.2,14,smooth(Math.abs(off),.5,2.2)):mix(10,12,ride),dt)
    const foe=battle.target,size=foe?foe.height:0
    const fighting=!!foe && !flying && tense>0 && foe.position.distanceTo(p)<34
    if(fighting && foe) {
      // Kamera hinter Nami, Ziel davor. Mit der Maus greift sie erst ein, wenn das Ziel fast aus dem Bild ist.
      const take=loose?smooth(looked,.7,1.8):smooth(looked,1.3,2.6),dx=foe.position.x-p.x,dz=foe.position.z-p.z,d=Math.hypot(dx,dz)
      if(d>1.2) {
        const turn=wrap(Math.atan2(dx,-dz)-sight.yaw),over=Math.abs(turn)-(loose?.3:.55)
        if(over>0) sight.yaw+=Math.sign(turn)*over*(1-Math.exp(-dt*(stage.mode==='boss'?2.6:1.5)*take))
      }
      if(loose) sight.pitch=mix(sight.pitch,clamp(.3-.016*size-(d<4?0:.04),.06,.34),1-Math.exp(-dt*1.6*take))
    } else if(!flying && looked>1.1 && loose && flat>1.5) {
      // Daumen und Gamepad: Die Kamera schwenkt langsam hinter den Lauf.
      const turn=wrap(Math.atan2(velocity.x,-velocity.z)-sight.yaw)
      if(Math.abs(turn)<2.4) sight.yaw+=turn*(1-Math.exp(-dt*.75))
      sight.pitch=damp(sight.pitch,.17-slope*.12,.7,dt)
    }
    const {yaw,pitch}=sight
    reachOut(back,yaw,pitch)
    // Schaut man in den Himmel, bleibt die Kamera hinter Nami stehen, statt unter den Boden zu wandern.
    const clear=p.y-floor(p.x,p.z),vista=ride*smooth(clear,25,90),deep=ride*smooth(clear,5,18)
    const low=sag(pitch,mix(.03,-.12,deep),mix(.2,.5,deep)),heaven=smooth(-pitch,.15,1.1)
    reachOut(arm,yaw+sight.swing,low)
    let fov=52+6*smooth(pace,5.5,9)*(1-ride)+ride*(7+12*smooth(flat,12,52)+8*surge)
    let distance=mix(5.9+.5*smooth(pace,5,9)+.6*air*smooth(Math.abs(velocity.y),6,18),8.8+vista*2.4+1.4*smooth(flat,14,46)+1.5*surge,ride)
    distance*=1-heaven*mix(.42,.15,ride)
    // Beide ins Bild rücken, aber nur, solange Nami das Ziel auch ansieht.
    let seen=0
    if(fighting && foe) {
      const dx=foe.position.x-p.x,dz=foe.position.z-p.z,d=Math.hypot(dx,dz)
      seen=mix(1,smooth((dx*Math.sin(yaw)-dz*Math.cos(yaw))/(d||1),.1,.7),smooth(d,1,3))*smooth(pitch,-.55,-.1)*(1-smooth(pitch,.8,1.3))
    }
    eye.frame=damp(eye.frame,seen,seen>eye.frame?2.6:3.2,dt)
    fov=wide(fov+eye.frame*5)
    tmp.set(0,0,0)
    if(seen>.01 && foe) {
      const tv=Math.tan(fov*Math.PI/360),th=tv*camera.aspect
      rightward.set(Math.cos(yaw),0,Math.sin(yaw))
      upward.crossVectors(back,rightward)
      if(upward.y<0) upward.negate()
      const share=clamp(.42-.004*size,.3,.42)
      aimAt.copy(foe.position);aimAt.y+=size*.5
      tmp.copy(eye.pivot).lerp(aimAt,share)
      let need=5.2
      const fit=(x:number,y:number,z:number,mx:number,my:number)=>{
        tmp2.set(x,y,z).sub(tmp)
        const depth=-tmp2.dot(back)
        need=Math.max(need,Math.abs(tmp2.dot(rightward))/(th*mx)-depth,Math.abs(tmp2.dot(upward))/(tv*my)-depth)
      }
      fit(p.x,p.y-.1,p.z,.74,.72);fit(p.x,p.y+1.9,p.z,.74,.78)
      const {x,y,z}=foe.position,r=foe.radius
      fit(x,y+size*1.06,z,.84,mix(.74,.6,smooth(size,3,9)));fit(x,y+size*.3,z,.84,.84)
      fit(x+rightward.x*r,y+size*.5,z+rightward.z*r,.92,.95);fit(x-rightward.x*r,y+size*.5,z-rightward.z*r,.92,.95)
      const most=13+Math.min(9,size*.8)
      // Reicht der Platz nicht für beide, bleibt Nami im Bild.
      if(need>most) tmp.lerp(eye.pivot,1-most/need)
      tmp.sub(eye.pivot).multiplyScalar(eye.frame)
      distance=mix(distance,Math.min(need,most),eye.frame)
    }
    // Zielwechsel und Sieg schwenken weich, statt die Mitte in einem Bild zu versetzen.
    eye.shift.lerp(tmp,1-Math.exp(-dt*5))
    centre.copy(eye.pivot).add(eye.shift)
    eye.distance=damp(eye.distance,distance,4.2,dt)
    game.eye.copy(centre).addScaledVector(arm,eye.distance)
    // Bergab steht die Kamera am höheren Hang. Sie hebt sich über Gras und Blumen, außer der Blick geht nach oben.
    const meadow=mix(mix(1.45,.35,smooth(-pitch,0,.42)),.9,ride)
    let short=0
    // Einmal für jetzt und einmal für gleich: Beim Rennen über eine Kuppe ist die Kamera sonst zu spät.
    for(let n=0;n<2;n++) {
      const sx=n*velocity.x*.4,sz=n*velocity.z*.4,sy=n && grounded?floor(p.x+sx,p.z+sz)-p.y:0
      for(let i=1;i<=4;i++) {
        const k=i/4,x=mix(eye.pivot.x,game.eye.x,k)+sx,z=mix(eye.pivot.z,game.eye.z,k)+sz
        short=Math.max(short,(floor(x,z)+meadow*(.35+.65*k)-mix(eye.pivot.y-.35,game.eye.y,k)-sy)/k)
      }
    }
    eye.lift=damp(eye.lift,Math.min(short,5),short>eye.lift?11:2.6,dt)
    game.eye.y+=eye.lift
    // Angehoben neigt sich der Blick, damit Nami im Bild bleibt. Wer in den Himmel schaut, will das nicht.
    const level=smooth(pitch,-.4,.05)
    let tilt=clamp(Math.asin(clamp((game.eye.y-centre.y)/(game.eye.distanceTo(centre)||1),-1,1))-low,-.2,.7)*level
    // Von Nami zur Kamera muss der Weg frei sein. Näher geht sofort, weiter nur langsam.
    tmp.subVectors(game.eye,eye.pivot)
    const length=tmp.length()
    if(length>1e-4) tmp.divideScalar(length)
    else tmp.copy(arm)
    // Hauswände bekommen mehr Abstand, denn darüber steht das Dach vor.
    const hit=world.castShape(eye.pivot,still,tmp,ball,0,length+eaves,true,solid,undefined,capsule,undefined,wall)
    // Steht Nami dicht an der Wand, zählt jeder Meter: dann bleibt nur ein kleiner Abstand.
    const shy=(far:number)=>Math.max(far-eaves,Math.min(far-.22,2.3))
    let reach=hit?house(hit.collider)?shy(hit.time_of_impact):hit.time_of_impact-.06:length
    // Im Sprung blickt die Kamera sonst über die Wand hinweg ins Dach: auf Standhöhe noch einmal nach Häusern fragen.
    const stand=floor(p.x,p.z)+1.1
    if(!flying && eye.pivot.y>stand+.5 && p.y<stand+2.4) {
      aimAt.set(eye.pivot.x,stand,eye.pivot.z)
      const under=world.castShape(aimAt,still,tmp,ball,0,length+eaves,true,solid,undefined,capsule,undefined,house)
      if(under) reach=Math.min(reach,shy(under.time_of_impact))
    }
    // Das Gelände fragt die Höhe direkt ab, denn ferne Kacheln haben noch keine Körper. Der Schnittpunkt wird
    // zwischen zwei Proben berechnet, sonst springt die Kamera in Stufen.
    let over=eye.pivot.y-ground(eye.pivot.x,eye.pivot.z)-.22
    for(let i=1;i<=8;i++) {
      const k=i/8,next=eye.pivot.y+tmp.y*length*k-ground(eye.pivot.x+tmp.x*length*k,eye.pivot.z+tmp.z*length*k)-.22
      if(next<0) {reach=Math.min(reach,length*(k-1/8+(over>0?over/(over-next)/8:0)));break}
      over=next
    }
    const open=clamp(reach/(length||1),.06,1)
    // Nach einem Hindernis kurz warten: Zwischen zwei Bäumen pumpt die Kamera sonst vor und zurück.
    if(open<eye.open-.004) {eye.wait=.28;eye.open=damp(eye.open,open,22,dt)}
    else if((eye.wait=Math.max(0,eye.wait-dt))<=0) eye.open=damp(eye.open,open,3.4,dt)
    const room=length*eye.open,squeeze=1-smooth(room,.8,2.5)
    game.eye.copy(eye.pivot).addScaledVector(tmp,room)
    if(squeeze>0) {
      // Mit dem Rücken zur Wand hebt sich die Kamera über den Hut, aber nicht durch die Decke.
      const above=world.castShape(game.eye,still,up,ball,0,1.05,true,solid,undefined,capsule,undefined,wall)
      game.eye.y+=Math.min(squeeze*1.05,above?Math.max(0,above.time_of_impact-.05):1.05)
      tilt=Math.max(tilt,.34*squeeze*level)
    }
    game.eye.y=Math.max(game.eye.y,ground(game.eye.x,game.eye.z)+.3,.2)
    // Geht es gar nicht anders, sieht man durch ihre Augen statt in den Hut.
    rig.visible=aimAt.set(p.x,p.y+1.5,p.z).distanceTo(game.eye)>.62 || !!stage.shot || from.k<1
    eye.tilt=damp(eye.tilt,tilt,9,dt)
    const down=clamp(pitch+eye.tilt*level,-Math.PI/2,Math.PI/2)
    game.spin.setFromEuler(gaze.set(-down,-yaw,sight.roll+bank*.17*ride*(1-heaven)))
    eye.fov=damp(eye.fov,fov,5,dt)
    game.fov=eye.fov
  }
  const gaze=new T.Euler(0,0,0,'YXZ')
  const turnZ=new T.Quaternion()
  function look(out:T.Quaternion,place:T.Vector3,goal:T.Vector3) {
    out.setFromRotationMatrix(view.lookAt(place,goal,up))
  }
  function film(dt:number) {
    const shot=stage.shot
    swap+=dt
    if(shot!==take) {
      // Legt jemand jedes Bild ein neues Objekt an, bleibt es dieselbe Fahrt.
      const streaming=!!shot && !!take && swap<dt*1.5+.002
      if(!streaming) {
        from.eye.copy(scenePose.eye);from.spin.copy(scenePose.spin);from.fov=scenePose.fov
        from.time=shot?shot.blend:eye.ready?.9:0
        from.k=from.time>0?0:1
      }
      take=shot
      swap=0
    }
    let to=game
    if(shot) {
      filmed.eye.copy(shot.eye)
      look(filmed.spin,shot.eye,shot.look)
      filmed.fov=wide(shot.fov)
      to=filmed
    }
    if(from.k<1) {
      from.k=Math.min(1,from.k+dt/from.time)
      const k=from.k,w=k*k*k*(k*(k*6-15)+10)
      scenePose.eye.lerpVectors(from.eye,to.eye,w)
      scenePose.spin.slerpQuaternions(from.spin,to.spin,w)
      scenePose.fov=mix(from.fov,to.fov,w)
    } else {scenePose.eye.copy(to.eye);scenePose.spin.copy(to.spin);scenePose.fov=to.fov}
  }
  const filmed={eye:new T.Vector3(),spin:new T.Quaternion(),fov:52}
  const calmer=matchMedia('(prefers-reduced-motion:reduce)')
  function shoot(dt:number) {
    follow(dt)
    film(dt)
    camera.position.copy(scenePose.eye)
    camera.quaternion.copy(scenePose.spin)
    const power=Math.min(stage.shake,1.2)*(calmer.matches?.25:1)
    if(power>.002) {
      quake+=dt
      const q=quake,n=(a:number,b:number)=>Math.sin(q*a+b)*.6+Math.sin(q*a*1.73+b*2.1)*.4
      camera.position.x+=power*n(43,0)*.5;camera.position.y+=power*n(51,2)*.6;camera.position.z+=power*n(47,4)*.5
      camera.quaternion.multiply(turnZ.setFromEuler(shakeSpin.set(power*n(39,1)*.03,power*n(36,3)*.03,power*n(33,5)*.05)))
    }
    stage.shake=stage.shake>.002?stage.shake*Math.exp(-dt*5):0
    if(Math.abs(camera.fov-scenePose.fov)>.001) {camera.fov=scenePose.fov;camera.updateProjectionMatrix()}
  }
  const shakeSpin=new T.Euler()

  function animate(dt:number,t:number) {
    const clockNow=performance.now()/1000
    // Kamera und Überblendungen laufen in echter Zeit, auch wenn Treffer die Welt verlangsamen.
    const real=stage.slow>.02?Math.min(.1,dt/stage.slow):clamp(clockNow-lastNow,0,.1)
    lastNow=clockNow
    // Jemand anders hat Nami versetzt.
    if(!p.equals(shown)) {at.copy(p);before.copy(p);offset=0}
    accumulator+=dt
    while(accumulator>=step-1e-9) {move();accumulator-=step}
    p.lerpVectors(before,at,clamp(accumulator/step,0,1))
    shown.copy(p)
    const spin=twirl>=0?-twist*2*Math.PI*smooth(twirl,0,1):0
    rig.rotation.set(pitchRide*mount,-direction,bank*(mount+.22*smooth(pace,4,9)*(1-mount))+spin*mount,'YXZ')
    const a=compose(dt,t)
    body3d.nami.position.y+=offset
    companion(dt,t,a)

    const under=floor(p.x,p.z),drop=Math.max(0,p.y-under)
    shadow.visible=drop<5 && mount<.95
    if(shadow.visible) {
      // In der Luft zeigt der Schatten, wo Nami landet.
      dark.value=(1-smooth(drop,0,5))*(drop<.4?1:.75)
      const scale=1-.1*Math.min(drop,4)
      shadow.position.set(p.x,0,p.z)
      const points=shadow.geometry.getAttribute('position'),flat=drop<.03
      if(shadowBase.length===0) for(let i=0;i<points.count;i++) shadowBase.push(points.getX(i),points.getZ(i))
      for(let i=0;i<points.count;i++) {
        const x=shadowBase[i*2]*scale,z=shadowBase[i*2+1]*scale
        points.setXYZ(i,x,floor(p.x+x,p.z+z)+(flat?.03:.035),z)
      }
      points.needsUpdate=true
    }
    trails(a,t,smooth(mount,0,1)*Math.max(smooth(pace,13,26),surge),0,beat)
    traveler.value.copy(p)
    gust.value=1.4+mount*2.45+.5*smooth(-velocity.y,10,24)
    shoot(real)
  }
  const shadowBase:number[]=[]

  const api={
    animate,warp,position:p,input,face,direct,fly,trick,
    /** Faust im Ursprung, +Y entlang der Klinge. Für Übungswaffen und Requisiten. */
    hands:{left:limbs[0].palm,right:limbs[1].palm},
    /** false: Die eigene Waffe bleibt auf dem Rücken. */
    armed:true,
    /** Zum Nachmessen in lab/. */
    lens:Object.assign(eye,{camera}),
    velocity,momo:dragon,
    get flying(){return flying},
    get grounded(){return grounded},
    get facing(){return direction},
    get directed(){return goal!==null},
    get climbing(){return climb!==null},
    get wings(){return wingsFree},
    set wings(on:boolean){wingsFree=on;if(!on && flying) fly(false)}
  }
  warp(0,40)
  return api
}
export type Hero=Awaited<ReturnType<typeof player>>
