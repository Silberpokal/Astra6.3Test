import * as T from 'three/webgpu'
import { cameraPosition, cross, normalGeometry, positionGeometry, positionView, smoothstep, uv, vec3 } from 'three/tsl'
import type { Combat, Danger } from './combat'
import { arms, type Save } from './campaign'
import { type Gesture, seals, windBlue } from './choreography'
import { clamp, mix, smooth, tau } from './geometry'
import { sites } from './sites'

const {sin,cos,PI}=Math
const gold=new T.Color(0xffc354),pearl=new T.Color(0xfff3cf),coral=new T.Color(0xff5938)
const jade=new T.Color(0x53ffcb),sky=new T.Color(windBlue),loom=seals.map(c=>new T.Color(c))
const palettes=sites.map((site,i)=>({
  light:new T.Color(site.color),
  ink:new T.Color([0x119858,0xea2919,0x147ec9,0x5258cf,0xab37e4][i]),
  tip:new T.Color([0xe7ff77,0xffd343,0xbaffeb,0xd9ffff,0xffd48b][i])
}))

// Zwei Stapel für die ganze Arena. Die Mittellinien werden erst im Vertexshader
// quer zum Blick aufgefächert; das Normalenattribut enthält dazu die Tangente.
function brushes(scene:T.Scene,capacity=544,facets=224) {
  const buffer=(size:number)=>new T.BufferAttribute(new Float32Array(capacity*2*size),size).setUsage(T.DynamicDrawUsage)
  const position=buffer(3),tangent=buffer(3),color=buffer(4),side=buffer(2)
  const index=new T.BufferAttribute(new Uint16Array(capacity*6),1).setUsage(T.DynamicDrawUsage)
  const cloth=new T.BufferGeometry()
  cloth.setAttribute('position',position).setAttribute('normal',tangent)
  cloth.setAttribute('color',color).setAttribute('uv',side).setIndex(index)
  const veil=smoothstep(2,5.6,positionView.z.negate())
  const soft={vertexColors:true,transparent:true,depthWrite:false}
  const silk=new T.MeshBasicNodeMaterial({...soft,side:T.DoubleSide})
  const across=cross(normalGeometry,cameraPosition.sub(positionGeometry))
  silk.positionNode=positionGeometry.add(across.mul(uv().y.div(across.length().max(.001))))
  const edge=uv().x.abs()
  silk.colorNode=vec3(smoothstep(.03,.52,edge).oneMinus().mul(1.6).add(.85))
  silk.opacityNode=veil.mul(smoothstep(.23,1,edge).oneMinus())
  const ribbons=new T.Mesh(cloth,silk)

  const gem=new T.OctahedronGeometry()
  const faces=gem.getAttribute('normal'),tint=new T.Float32BufferAttribute(new Float32Array(faces.count*3),3)
  for(let i=0;i<faces.count;i++){
    const v=1.36+.8*faces.getY(i)+.51*faces.getX(i)
    tint.setXYZ(i,v,v,v)
  }
  gem.setAttribute('color',tint)
  const facet=new T.MeshBasicNodeMaterial(soft)
  facet.opacityNode=veil.mul(.94)
  const sparks=new T.InstancedMesh(gem,facet,facets)
  sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  sparks.setColorAt(0,gold)
  sparks.instanceColor!.setUsage(T.DynamicDrawUsage)
  for(const mesh of [ribbons,sparks]){
    mesh.frustumCulled=mesh.visible=false
    mesh.renderOrder=mesh===ribbons?1:2
    scene.add(mesh)
  }

  const pen=new T.Vector3(),axis=new T.Vector3(),pose=new T.Object3D()
  let n=0,m=0
  function stroke(j:number,r:number,c:T.Color,alpha:number) {
    if(n>=position.count) return
    const {x,y,z}=pen
    for(let k=n;k<n+2;k++){
      position.setXYZ(k,x,y,z)
      color.setXYZW(k,c.r,c.g,c.b,alpha)
      side.setXY(k,k===n?-1:1,k===n?-r:r)
    }
    if(j>0){
      const i=j===1?n-2:n-4
      const dx=x-position.getX(i),dy=y-position.getY(i),dz=z-position.getZ(i)
      for(let k=n-2;k<n+2;k++) tangent.setXYZ(k,dx,dy,dz)
      index.array[m++]=n-2;index.array[m++]=n-1;index.array[m++]=n
      index.array[m++]=n;index.array[m++]=n-1;index.array[m++]=n+1
    }
    n+=2
  }
  function spark(x:number,y:number,z:number,r:number,c:T.Color) {
    if(r<.003 || sparks.count>=sparks.instanceMatrix.count) return
    const length=axis.set(x,y,z).length()
    if(length<.001) return
    pose.position.copy(pen)
    pose.scale.set(r,length,r*.82)
    pose.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,axis.divideScalar(length))
    pose.updateMatrix()
    sparks.setMatrixAt(sparks.count,pose.matrix)
    sparks.setColorAt(sparks.count++,c)
  }
  function flush() {
    ribbons.visible=m>0
    sparks.visible=sparks.count>0
    cloth.setDrawRange(0,m)
    for(const a of [position,tangent,color,side,index]) a.needsUpdate=true
    sparks.instanceMatrix.needsUpdate=sparks.instanceColor!.needsUpdate=true
    n=m=0
  }
  return {pen,stroke,spark,flush,sparks,ribbons}
}

