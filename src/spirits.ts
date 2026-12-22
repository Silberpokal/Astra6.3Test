import * as T from 'three/webgpu'
import { float, mix, smoothstep, uniform, uv, vec3 } from 'three/tsl'
import type { Combat } from './combat'
import { roster } from './bosses'
import { has, type Save } from './campaign'
import { Shapes, clamp, matte, pigment, smooth, tau } from './geometry'
import { sites } from './sites'
import { floor } from './terrain'

const {sin,cos,PI}=Math

function guardian(site:number) {
  const i=site%5
  const root=new T.Group(),body=new T.Group(),face=new T.Group()
  const heart=new Shapes(),mask=new Shapes(),light=new Shapes()
  const c=sites[site].color,ink=[0x123633,0x551428,0x13445d,0x253663,0x301941][i]
  const gold=0xffca66,bone=0xffebca
  const coat=matte.clone(),glow=pigment.clone(),color=new T.Color(c)
  const petals:T.Mesh[]=[],fans:{wing:T.Mesh,s:number,layer:number}[]=[]
  const feet:{hip:T.Mesh,knee:T.Mesh,s:number,front:number}[]=[]
  const beast=i===0 || i===3
  const y=beast?1.55:i===4?2.94:i===2?2.72:2.42
  root.add(body)
  body.add(face)
  function attach(parent:T.Object3D,shape:Shapes,x=0,y=0,z=0,material:T.Material=coat) {
    const mesh=new T.Mesh(shape.geometry(),material)
    mesh.castShadow=material===coat
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  if(i===4) {
    for(let j=0;j<2;j++) {
      const petal=new Shapes()
      petal.lump(0,1.5,0,.37,1.48,.45,j%2?gold:ink)
      petal.lump(0,2.37,.14,.23,.6,.28,c)
      petal.lump(0,1.65,.36,.148,.31,.08,j?ink:gold)
      petals.push(attach(body,petal))
    }
    for(let j=2;j<12;j++) {
      const petal=petals[j%2].clone()
      body.add(petal)
      petals.push(petal)
    }
    heart.lump(0,0,0,1.33,1.33,1.33,ink)
    face.position.z=1.1
    light.lump(0,0,0,1.2,.63,.44,c)
    mask.lump(0,0,.38,.18,.52,.1,ink)
    light.lump(.077,.15,.48,.073,.14,.04,bone)
  } else {
    heart.lump(0,0,0,i===2?1.75:.93,.91,1.86,ink)
    heart.lump(0,.41,.65,.98,1.03,1.18,i===3?0x819cba:ink)
    face.position.set(0,.45,1.12)
    mask.lump(0,.28,.35,.8,.95,.76,bone)
    mask.rod([0,.17,.83],[0,-.24,1.46],.39,i===1?.01:.22,i===1?gold:ink)
    mask.rod([0,.55,1.02],[0,1.43,.6],.17,.03,gold)
    for(let j=0;j<8;j++) {
      const z=1-j*.49
      heart.lump(0,.95-j*.098,z,.44-j*.036,.76-j*.06,.45,j%2?ink:c)
    }
    for(const s of [-1,1]) {
      mask.lump(s*.37,.36,.9,.4,.32,.21,ink)
      light.lump(s*.37,.38,1.06,.24,.12,.09,c)
      if(i===0) {
        for(let j=0;j<5;j++) {
          const h=.55+j*.45,x=.47+j*.39
          mask.rod([s*x,h,.28],[s*(x+.39),h+.46,.28],.16-j*.02,.13-j*.02,gold)
          mask.rod([s*x,h,.28],[s*(x-.04),h+1.14,.21],.11,0,bone)
          light.lump(s*x,h+1.14,.21,.093,.19,.093,c)
        }
      }
      if(beast) {
        mask.rod([s*.51,.65,.36],[s*1.04,1.63,-.07],.32,0,ink)
        for(const front of [-1,1]) {
          const thigh=new Shapes(),shin=new Shapes()
          thigh.rod([0,0,0],[0,-.7,0],.36,.24,ink)
          shin.lump(0,0,0,.24,.27,.24,ink)
          shin.rod([0,0,0],[0,-.71,.05],.24,.16,ink)
          shin.rod([0,-.21,0],[0,-.35,0],.28,.23,gold)
          shin.lump(0,-.69,.12,.28,.2,.42,c)
          const hip=attach(body,thigh,s*.57,-.11,front*.94)
          feet.push({hip,knee:attach(hip,shin,0,-.7,0),s,front})
        }
        if(i===3) {
          const spines=new Shapes()
          for(let j=0;j<5;j++)
            spines.rod([0,0,-j*.33],[s*(.97+j*.12),.98,-.53-j*.52],.47,0,j%2?bone:c)
          fans.push({wing:attach(body,spines,s*.5,.4,1),s,layer:0})
        }
      } else {
        for(let layer=0;layer<2;layer++){
          const fan=new Shapes()
          for(let j=layer*6;j<Math.min(11,layer*6+6);j++) {
            const x=s*(4.8-j*.27),z=1.23-j*.47
            const tip=i===1?1.83-j*.29:sin(j*.53)*.73
            fan.rod([0,0,0],[x,tip,z],.56,.025,j%2?ink:c)
            fan.rod([x*.76,tip*.76,z*.76],[x,tip,z],.16,.01,j%3?gold:c)
          }
          if(layer) fan.rod([0,0,-1],[s*1.26,.5,-5],.3,.02,c)
          fans.push({wing:attach(body,fan,.51*s,0,0),s,layer})
        }
      }
    }
  }
  attach(body,heart)
  attach(face,mask)
  attach(face,light,0,0,0,glow)
  const halo=new T.Mesh(new T.TorusGeometry(2.18,.034,6,64),new T.MeshBasicNodeMaterial({color:c}))
  root.add(halo)
  const last=new T.Vector3()
  let time=0,clock=i*1.27,gait=0,stride=0,spin=0,release=2,rage=0
  let pattern:Combat['state']['pattern'],burst=false
  function animate(t:number,state?:Combat['state']) {
    const dt=clamp(t-time,0,.1),distance=last.distanceTo(root.position)
    const moving=state && !state.burst && distance<1 && dt>0?clamp(distance/dt/3.6,0,1):0
    gait=T.MathUtils.damp(gait,moving,13,dt)
    if(moving) stride+=distance*(i===3?2.64:2.95)
    last.copy(root.position)
    time=t
    if(state?.cast || state?.burst) pattern=state.pattern
    release=!state?2:state.burst && !burst?0:release+dt
    burst=!!state?.burst
    rage=state?.phase===2?Math.min(1,rage+dt/1.14):0
    const flare=sin(PI*rage),charge=state?.charge??0
    const recoil=smooth(state?.flash??0,0,.24),stagger=smooth(state?.stun??0,3.3,3.91)
    const coil=smooth(charge,0,.74)*(1-smooth(charge,.81,1))
    const snap=smooth(charge,.81,1)+1-smooth(release,.061,.38)
    const follow=sin(PI*smooth(release,.07,.61))
    const dash=pattern==='dive' || pattern==='frost'
    const bound=dash?sin(PI*smooth(release,0,.27)):0
    clock+=dt*(1+.36*rage)
    const breath=sin(clock*2.24),roll=sin(clock*1.61)
    const flinch=(state?.combo===2?-1:1)*recoil
    let rise=0,pitch=0,lean=0,nod=0,reach=0
    if(i===0) {
      const stamp=pattern==='roots'
      rise=gait*.082*sin(stride*2)+(stamp?.41:-.27)*coil+(stamp?-.18:.24)*snap
      pitch=(stamp?-.42:.16)*coil+(stamp?.23:-.21)*snap-.14*follow
      nod=(stamp?-.26:.38)*coil+(stamp?.43:-.54)*snap-.14*follow
      lean=.086*gait*sin(stride)
    } else if(i===1) {
      rise=-.18*sin(clock*4-.47)+(dash?1.18:.44)*coil-(dash?.52:-.52)*snap+.33*follow
      pitch=(dash?.29:-.27)*coil+(dash?.25:.16)*snap-.16*follow
      lean=.12*roll+.24*bound-.14*follow
      nod=(dash?-.33:-.21)*coil+(dash?-.34:.31)*snap
    } else if(i===2) {
      const tide=pattern==='tide',wave=pattern==='wave'
      rise=.22*breath+(tide?.81:wave?-.14:.49)*coil+(wave?.65:-.28)*snap+.24*follow
      pitch=.094*roll+(tide?-.26:.23)*coil+(wave?-.28:.19)*snap
      lean=.18*roll+(tide?.19:-.23)*coil-.16*follow
      nod=.13*breath+(wave?-.39:.28)*snap
    } else if(i===3) {
      const howl=pattern==='wave'
      rise=gait*.123*sin(stride)-.36*coil+(howl?.32:.12)*snap+.42*bound-.19*follow
      pitch=.094*gait*cos(stride)+.16*coil-.22*snap+.23*follow
      nod=(dash?.24:-.21)*coil-(howl?.62:.12)*snap+.24*follow
      lean=.13*gait*sin(stride*.5)+.21*coil-.22*bound
      reach=bound*1.11
    } else {
      const cross=pattern==='stars'
      spin+=dt*(.39+rage*.41+coil*1.18+snap*2.4)
      rise=.19*breath+(cross?.69:dash?.41:-.34)*coil-.26*snap+.34*follow
      pitch=(dash?.41:-.15)*coil+.23*snap-.19*follow
      lean=.14*roll+(cross?.51:-.22)*coil+.22*follow
      for(let j=0;j<12;j++){
        const s=j%2?1:-1,petal=petals[j]
        const ray=cross && j%3===0
        petal.rotation.set(s*(.19*sin(clock*2+j)+.23*rage)+
          (dash?-.91:pattern==='roots'?-.55:ray?.08:.81)*coil-.49*snap+.19*follow,
          .19*sin(clock+j),s*spin+j*tau/12,'ZXY')
        const span=1+.11*s+.16*rage+.23*flare+(ray?.47:-.13)*coil+.28*snap
        const lower=smooth(-cos(petal.rotation.z+lean),.18,.91)
        petal.scale.y=span-lower*Math.max(0,span-(y+rise+.41*flare-.18)/2.95)
      }
      const blink=1-.88*(1-smooth(Math.abs(clock%5.8-5.4),.01,.14))
      face.scale.y=blink*(1-.72*coil+.43*snap-.43*recoil+.2*rage)
      face.position.x=.12*roll+.16*flinch
    }
    body.position.set(0,y+rise+.044*breath+.41*flare-.21*stagger,.23*snap-.27*recoil)
    body.rotation.set(pitch-.14*recoil-.18*flare,.12*flinch,lean+.11*flinch+.16*stagger)
    face.rotation.set(nod-.21*recoil+.46*stagger+.043*breath,.11*roll*(1-coil)+.24*flinch,-.43*lean)
    body.scale.set(1+.076*coil+.08*flare,1-.071*coil+.053*follow,1+.12*bound)

    for(const {hip,knee,s,front} of feet) {
      const phase=i===0?stride+(s===front?PI:0):stride+s*.47+(front<0?PI:0)
      const rear=front>0 && i===0 && pattern==='roots'?coil:0
      const lift=.28*gait*Math.max(0,cos(phase))+.73*rear+.24*bound
      const dz=.46*gait*sin(phase)+.41*rear+front*reach
      // Zwei gleich lange Glieder: das belastete Bein knickt beim Ducken ein.
      const drop=Math.max(.21,body.position.y-.36+hip.position.x*sin(body.rotation.z)-front*.94*sin(body.rotation.x)-lift)
      const bend=front*Math.acos(clamp(Math.hypot(drop,dz)/1.4,0,1))
      hip.rotation.x=Math.atan2(-dz,drop)-bend-body.rotation.x
      knee.rotation.x=2*bend
    }
    for(const {wing,s,layer} of fans){
      const beat=clock*(i===1?4:2.24)-layer*.72
      if(i===1) {
        const flap=.31*sin(beat)*(1-.8*coil-.77*snap)
        wing.rotation.set(.11*cos(beat),s*(.14*gait+(dash?.26:-.49)*coil+(dash?1.07:.19)*snap),
          s*(flap+(dash?.69:.43)*coil-(dash?.31:.53)*snap+.33*follow+.23*flare),'YXZ')
      } else if(i===2){
        const fold=pattern==='tide'?.86:pattern==='wave'?-.08:.49
        wing.rotation.set(.16*cos(beat),s*(.15*cos(beat)-.44*coil+.27*snap),
          s*(.27*sin(beat+s*.37)+fold*coil-.11*snap+.21*follow+.13*rage)-lean*.73,'YXZ')
      } else {
        wing.rotation.set(.16*gait*cos(stride)+.11*breath,-s*.26*bound,
          s*(.46*coil-.56*bound+.21*follow+.23*rage+.18*flare))
      }
    }
    coat.emissive.copy(color).multiplyScalar(.14*coil+.17*flare+.053*rage)
    coat.emissive.r+=.97*recoil;coat.emissive.g+=.64*recoil;coat.emissive.b+=.42*recoil
    glow.color.setScalar(1.53+2.12*coil+2.7*snap+.74*rage)
    halo.material.color.copy(color).multiplyScalar(2.4+1.53*coil+2.54*flare)
    halo.position.set(0,body.position.y+(beast?.89:.13),-.76)
    halo.scale.setScalar(1+.24*coil+.42*snap+.28*flare+.078*rage+.047*breath)
    halo.rotation.set(.17*roll+.42*coil-.29*snap,.37*sin(clock)+.26*flinch,lean)
  }
  return {root,animate}
}

function warning(scene:T.Scene) {
  const inner=uniform(0),rect=uniform(0),power=uniform(0)
  const xy=uv().sub(.5).abs().mul(2)
  const r=mix(xy.length(),xy.x.max(xy.y),rect)
  const edge=r.sub(inner).min(float(1).sub(r))
  const band=smoothstep(0,.004,edge)
  const border=smoothstep(.008,.038,edge).oneMinus()
  const material=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide})
  material.colorNode=vec3(2.8,power.mul(.41).add(.045),.04)
  material.opacityNode=band.mul(border.mul(.57).add(.21).add(power.mul(.34)))
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),material)
  scene.add(mesh)
  return {mesh,inner,rect,power}
}

