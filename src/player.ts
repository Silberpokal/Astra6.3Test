import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { cameraPosition, dot, normalWorld, positionGeometry, positionWorld, sin, uniform, uv, vec2, vec3, vertexColor } from 'three/tsl'
import { clamp, mix, pigment, type Point, Shapes, smooth, tau } from './geometry'
import type { Combat } from './combat'
import type { Save } from './campaign'
import { gesture, type Gesture, seals, windBlue } from './choreography'
import { windTrails } from './resonance'
import { controls } from './controls'
import { floor } from './terrain'
import { clock, gust, sample, sun, traveler } from './weather'

const damp=T.MathUtils.damp

function costumes() {
  const beat=uniform(0),speed=uniform(0)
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
  const coat=fabric(.035),jade=fabric(.124),silk=fabric(.12),wing=fabric(.15)
  const flicker=clock.mul(6.9).sub(p.z.mul(8))
  const ribbon=p.z.mul(speed.mul(.5).add(.66))
  silk.positionNode=p.add(vec3(sin(flicker.mul(.71)).mul(.15),sin(flicker).mul(.083),0).mul(ribbon))
  const span=p.x.abs().mul(.67)
  const flex=sin(beat.sub(span.mul(1.95)).sub(p.z.mul(1.64))).mul(span.pow(2))
  wing.positionNode=p.add(vec3(0,flex.mul(.26),speed.mul(span).mul(.16)))
  return {coat,jade,silk,wing,beat,speed}
}

function blink(t:number) {
  const phase=t%4.7
  return 1-.93*(1-smooth(Math.abs(phase-3.64),.015,.105))
}

function equipment(hand:T.Object3D,coat:T.Object3D,side:number) {
  const tools:T.Mesh[]=[],material=pigment.clone()
  const gold=0xffc459,pearl=0xfff6cd,ink=0x352048
  for(let i=0;i<4;i++){
    if(side<0 && (i===1 || i===2)) continue
    const shape=new Shapes()
    const color=i===3 && side<0?windBlue:seals[i]
    const ring=(y:number,r:number,w:number,tint:number)=>{
      const point=(j:number):Point=>[r*Math.cos(j*tau/16),y+r*Math.sin(j*tau/16),0]
      for(let j=0;j<16;j++) shape.rod(point(j),point(j+1),w,w,tint,5)
    }
    if(i===0) {
      ring(0,.144,.018,gold)
      shape.lump(0,0,0,.119,.112,.104,0x9f223c)
      for(let j=0;j<5;j++) {
        const a=j*tau/5
        shape.lump(.093*Math.sin(a),.093*Math.cos(a),.066,.046,.053,.047,color)
      }
      shape.lump(0,0,.089,.063,.067,.045,pearl)
    } else if(i===1) {
      const moon=(j:number,r:number):Point=>{
        const a=j*.32-2.24
        return [r*Math.cos(a)-.17,.52+r*Math.sin(a),0]
      }
      for(let j=0;j<14;j++) {
        const w=.105*Math.sin(j*Math.PI/14),v=.105*Math.sin((j+1)*Math.PI/14)
        shape.rod(moon(j,.57),moon(j+1,.57),w,v,color,6)
        shape.rod(moon(j,.57+w),moon(j+1,.57+v),.024,.016,pearl,5)
        shape.rod(moon(j,.57-w),moon(j+1,.57-v),.018,.024,0x136989,5)
      }
      ring(.51,.154,.015,gold)
      shape.lump(0,.51,0,.07,.24,.089,pearl)
      shape.lump(0,0,0,.1,.12,.097,gold)
    } else if(i===2) {
      shape.rod([0,-.36,0],[0,1.07,0],.044,.073,ink)
      shape.rod([0,.14,.047],[0,.99,.075],.011,.022,color)
      shape.lump(0,-.37,0,.085,.149,.082,gold)
      ring(1.27,.326,.035,0x8d54ff)
      for(const s of [-1,1]){
        shape.rod([0,.84,0],[s*.32,1.18,0],.1,.055,gold,5)
        shape.rod([s*.32,1.18,0],[s*.19,1.57,0],.074,0,pearl,5)
        shape.lump(.36*s,1.47,0,.067,.146,.061,color)
      }
      shape.lump(0,1.29,0,.173,.41,.169,color)
      shape.lump(0,1.32,.115,.076,.286,.071,pearl)
    } else {
      for(let j=0;j<3;j++) {
        const tip:Point=[side*(.045+.27*j),1.02-.25*j,0]
        const knot:Point=[side*(.12+.08*j),.35-.094*j,.074*j]
        shape.rod([0,0,0],knot,.045,.105,j===1?pearl:color,5)
        shape.rod(knot,tip,.105,0,j===1?gold:color,5)
        shape.rod([0,.065,.05],tip,.028,.014,pearl,5)
      }
      ring(.014,.104,.03,gold)
    }
    const mesh=new T.Mesh(shape.geometry(),material)
    mesh.position.y=-.528
    mesh.castShadow=true
    hand.add(mesh)
    tools[i]=mesh
  }
  const tilt=new T.Euler(),local=new T.Quaternion()
  return (id:number,a:Gesture,air:number,t:number,guard:number)=>{
    const scale=(1-air)*(1-.94*a.tuck)*(1-.88*a.call)
    for(let i=0;i<4;i++) if(tools[i]) tools[i].visible=i===id && scale>.04
    const mesh=tools[id]
    if(!mesh || !mesh.visible) return
    const glow=a.echo+(a.finisher?a.wind*.8:0)
    material.color.setRGB(1+glow*1.8,1+glow*1.16,1+glow*.48)
    mesh.scale.setScalar(scale*(1+(id===0?.46:.13)*glow))
    const lift=a.strike?a.wind:0,push=a.strike?a.drive:0
    const pitch=id===0?0:(-.43-.42*guard+.049*Math.sin(2*t+side))*(1-a.arc)+
      (a.third?-1.64:.35)*lift-(a.third?.55:a.heavy?1.55:1.32)*push-.31*a.follow
    const yaw=id===0?0:(id===3?side:a.side)*(.16*push-.84*lift+.79*a.follow)
    const flare=id===2?.37:id===1?.69:.49
    tilt.set(pitch,yaw,-side*(flare*(1-a.arc)+.16*push+.73*lift),'YXZ')
    mesh.quaternion.copy(hand.quaternion).invert().multiply(local.copy(coat.quaternion).invert())
      .multiply(local.setFromEuler(tilt))
  }
}