// Eigener, kleiner Stapel: Die Windschule und der Flug brauchen keine Arena.
export function windTrails(scene:T.Scene,battle:Combat,save:Save,rig:T.Object3D,muzzle:T.Object3D,
  limbs:{s:number,sleeve:T.Object3D,wing:T.Object3D}[]) {
  const {state,foe}=battle
  const {pen,stroke,spark,flush,sparks,ribbons}=brushes(scene,128,48)
  const origin=new T.Vector3(),end=new T.Vector3(),axis=new T.Vector3()
  function local(x:number,y:number,z:number) {
    pen.set(x,y,z).applyMatrix4(rig.matrixWorld)
  }

  function brushwork(a:Gesture,t:number) {
    const style=save.weapon,k=state.progress,age=k-a.contact
    const twin=style===3,bolt=style===2
    const color=a.finisher?gold:loom[style]
    const reach=arms[style].reach+(a.heavy?.75:0)
    for(const {s,sleeve} of limbs) {
      if(!a.heavy && s!==a.hand && !twin) continue
      sleeve.localToWorld(pen.set(0,-.53,0))
      spark(.01,.26*(a.wind+a.echo),0,.13*(a.wind+a.echo),twin && s<0 && !a.finisher?sky:color)
    }
    if(a.heavy && a.wind>0) {
      for(let i=0;i<18;i++){
        const b=i*2.4+t*6,u=(i*.618+t*1.6)%1,r=(1-u)*1.16+.51
        local(r*sin(b),.14+u*1.82,r*cos(b))
        spark(.025*sin(b),.18,.025*cos(b),.051*a.wind*sin(PI*u),i%3?color:pearl)
      }
    }
    if(!a.echo) return
    const tail=smooth(age,-.04,.31)
    const width=(a.heavy?.32:a.third?.25:.18)*a.echo
    for(let i=0;i<2;i++) {
      const c=i?twin && !a.finisher?sky:pearl:color
      const s=a.side*(i && (twin || a.finisher)?-1:1)
      for(let j=0;j<=26;j++){
        const v=j/26,u=mix(tail,a.sweep,v),b=(u-.5)*(a.third?3.76:2.82)
        const r=reach*(.62+.16*sin(PI*u))+.17*i
        const z=bolt?.135*sin(37*u)*sin(PI*u):0
        if(a.heavy){
          const fan=a.finisher?1.36:.42
          local(-s*b*fan,2.86-2.47*u+.16*i+z,-r*(1-.52*b*b))
        } else if(style===0) {
          const angle=u*6.6+i*PI
          local(s*(.41-.37*u+.18*cos(angle)),1.02+.27*sin(angle)+(a.third?1.17*u:.24*u),
            -.35-r*smooth(u,0,.71))
        } else {
          const y=a.third?.31+2.03*u:a.back?.84+.98*u:1.87-.94*u
          local(-s*r*sin(b)+z,y+.17*i+z,-r*cos(b)*(twin?.82+.27*u:1))
        }
        const w=width*(i && !twin && !a.finisher?.35:1)*sin(PI*v)**.67
        stroke(j,w,c,.93*a.echo)
        if(j%5===3) spark(.084*sin(j),.17*cos(j),.042,w*.43,j%2?c:pearl)
      }
    }
    if(a.heavy && age>0) {
      const r=smooth(age,0,.31)*(a.finisher?2.35:1.19)
      for(let j=0;j<=36;j++){
        const b=j*tau/36
        local(r*cos(b),.24+.37*a.echo+.1*sin(6*b),r*sin(b)-reach*.54)
        stroke(j,width*(.42+.17*cos(6*b)),color,a.echo)
        if(j%3===0) spark(.18*cos(b),a.echo*(a.finisher?.62:.28),.18*sin(b),width*.31,pearl)
      }
    }
  }

  function dragon(a:Gesture,t:number) {
    muzzle.localToWorld(origin.set(0,-.069,-.674))
    const k=state.progress
    if(state.index>=0 && rig.position.distanceTo(foe)<=19) {
      end.copy(foe)
      end.y+=1.92
    } else end.set(0,2,-8).applyMatrix4(rig.matrixWorld)
    axis.subVectors(end,origin).setY(0).normalize().cross(T.Object3D.DEFAULT_UP)
    for(let j=0;j<15;j++) {
      const b=j*2.4+t*9,r=(.47+.18*cos(j))*a.call
      pen.copy(origin).addScaledVector(axis,r*cos(b));pen.y+=r*sin(b)
      spark(.041,.134,.021,.062*a.call,j%3?jade:gold)
    }
    const head=smooth(k,.26,a.contact),tail=smooth(k,.47,.77)
    if(head===tail) return
    for(let i=-1;i<=1;i++) for(let j=0;j<=32;j++) {
      const u=j/32,v=mix(tail,head,u),b=t*15-v*12
      const f=sin(u*PI),r=i*(.115+.23*f)*a.call
      pen.lerpVectors(origin,end,v).addScaledVector(axis,r*cos(b))
      pen.y+=r*sin(b)
      stroke(j,(i?.063:.182)*(.44+.56*f)*a.call,i?i<0?sky:jade:pearl,a.call)
      if(i && j%6===0) spark(.053,.21*f,.053,.072*f*a.call,j%4?gold:jade)
    }
  }

  return (a:Gesture,t:number,flight:number,climb:number,beat:number)=>{
    if(!(a.arc || a.call || a.tuck || flight)) {
      ribbons.visible=sparks.visible=false
      return
    }
    sparks.count=0
    rig.updateWorldMatrix(true,false)
    if(a.strike) brushwork(a,t)
    else if(a.summon) dragon(a,t)
    else for(const {s,wing} of limbs) {
      if(flight) {
        wing.localToWorld(origin.set(s*1.48,.36+.26*sin(beat-1.39),-.17))
        rig.worldToLocal(origin)
      }
      for(let j=0;j<=22;j++) {
        const u=j/22,w=sin(u*PI)
        if(flight) {
          const r=u*(1.42+3.53*flight)
          local(origin.x+s*u*.18,origin.y-climb*r+.16*u*sin(beat-u*4),origin.z+r)
          stroke(j,.058*flight*(1-u),s<0?jade:pearl,.54*flight*(1-u))
        } else {
          const b=tau*(a.roll-.51*u)+.24*s
          local(s*(.36+.12*sin(b)),.88-.71*cos(b),.72*sin(b)+u*1.94)
          stroke(j,.123*w*a.tuck,state.boost?gold:s<0?jade:coral,.91*a.tuck)
          if(j%4===1) spark(s*.12,.13,.02,.065*w*a.tuck,pearl)
        }
      }
    }
    flush()
  }
}