export function spirits(scene:T.Scene,battle:Combat,save:Save) {
  // Nur noch für Hüter ohne eigene Datei in `bosses/`.
  const models=sites.map((site,i)=>{
    if(roster[i]) return null
    const model=guardian(i)
    model.root.position.set(site.x,floor(site.x,site.z),site.z)
    scene.add(model.root)
    return model
  })
  const areas=Array.from({length:5},()=>warning(scene))
  const boundary=new T.Mesh(new T.RingGeometry(23.86,24,128).rotateX(-Math.PI/2),new T.MeshBasicNodeMaterial({color:0xffcd76}))
  scene.add(boundary)
  const {state,foe}=battle
  function update(p:T.Vector3,t:number) {
    const index=state.index
    for(const [i,model] of models.entries()) {
      if(!model) continue
      const site=sites[i],root=model.root,active=i===index
      root.visible=active?state.farewell<.78:!has(save.won,i) && Math.hypot(site.x-p.x,site.z-p.z)<300
      if(!root.visible) continue
      if(active) root.position.copy(foe)
      else root.position.set(site.x,floor(site.x,site.z),site.z)
      const lift=active?smooth(state.farewell,.06,.78):0
      root.position.y+=lift*3.25
      root.scale.setScalar(1-lift)
      root.rotation.y=active?state.facing+lift*3.65:Math.atan2(p.x-site.x,p.z-site.z)
      model.animate(t,active?state:undefined)
    }
    boundary.visible=index>=0
    if(index>=0) boundary.position.set(sites[index].x,foe.y+.08,sites[index].z)
    areas.forEach(({mesh,inner,rect,power},i)=>{
      const a=battle.danger[i]
      mesh.visible=!!a
      if(!a) return
      mesh.position.set(a.x,foe.y+.1,a.z)
      mesh.rotation.y=a.angle
      mesh.scale.set(a.width,1,a.length||a.width)
      inner.value=a.inner/a.width
      rect.value=Number(!!a.length)
      power.value=state.burst?1.4:state.charge
    })
  }
  return update
}