export async function player(scene:T.Scene,world:R.World,camera:T.PerspectiveCamera,canvas:HTMLCanvasElement,battle:Combat,save:Save) {
  const {scene:rig}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./companions.glb')
  const joints=new Map<string,T.Object3D>()
  const materials=costumes()
  rig.traverse(o=>{
    joints.set(o.name,o)
    if(o instanceof T.Mesh) {
      o.geometry.computeVertexNormals()
      if(o.name.startsWith('Silk')) o.material=materials.silk
      else if(o.name.startsWith('Wing')) o.material=materials.wing
      else if(/^(Momo|Muzzle|Ear|Fore|Hind|Tail)/.test(o.name)) o.material=materials.jade
      else o.material=materials.coat
      o.castShadow=o.receiveShadow=true
    }
  })
  function joint(name:string) {
    const object=joints.get(name)
    if(!object) throw new Error(`Gelenk fehlt: ${name}`)
    return object
  }
  const nami=joint('Nami'),momo=joint('Momo'),coat=joint('Coat'),muzzle=joint('Muzzle')
  const limbs=[-1,1].map(s=>({
    s,leg:joint(`Leg${s}`),knee:joint(`Knee${s}`),sleeve:joint(`Sleeve${s}`),
    seal:equipment(joint(`Sleeve${s}`),coat,s),silk:joint(`Silk${s}`),wing:joint(`Wing${s}`),
    ear:joint(`Ear${s}`),fore:joint(`Fore${s}`),hind:joint(`Hind${s}`)
  }))
  const tail=Array.from({length:8},(_,i)=>joint(`Tail${i}`))
  const trails=windTrails(scene,battle,save,rig,muzzle,limbs)
  const fight=battle.state
  const shade=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,color:0x27172e})
  shade.opacityNode=uv().sub(.5).length().mul(2).oneMinus().saturate().pow(1.5).mul(.82)
  const shadow=new T.Mesh(new T.PlaneGeometry(1.85,1.52,8,8),shade)
  shadow.geometry.rotateX(-Math.PI/2)
  scene.add(rig,shadow)
  const p=rig.position,v=new T.Vector3(),wanted=new T.Vector3()
  const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
  const capsule=world.createCollider(R.ColliderDesc.capsule(.55,.32).setTranslation(0,.87,0),body)
  const controller=world.createCharacterController(.025)
  controller.enableAutostep(.38,.27,false)
  controller.enableSnapToGround(.42)
  controller.setMaxSlopeClimbAngle(1.03)
  controller.setMinSlopeSlideAngle(1.06)
  const ride=document.querySelector<HTMLElement>('#ride')!
  let flying=false,landing=false,launch=0,mount=0,direction=0,stride=0,bank=0,gait=0
  let beat=0,effort=0,pace=0,impact=0,guard=0
  const input=controls(canvas,toggle)
  const dodge=new T.Vector3()
  let rolling=false
  function mode(air:boolean,down=false) {
    flying=air;landing=down
    ride.textContent=down?'Abbrechen':air?'Landen':'Drache rufen'
    document.body.classList.toggle('air',air)
  }
  function toggle() {
    if(fight.index>=0 || fight.move) return
    if(!flying) launch=.95
    else launch=0
    mode(true,flying && !landing)
  }
  function warp(x:number,z:number){
    mode(false)
    input.clear()
    battle.reset()
    input.view.yaw=direction=bank=launch=mount=gait=impact=pace=guard=0
    input.view.pitch=.084
    v.setScalar(0)
    p.set(x,floor(x,z)+.05,z)
    body.setTranslation(p,true)
    world.step()
  }
  warp(0,40)
  const step=1/60
  world.timestep=step
  let accumulator=0
  function move() {
    battle.tick(step,p)
    const {forward,right,rise,fast}=input.read(step)
    const facing=Math.atan2(battle.foe.x-p.x,p.z-battle.foe.z)
    const fighting=fight.index>=0
    if(fighting) {
      const turn=facing-input.view.yaw
      input.view.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-step*5))
      input.view.pitch=damp(input.view.pitch,.39,5,step)
    }
    const {yaw}=input.view
    const speed=flying?(fast?mix(24,55,smooth(p.y,42,93)):14):(fast?8.7:4.9)
    wanted.set(right,0,-forward).clampLength(0,1).multiplyScalar(speed).applyAxisAngle(T.Object3D.DEFAULT_UP,-yaw)
    if(fight.move==='roll') {
      if(!rolling) {
        dodge.copy(wanted)
        if(dodge.lengthSq()<.01) dodge.set(0,0,fighting?1:-1).applyAxisAngle(T.Object3D.DEFAULT_UP,-yaw)
        dodge.normalize()
      }
      wanted.copy(dodge).multiplyScalar(11.8*Math.sin(Math.PI*fight.progress))
    } else if(fight.move) wanted.multiplyScalar(.45)
    rolling=fight.move==='roll'
    if(fighting) {
      const dist=p.distanceTo(battle.foe)
      if(dist<1.77) wanted.addScaledVector(arm.set(Math.sin(facing),0,-Math.cos(facing)),-(1.77-dist)*16)
    }
    const response=flying?4.8:12
    v.x=damp(v.x,wanted.x,response,step)
    v.z=damp(v.z,wanted.z,response,step)
    if(flying) {
      launch=Math.max(0,launch-step)
      const clearance=p.y-floor(p.x,p.z)
      const vertical=landing?-clamp(clearance*2.6,2.3,29):launch>0?9.5:rise*(fast?28:12)
      v.y=damp(v.y,vertical,7,step)
      v.y=Math.min(v.y,Math.max(0,300-p.y)*2)
    } else v.y=Math.max(-23,v.y-28*step)
    wanted.copy(v).multiplyScalar(step)
    controller.computeColliderMovement(capsule,wanted)
    const delta=controller.computedMovement()
    p.x+=delta.x;p.z+=delta.z;p.y+=delta.y
    const landed=controller.computedGrounded() || p.y<=-.31
    p.y=Math.max(p.y,-.31)
    impact*=Math.exp(-step*7)
    if(landed && v.y<0) {
      if(landing || v.y<-4) impact=1
      v.y=0
      if(landing) mode(false)
    }
    body.setNextKinematicTranslation(p)
    world.step()
    const speedXZ=Math.hypot(delta.x,delta.z)/step
    if(fighting || Math.hypot(v.x,v.z)>.25) {
      const turn=(fighting && !rolling?facing:Math.atan2(v.x,-v.z))-direction
      const angle=Math.atan2(Math.sin(turn),Math.cos(turn))
      direction+=angle*(1-Math.exp(-(flying?7:15)*step))
      bank=damp(bank,clamp(-angle,-.46,.46),5,step)
    } else bank=damp(bank,0,6,step)
    pace=damp(pace,speedXZ,8,step)
    guard=damp(guard,Number(fighting || !!fight.move),8,step)
    stride+=speedXZ*step*mix(2.46,1.92,smooth(speedXZ,4,9))
    gait=damp(gait,Math.min(1,speedXZ/4),10,step)
    mount=damp(mount,Number(flying),6,step)
    effort=damp(effort,clamp(1-pace*.067+v.y*.083+Math.abs(bank)*.65,.14,1),4,step)
    beat+=step*(4.15+effort*4.6)
  }
  const aim=new T.Vector3(),arm=new T.Vector3()
  let reach=6.15
  function animate(dt:number,t:number) {
    accumulator+=dt
    while(accumulator>=step){ move();accumulator-=step }
    const style=save.weapon,a=gesture(fight,style)
    const {arc,call,tuck,twist,side,follow,heavy,third,wind,drive}=a
    const air=smooth(mount,0,1),walk=gait*(1-air)*(1-tuck)*(1-.6*arc)
    const turn=tau*smooth(a.roll,0,1)
    const brace=guard*(1-air)*(1-tuck)
    const recoil=smooth(fight.hurt,0,.31)*(1-tuck)
    shadow.visible=Math.abs(p.y-floor(p.x,p.z))<.45 && p.y>0
    if(shadow.visible) {
      shadow.position.copy(p)
      const points=shadow.geometry.getAttribute('position')
      for(let i=0;i<points.count;i++) points.setY(i,floor(p.x+points.getX(i),p.z+points.getZ(i))+.03-p.y)
      points.needsUpdate=true
    }
    const breath=Math.sin(t*2.26+.19*Math.sin(t*.83)),swing=Math.sin(stride),spring=Math.cos(stride)
    const hover=Math.sin(t*2.64)*.047-effort*Math.sin(beat-.66)*.069
    const run=smooth(pace,4.7,8.7)*walk
    const climb=clamp(v.y*.024,-.27,.31)*air
    const tilt=(walk*.12+air)*bank
    const liftOff=4*air*(1-air),flare=landing?air*(1-smooth(p.y-floor(p.x,p.z),.4,6)):0
    const speed=Math.max(.42,Math.hypot(v.x,v.z))
    const forward=(Math.sin(direction)*v.x-Math.cos(direction)*v.z)/speed
    const across=(Math.cos(direction)*v.x+Math.sin(direction)*v.z)/speed
    const plant=heavy?drive:third?wind:.34*arc
    const bow=a.strike?(.22*wind*(third?-1:1)-drive*(heavy?.51:third?.04:.25)-follow*.16):.15*call
    const dip=.052*brace+.11*plant+.11*impact+.085*recoil
    materials.speed.value=gait
    materials.beat.value=beat
    rig.rotation.set(0,-direction,tilt,'YXZ')
    nami.rotation.set(-turn,a.turn,0,'YXZ')
    nami.position.set(.048*walk*spring-.09*twist,
      air*(.36+hover)+walk*(swing*swing*.103-.023)-dip+.83*(1-Math.cos(turn))+.28*tuck+a.leap+.12*liftOff,
      .83*Math.sin(turn)+.14*recoil+(a.strike?.09*wind-.21*drive:0))
    coat.rotation.set(-.116*walk*forward-.13*run+.024*breath+climb*.32-impact*.18+bow+.33*recoil-.57*tuck-.12*air*gait,
      .18*walk*swing*forward+twist-.17*brace*(1-arc)+.18*recoil,
      -tilt*.33+.049*walk*spring-.16*across*walk+.15*side*plant+.17*recoil,'YXZ')
    coat.position.y=.78+breath*.014
    joint('Head').rotation.set(.099*gait-.1*climb-.52*bow-.29*tuck-.14*recoil+.21*call,
      -.29*Math.sin(t*.92)*(1-gait)*(1-brace)-.61*coat.rotation.y+bank*.46+.38*call,-coat.rotation.z*.55)
    joint('Eyes').scale.y=blink(t)*(1-.91*recoil)

    const companion=1-air,cast=a.summon?drive:0
    const flap=Math.sin(beat)+.16*Math.sin(beat*2)
    const sway=companion*(1-call)*(.115*Math.sin(t*1.37)+bank*.42)
    momo.position.set(companion*(-1.06+.26*cast-.26*tuck)+sway,
      .61+hover+companion*(.83+.096*Math.sin(t*3.17)+.93*call+.28*tuck)+.23*liftOff,
      companion*(.39+.15*Math.cos(t*1.69)+.27*walk-.93*cast))
    momo.scale.setScalar(.28+.72*Math.sqrt(air)+.25*call)
    momo.rotation.set(climb-.059*Math.sin(beat-.48)*effort+.21*flare+.32*call-.49*cast,
      .19*companion*Math.sin(t*1.54)*(1-call)+.18*bank-.21*cast,-sway*.76-.26*bank*companion)
    muzzle.rotation.set(.078*breath-climb*.41-.21*flare-.13*call+.083*cast,
      (.24*Math.cos(t*1.55)-.24*companion)*(1-gait)*(1-brace)+bank*.53,-.27*bank)
    joint('DragonEyes').scale.y=blink(t*1.23+.91)*(1-.69*(call-cast))
    for(const {s,leg,knee,sleeve,seal,silk,wing,ear,fore,hind} of limbs){
      const step=s*swing*(walk+.22*run),lift=Math.max(0,s*spring)*walk
      const kneeUp=s===side?.43*a.leap:.15*arc
      leg.rotation.set(.74*step*forward+.41*lift+.82*air+2.07*dip+1.2*tuck+kneeUp-s*side*.24*arc,
        -s*.17*brace,s*(.055+.82*air+.21*brace)+.71*step*across)
      knee.rotation.x=-.08-(.93+.43*run)*lift-.89*air-4.11*dip-1.75*tuck-kneeUp
      const reach=heavy || s===a.hand || (style===3 && third)
      const punch=reach?(third?2.17:heavy && style===0?1.86:1.68):.46
      const prepare=reach?(heavy?(style===0?.76:2.48):third?-.25:style===0?.21:.72):1.19
      const idle=-.68*step*forward+.72*air+.19*run+(.66+s*.21)*brace
      const liftArm=idle*(1-arc-call)+(a.strike?wind*prepare+drive*punch+follow*(third?.44:-.32):0)
        +(s<0?2.65:1.22)*call+.74*tuck-.58*recoil
      const sweep=heavy && style===3?s*(wind*1.04-drive*.54):reach?twist*(style===0?-.3:.32):-twist*.6
      sleeve.rotation.set(liftArm,sweep,
        s*(.19+.043*breath+.14*air+.3*recoil+.51*call+arc*(reach?.14:.72)+.52*follow+.21*brace+.29*liftOff),'YXZ')
      seal(style,a,air,t,brace)
      silk.rotation.set(.63-.57*gait+.084*Math.cos(5*t+s)-.46*arc+.38*tuck,
        s*.23+.14*Math.sin(3.1*t+s)-bank*.53-.86*twist+side*.31*follow,.32*s-.51*twist)
      wing.rotation.set(.14*flap*effort+.08*call,-s*(.24*gait+.15*flap-.31*flare),
        s*(.014+(.14+.65*effort)*flap*(1-call)+.69*call-.94*cast+.24*flare)-bank*.47)
      wing.scale.x=1.12+.23*gait+.17*call-.097*Math.max(0,flap)*effort
      const twitch=Math.exp(-38*Math.sin(t*1.51+s*.14)**2)
      ear.rotation.set(.49*gait+.21*breath+.57*cast,0,s*(twitch*.38+.086*Math.cos(beat*.5)+.33*call))
      fore.rotation.x=.44-.82*gait+.24*Math.sin(beat-.6+s*.32)+.69*flare+.49*call
      hind.rotation.x=-.16-.77*gait+.19*Math.sin(beat-1.66+s*.48)+.76*flare
    }
    for(let i=0;i<8;i++) tail[i].rotation.set(.073*Math.sin(beat*.68-i*.52)+.025-climb*.16+.14*call*Math.cos(i*.57),
      .104*Math.sin(t*3-i*.51)+.17*bank+.15*cast*Math.sin(i*.58),0)
    trails(a,t,air*smooth(pace,13,26),climb,beat)
    traveler.value.copy(p)
    gust.value=1.4+air*2.45
    const {yaw,pitch}=input.view
    const vista=smooth(p.y,48,106)
    const distance=fight.index>=0?8.7:mix(6.15,7.24+vista*3.46+smooth(pace,12,24)*.66,air)
    aim.copy(p);aim.y+=mix(2.07,1.65+vista*.75,air)
    arm.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
    const hit=world.castRay(new R.Ray(aim,arm),distance,true,undefined,undefined,capsule)
    const limit=hit?Math.max(.47,hit.timeOfImpact-.22):distance
    reach=Math.min(limit,damp(reach,limit,7,dt))
    camera.position.copy(aim).addScaledVector(arm,reach)
    camera.position.y=Math.max(camera.position.y,.34)
    camera.lookAt(aim)
    camera.fov=damp(camera.fov,(fight.index>=0?63:52)+air*(6+gait*6+smooth(pace,14,24)*5),5,dt)
    camera.updateProjectionMatrix()
  }
  return {animate,warp,position:p,input,get flying(){return flying}}
}