export function resonance(scene:T.Scene,battle:Combat,save:Save) {
  const {state,foe,danger,drill}=battle
  const {pen,stroke,spark,flush,sparks,ribbons}=brushes(scene)
  const fields:Danger[]=[]
  const hit=new T.Vector3(),wound=new T.Vector3()
  let id=-1,phase=1,change=2,release=2,burst=0,flash=0,hurt=0,strike=1,shock=1
  let strength=0,angle=0,hand=1
  let {light,ink,tip}=palettes[0]
  let style=save.weapon,lesson=save.training,mastery=save.mastery,learned=-2

  function at(center:{x:number,z:number},a:number,x:number,y:number,z:number) {
    const s=sin(a),c=cos(a)
    pen.set(center.x+c*x+s*z,foe.y+y,center.z-s*x+c*z)
  }
  function star(r:number,c:T.Color) {
    spark(0,r,0,r*.18,c)
    spark(cos(state.facing)*r*.71,0,-sin(state.facing)*r*.71,r*.14,c)
  }

  function school(p:T.Vector3,t:number) {
    if(lesson!==save.training || mastery!==save.mastery || style!==save.weapon){
      lesson=save.training;mastery=save.mastery;style=save.weapon
      learned=t
    }
    const u=smooth(t-learned,0,1.24),lift=sin(PI*u)
    if(!drill.moves.length && u===1) {sparks.visible=ribbons.visible=false;return}
    sparks.count=0
    const petals=drill.moves.length || 5
    for(let i=0;i<petals;i++) {
      const bright=i<drill.hits || !drill.moves.length
      for(let j=0;j<=24;j++){
        const a=t*.63+tau*(i+j/24)/petals,b=j*PI/24
        const r=1.13+.39*sin(b)**2+lift*.75
        pen.set(p.x+r*cos(a),p.y+.31+lift*(.63+sin(b)),p.z+r*sin(a))
        stroke(j,(.023+.048*lift)*sin(b),bright?gold:loom[style],bright?1:.58)
        if(j===12) star(.12+lift*.24,bright?pearl:loom[style])
        if(lift>0 && j%3===1) spark(.08*cos(a),.14+lift*.21,.08*sin(a),.059*lift,loom[style])
      }
    }
    flush()
  }

  function returnVoice(p:T.Vector3,u:number) {
    const fade=sin(PI*u)
    for(let i=0;i<5;i++){
      for(let j=0;j<=32;j++){
        const v=j/32,k=smooth(u-.21*(1-v),.09,.95)
        const a=i*tau/5+u*5.6+v*1.8,r=(1-k)*(.68+1.42*fade)
        pen.lerpVectors(foe,p,k)
        pen.x+=cos(a)*r
        pen.z+=sin(a)*r
        pen.y+=2.1-.81*k+sin(PI*k)*2.47+r*.43*sin(a+v)
        stroke(j,.125*v*fade,i%2?light:gold,v*fade)
        if(j===32) star(.37*fade,pearl)
      }
    }
  }

  function mantle(t:number,power:number) {
    const a=state.facing,force=.36+.64*power,hard=phase===2
    for(const s of [-1,1]){
      if(id===4){
        for(let j=0;j<=36;j++){
          const u=j/36,b=s*(t*1.13+power*1.6+u*5.3),r=3.1+.8*power
          at(foe,a,cos(b)*r,2.75+sin(b)*r*.56+s*cos(b)*1.34,sin(b)*1.38)
          stroke(j,(.024+.115*u)*force,j<17?ink:light,u)
          if(j===36 || j===24) star((j===36?.52:.29)*force,tip)
        }
      } else if(id===3){
        for(let i=0;i<5;i++){
          const h=.21+force*(.29+.29*sin(i*.8))
          at(foe,a,s*(1.23+i*.42+power*.5),1.1+i*.57+.14*sin(t*2+i)+power*.69,-i*.42)
          spark(s*h*.4,h,-h*.21,h*.24,i%2?light:ink)
          pen.y+=h
          star(.23*force,tip)
        }
      } else for(let i=0;i<(id===1?3:2);i++){
        const sway=sin(t*2+s+i)
        for(let j=0;j<=20;j++){
          const u=j/20,b=u*5.4+.28*sway
          if(id===0){
            const r=1.22+u*1.28+.67*sin(b+i*PI)
            at(foe,a,s*r,.2+u*(3.08+1.26*power+i*.87)+.22*sin(2*b),.85*cos(b+i*PI))
          }else if(id===1){
            at(foe,a,s*(1+u*(4-i*.45)),2.2+u*(.7-i*.76+2.1*power)+.46*sin(b-t*2)*u,-u*(1+i))
          }else{
            const r=(1.35+.63*power)*(1-u*.71)
            at(foe,a,s*(3.06+r*cos(b+PI)),2.38+.48*sway+i*.78+r*sin(b+PI),1.45*sin(b+i))
          }
          stroke(j,(id===1?.29:.17)*force*sin(PI*u),u<.36?ink:light,.57+.39*power)
          if(id===0 && j%5===4) spark(s*.22,.18,.09,.1*force,tip)
        }
      }
    }
    for(let i=0;i<(hard?42:26);i++){
      const u=(i*.618+t*(id===1?.76:.41))%1,b=i*2.4+t*.64+u
      const r=(3.8-u*1.88)*(1-.32*power),w=(.03+.048*force)*sin(PI*u)
      at(foe,b,0,.34+3.94*(id===3?1-u:u),r)
      spark(w*cos(b),w*(id===1?4:1.7),-w*sin(b),w,hard && i%3===0?gold:i%2?light:tip)
    }
    if(change<1.14){
      const k=change/1.14
      for(let i=0;i<7;i++) for(let j=0;j<=16;j++){
        const u=j/16,b=i*tau/7+3*k+u*1.31
        at(foe,b,0,.23+u*k*7.4,1.76+(1-u)*3*sin(PI*k))
        stroke(j,.23*sin(PI*u),i%2?light:gold,sin(PI*k))
        if(j===16) star(.43*sin(PI*k),gold)
      }
    }
  }

  function roots(d:Danger,charge:number,lift:number,fade:number) {
    const count=d.width>3?13:7
    for(let i=0;i<count;i++){
      const a=i*tau/count,h=(.22+.42*charge+lift*(1.8+.71*sin(i*2.3)))*Math.min(1,d.width*.32)
      for(let j=0;j<=10;j++){
        const u=j/10,r=d.width*(.39+.53*sin(u*2.1))
        at(d,a,.34*sin(u*5+i),.15+h*u*u,r)
        stroke(j,(.105+.17*lift)*(1-u*u),u<.5?ink:light,fade)
        if(j===6 || j===9) spark(.37*cos(a+i),.24*h,-.37*sin(a+i),.105*fade,tip)
      }
    }
  }

  function rain(d:Danger,charge:number,lift:number,fade:number) {
    for(let i=0;i<4;i++){
      const a=i*PI/2+.41
      for(let j=0;j<=10;j++){
        const u=j/10,h=(1-charge*charge)*(6+i*.82)+u*(2.4+lift)
        at(d,a,.42*sin(4*u)*lift,.23+h,d.width*(.43+.41*lift)+h*.29)
        stroke(j,(.22+.21*lift)*(1-u),u<.3?tip:u<.7?light:ink,fade)
        if(!j) spark(.11*sin(a),.31,.11*cos(a),.14*fade,tip)
      }
    }
  }

  function surf(d:Danger,t:number,charge:number,lift:number,fade:number) {
    const tide=d.width>30,count=tide?10:16
    for(let i=0;i<count;i++) for(let j=0;j<=14;j++){
      const u=j/14,a=(i+u*.91)*tau/count+t*(tide?.72:.21)
      const r=d.inner+(tide?.36+1.24*(1-u):.68+.27*sin(PI*u))
      const h=(.18+charge*(tide?.89:.45)+lift*.72)*sin(PI*u)**2
      at(d,a,0,.19+h,r)
      stroke(j,(.11+.22*h)*sin(PI*u),j<6?ink:light,fade)
      if(j===7 || j===9){
        pen.y+=h*.38
        spark(.19*cos(a),h*.24,-.19*sin(a),.076*fade,tip)
      }
    }
  }

  function lane(d:Danger,charge:number,casting:boolean,fade:number) {
    const ice=id===3,progress=casting?0:1-state.burst
    for(const s of [-1,1]) for(let j=0;j<=32;j++){
      const u=j/32,crest=smooth(progress-u,-.09,.12)
      const w=sin(PI*u),h=(.19+.46*charge+1.72*crest)*(.61+.33*sin(j*1.47))
      at(d,d.angle,s*(d.width*.81+.19*sin(u*8)),.21+h*.32,(2*u-1)*d.length)
      stroke(j,w*(.11+.32*crest),u<progress?tip:light,fade)
      if(j%2){
        if(ice) spark(s*.36*cos(d.angle),h,-s*.36*sin(d.angle),(.12+.19*crest)*fade,j%4===1?light:ink)
        else {
          pen.y+=h*.57
          spark(-sin(d.angle)*h*.78,h*.51,-cos(d.angle)*h*.78,.117*fade,tip)
        }
      }
    }
  }

  function constellation(d:Danger,charge:number,lift:number,fade:number) {
    for(const s of [-1,1]) for(let j=0;j<=22;j++){
      const u=j/22,b=u*9-charge*4
      const z=d.length*u*(1-charge*.71+lift*.69)
      at(d,d.angle,s*.41*sin(b),.57+.28*cos(b)+lift*.82,s*z)
      stroke(j,.09+.16*lift,u<.42?tip:light,fade*(1-u))
      if(j%5===2) star((.39+lift*.32)*fade,tip)
    }
  }

  function spray(d:Danger,count:number) {
    const u=release/.63,k=1-(1-u)**2
    for(let i=0;i<count;i++){
      const b=i*2.4,s=i%2?1:-1
      const h=(1.26+.67*cos(i*4))*sin(PI*u)
      if(d.length){
        const stars=fields.length>1
        const z=stars?s*(i*.68+k*4):d.length*(2*i/count-1)
        if(!stars && i/count>1-state.burst) continue
        at(d,d.angle,s*d.width*(.66+.37*k),.32+h,z)
      }else{
        const r=d.inner?d.inner+.65+3*k:d.width*(.54+.47*k)
        at(d,b,.42*sin(b)*k,.46+h*1.44,r)
      }
      const w=.087*(1-u)
      spark(w*cos(b)*2,w*(1-2*u)*(id===1?6:3),w*sin(b)*2,w,i%3?light:tip)
    }
  }

  function spell(t:number) {
    const casting=!!state.cast,areas=casting?danger:fields
    const charge=casting?state.charge:1,lift=casting?0:smooth(release,0,.12)
    const fade=casting?smooth(charge,0,.23):1-smooth(release,.18,.63)
    for(const d of areas){
      if(d.length){
        if(areas.length>1) constellation(d,charge,lift,fade)
        else lane(d,charge,casting,fade)
      }else if(d.inner){
        const wave=d.width<30
        surf(d,t,charge,lift,wave && !casting?smooth(state.burst,0,.15):fade)
      }else if(areas.length>2) rain(d,charge,lift,fade)
      else roots(d,charge,lift,fade)
      if(!casting && release<.63 && (!d.inner || d.width>30)) spray(d,Math.floor(36/areas.length))
    }
  }

  function scatter(center:T.Vector3,u:number,size:number,enemy:boolean) {
    const k=1-(1-u)**3
    for(let i=0;i<(enemy?24:13);i++){
      const b=i*2.4,r=(.53+.37*sin(4*i))*size,vy=.23+.72*sin(i*7)
      const x=r*sin(b),z=r*cos(b),y=size*vy,w=(1-u)*.24
      pen.set(center.x+x*k,center.y+y*k-u*u,center.z+z*k)
      spark(x*w,(y-u)*w,z*w,.065*(1-u),i%3===0?pearl:enemy?gold:coral)
    }
    if(enemy && u<.58){
      for(let j=0;j<=12;j++){
        const v=j/6-1
        at(center,angle,v*size*hand,1.74+v*size*.59+u,size*(.16-.37*v*v))
        stroke(j,.27*(1-v*v),j<7?pearl:gold,1-u/.58)
      }
    }
  }

  return (p:T.Vector3,t:number,dt:number)=>{
    if(state.index<0){
      id=-1
      school(p,t)
      return
    }
    if(id!==state.index){
      id=state.index
      ;({light,ink,tip}=palettes[id])
      phase=1
      change=release=strike=shock=2
      burst=flash=hurt=0
    }
    change+=dt;release+=dt;strike+=dt;shock+=dt
    if(phase!==state.phase) {phase=state.phase;change=0}
    // Kopie der Liste, nicht der Flächen: Die Welle wandert noch während
    // der Entladung. Erst danach leert der Kampf die Liste für die Nachglut.
    if(state.burst && !burst){
      release=0
      fields.length=0
      fields.push(...danger)
    }
    if(state.flash>flash){
      strike=0
      strength=clamp(.98+state.damage*.025,1.22,2.5)
      angle=Math.atan2(p.x-foe.x,p.z-foe.z)
      hand=state.combo===2?-1:1
      hit.copy(foe)
      hit.x+=sin(angle)*1.31;hit.z+=cos(angle)*1.31;hit.y+=1.82
    }
    if(state.hurt>hurt) {shock=0;wound.copy(p);wound.y+=1.18}
    burst=state.burst;flash=state.flash;hurt=state.hurt
    sparks.count=0
    if(state.result==='victory') returnVoice(p,state.farewell)
    else {
      mantle(t,Math.max(state.charge,1-smooth(release,0,.53),phase===2?.35:0))
      if(state.cast || burst || release<.63) spell(t)
    }
    if(strike<.39) scatter(hit,strike/.39,strength,true)
    if(shock<.38) scatter(wound,shock/.38,1.46,false)
    flush()
  }
}
