import * as T from 'three/webgpu'
import { attribute, cameraPosition, cameraWorldMatrix, cos, cross, float, mix as blend, positionGeometry, positionView, sin, smoothstep, step, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { clone as copyRig } from 'three/addons/utils/SkeletonUtils.js'
import { abilities, arms, type FieldKind, type Strike } from './arms'
import type { Save } from './campaign'
import { type Gesture, swingAim, tip, windBlue } from './choreography'
import type { Combat, Flash } from './combat'
import { skill, stage } from './contracts'
import { duelMagic } from './duelmagic'
import { clamp, mix, smooth, tau } from './geometry'
import { brushes } from './strokes'
import { floor } from './terrain'
import { clock, sample } from './weather'

const {sin:sn,cos:cs,PI}=Math
const rnd=(a=1,b?:number)=>b===undefined?Math.random()*a:a+Math.random()*(b-a)
const gold=new T.Color(0xffc354),pearl=new T.Color(0xfff3cf),coral=new T.Color(0xff5938),white=new T.Color(0xffffff)
const jade=new T.Color(0x53ffcb),azure=new T.Color(windBlue),dust=new T.Color(0x9a8b78),rock=new T.Color(0x4a3b38),stone=new T.Color(0x75604f)
const petalPink=new T.Color(0xff8cc4),alarm=new T.Color(0xff2a3c),violet=new T.Color(0x9a5cff)
const tones=arms.map(arm=>({light:new T.Color(arm.light),core:new T.Color(arm.core),ink:new T.Color(arm.ink)}))
const glow=abilities.map(a=>new T.Color(a.color))

// ---------------------------------------------------------------------- Teilchen
// Die Grafikkarte rechnet die Flugbahn aus Start, Geschwindigkeit und Geburtszeit. Der Prozessor schreibt nur neue Teilchen.

const Kind={spark:0,petal:1,dust:2,star:3,ring:4,ember:5} as const
type Grain={life?:number,size?:number,color?:T.Color,drag?:number,fall?:number,spin?:number}

function grains(scene:T.Scene,capacity=900) {
  const quad=new T.InstancedBufferGeometry()
  quad.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  quad.setAttribute('normal',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1],3))
  quad.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
  quad.setIndex([0,1,2,0,2,3])
  quad.instanceCount=capacity
  const store=(name:string)=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
    quad.setAttribute(name,a)
    return a
  }
  const start=store('aStart'),move=store('aMove'),look=store('aLook'),sort=store('aSort')
  for(let i=0;i<capacity;i++) {start.setW(i,-99);move.setW(i,.01)}
  const s=attribute<'vec4'>('aStart','vec4'),v=attribute<'vec4'>('aMove','vec4')
  const l=attribute<'vec4'>('aLook','vec4'),o=attribute<'vec4'>('aSort','vec4')
  const age=clock.sub(s.w),k=age.div(v.w).saturate(),alive=step(age,v.w).mul(step(0,age))
  const kind=o.x,is=(n:number)=>step(kind.sub(n).abs(),.5)
  const slow=age.mul(o.y).negate().exp()
  const centre=s.xyz.add(v.xyz.mul(slow.oneMinus().div(o.y))).sub(vec3(0,o.z.mul(age).mul(age).mul(.5),0))
  const speed=v.xyz.mul(slow).sub(vec3(0,o.z.mul(age),0))
  const sharp=is(Kind.spark),smoke=is(Kind.dust),halo=is(Kind.ring),leaf=is(Kind.petal),shine=is(Kind.star)
  const grow=sharp.mul(k.oneMinus()).add(smoke.mul(k.sqrt().mul(1.7).add(.4))).add(halo.mul(k.oneMinus().pow(3).oneMinus()))
    .add(leaf.mul(smoothstep(1,.7,k))).add(shine.mul(sin(k.oneMinus().mul(Math.PI*.5)).pow(2))).add(is(Kind.ember).mul(k.oneMinus()))
  const size=l.w.mul(grow).mul(alive)
  const right=cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz,top=cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz
  const turn=o.w.mul(age).add(s.x.mul(7)),spun=right.mul(cos(turn)).add(top.mul(sin(turn)))
  const view=cameraPosition.sub(centre).normalize()
  const length=speed.length().max(.001)
  const axis=blend(spun,speed.div(length),sharp)
  const across=cross(axis,view).normalize()
  const p=positionGeometry
  const flutter=blend(float(1),cos(age.mul(o.w).mul(1.7)).abs().mul(.8).add(.2),leaf)
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide})
  m.positionNode=centre.add(axis.mul(p.y).mul(size).mul(blend(float(1),length.mul(.16).add(1.2),sharp)))
    .add(across.mul(p.x).mul(size).mul(blend(float(1),float(.2),sharp)).mul(flutter))
  const q=uv().mul(2).sub(1),r=q.length(),hue=l.rgb
  const puff=sample(uv().mul(.17).add(s.xy.mul(.31))).r
  const cross4=q.x.abs().mul(q.y.abs()).mul(-38).exp().mul(smoothstep(1,.1,r))
  const alpha=sharp.mul(smoothstep(1,.1,q.x.abs().add(q.y.abs().mul(.6))))
    .add(leaf.mul(smoothstep(1,.8,q.x.mul(q.y.mul(.6).add(1.35)).length().add(q.y.abs().pow(3).mul(.6)))))
    .add(smoke.mul(smoothstep(1,.15,r)).mul(smoothstep(.2,.75,puff)).mul(k.oneMinus()).mul(.62))
    .add(shine.mul(cross4.add(smoothstep(.22,0,r))))
    .add(halo.mul(smoothstep(.055,0,r.sub(.9).abs())).mul(k.oneMinus()).mul(.8))
    .add(is(Kind.ember).mul(smoothstep(1,.2,r)))
  m.opacityNode=alpha.saturate().mul(smoothstep(.4,1.6,positionView.z.negate()))
  const hot=sharp.add(shine).add(halo).add(is(Kind.ember)).min(1)
  m.colorNode=blend(hue,vec3(1),hot.mul(smoothstep(.75,0,r)).mul(.75)).mul(hot.mul(1.9).sub(shine.mul(1.05)).sub(halo.mul(1.1)).add(leaf.mul(.35)).add(.95))
  const mesh=new T.Mesh(quad,m)
  mesh.frustumCulled=false
  mesh.renderOrder=3
  scene.add(mesh)
  let next=0,fresh=false
  function emit(kind:number,x:number,y:number,z:number,vx:number,vy:number,vz:number,
    {life=.5,size=.12,color=gold,drag=2.4,fall=0,spin=0}:Grain={}) {
    start.setXYZW(next,x,y,z,clock.value)
    move.setXYZW(next,vx,vy,vz,life)
    look.setXYZW(next,color.r,color.g,color.b,size)
    sort.setXYZW(next,kind,Math.max(.05,drag),fall,spin)
    next=(next+1)%capacity
    fresh=true
  }
  function flush() {
    if(!fresh) return
    for(const a of [start,move,look,sort]) a.needsUpdate=true
    fresh=false
  }
  return {emit,flush}
}

// ---------------------------------------------------------------------- Klingenspuren

type Cut={on:boolean,st:Strike|null,serial:number,head:number,tail:number,age:number,life:number,matrix:T.Matrix4,
  weapon:number,wide:number,flip:number,hot:boolean,lance:number}
function cuts(scene:T.Scene,capacity=10,steps=48) {
  const rows=steps+1,count=capacity*rows*2,g=new T.BufferGeometry()
  const buffer=(size:number)=>new T.BufferAttribute(new Float32Array(count*size),size).setUsage(T.DynamicDrawUsage)
  const position=buffer(3),shape=buffer(4),light=buffer(3),ink=buffer(3),normal=buffer(3)
  g.setAttribute('position',position).setAttribute('aShape',shape).setAttribute('aLight',light).setAttribute('aInk',ink).setAttribute('normal',normal)
  for(let i=0;i<count;i++) normal.setY(i,1)
  const index:number[]=[]
  for(let c=0;c<capacity;c++) for(let j=0;j<steps;j++) {
    const a=(c*rows+j)*2
    index.push(a,a+1,a+2,a+2,a+1,a+3)
  }
  g.setIndex(index)
  // x: 0 Ende … 1 Spitze, y: 0 innen … 1 Schneide, z: Alter 0..1, w: Zufall; negativ = Stoß, heller Kern in der Mitte.
  const a=attribute<'vec4'>('aShape','vec4'),thrust=step(a.w,0),seed=a.w.abs()
  const along=a.x,middle=a.y.sub(.5).abs().mul(2).oneMinus(),v=blend(a.y,middle,thrust)
  const streak=sample(vec2(along.mul(.16).sub(clock.mul(.5)).add(seed),v.mul(.62).add(seed.mul(1.7)))).r
  const fine=sample(vec2(along.mul(.31).sub(clock.mul(.9)).add(seed.mul(.6)),v.mul(1.9))).g
  const edge=smoothstep(blend(float(.7),float(.84),thrust),blend(float(.95),float(1),thrust),v).mul(blend(smoothstep(1,.985,v),float(1),thrust))
  const body=smoothstep(0,.5,v).pow(1.3).mul(smoothstep(.34,.62,streak.mul(.75).add(v.mul(.42))))
  const fade=a.z.oneMinus(),ragged=smoothstep(a.z.mul(1.15).sub(.12),a.z.mul(1.15).add(.2),streak.mul(.62).add(along.mul(.5)).add(v.mul(.12)))
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide})
  const core=attribute<'vec3'>('aLight','vec3'),dark=attribute<'vec3'>('aInk','vec3')
  m.colorNode=blend(dark.mul(.9),core.mul(1.35),smoothstep(.12,.72,v.add(fine.sub(.5).mul(.5))))
    .add(blend(core,vec3(1),.72).mul(edge).mul(fade.mul(1.9).add(.5)))
  m.opacityNode=body.mul(.82).add(edge).saturate().mul(ragged).mul(smoothstep(0,.2,along)).mul(fade.mul(1.6).min(1))
    .mul(smoothstep(.6,2.2,positionView.z.negate()))
  const mesh=new T.Mesh(g,m)
  mesh.frustumCulled=mesh.visible=false
  mesh.renderOrder=4
  scene.add(mesh)
  const list:Cut[]=Array.from({length:capacity},()=>({on:false,st:null,serial:-1,head:0,tail:0,age:0,life:.3,matrix:new T.Matrix4(),
    weapon:0,wide:1,flip:1,hot:false,lance:-1}))
  const dir=new T.Vector3(),pen=new T.Vector3(),hue=new T.Color()
  function start(st:Strike,weapon:number,serial:number,more:Partial<Cut>={}) {
    const cut=list.find(c=>!c.on)??list[0]
    Object.assign(cut,{on:true,st,serial,weapon,head:0,tail:0,age:0,life:.26+.07*Math.min(3,st.power),wide:1,flip:1,hot:false,lance:-1},more)
  }
  const blank=new T.Vector3()
  function write(c:number) {
    const cut=list[c],st=cut.st!,tone=tones[cut.weapon],old=clamp(cut.age/cut.life,0,1),base=c*rows*2
    // Am Hang hebt die Geländeneigung den Bogen an, sonst schneidet ihn der Boden ab.
    const e=cut.matrix.elements,ox=e[12],oz=e[14],base0=floor(ox,oz)+.14
    const gx=(floor(ox+2,oz)-floor(ox-2,oz))/4,gz=(floor(ox,oz+2)-floor(ox,oz-2))/4
    const reach=st.reach,head=cut.hot?hue.copy(tone.light).lerp(tone.core,.4):tone.light
    for(let j=0;j<rows;j++) {
      const u=j/steps,k=base+j*2
      if(cut.lance>=0) {
        // Stoß: zwei gekreuzte Lanzenblätter nach vorn.
        // Beginnt an der Hand und auf ihrer Höhe, nicht vor dem Gesicht.
        const way=tip(st),punch=st.motion==='punch' || way==='back',far=mix(.7,reach*(way==='back'?.5:punch?.95:1.04),cut.head),near=mix(.6,far*.75,smooth(old,0,1)),z=mix(near,far,u)
        const w=(punch?.26:.24)*cut.wide*Math.max(.8,Math.min(1.7,st.spread+.45))*sn(PI*Math.min(1,u**.62))*(1+.5*old)
        const x=cut.lance?w:0,y=cut.lance?0:w,h=punch?.98-.04*u:.9-.03*u
        if(way==='down') {
          // Sturz: Die Spur steht senkrecht über der Spitze und läuft ihr in den Boden nach.
          const low=mix(1.1,.1,cut.head),d=mix(mix(mix(1.3,2.2,cut.head),low+.3,smooth(old,0,1)),low,u)
          pen.set(-x,d,-.58-y).applyMatrix4(cut.matrix);position.setXYZ(k,pen.x,pen.y,pen.z)
          pen.set(x,d,-.58+y).applyMatrix4(cut.matrix);position.setXYZ(k+1,pen.x,pen.y,pen.z)
        } else {
          pen.set(-x,h-y,-z).applyMatrix4(cut.matrix);position.setXYZ(k,pen.x,pen.y,pen.z)
          pen.set(x,h+y,-z).applyMatrix4(cut.matrix);position.setXYZ(k+1,pen.x,pen.y,pen.z)
        }
      } else {
        const ring=st.form==='ring',s=mix(cut.tail,cut.head,u)
        swingAim(st,s,dir)
        if(cut.flip<0) {if(st.tilt*st.tilt>.2) dir.y*=-1;else dir.x*=-1}
        const bite=ring?sn(PI*u**1.5)**.8*1.1:(u**.8)*Math.sqrt(1-u)*2.3,whip=st.motion==='whip'
        const rim=reach*(ring?mix(.5,.92,Math.sqrt(u)):whip?.97:.94)*(1+.06*old)
        const thick=(whip?.12:ring?.42:st.motion==='slam'?.62:.6)*Math.min(1,(ring?2.6:whip?9:4.4)/reach)*cut.wide*bite*(1-.35*old)
        const lift=ring?.92:st.motion==='slam'?1.12:1
        for(let side=0;side<2;side++) {
          const r=rim*(side?1:1-thick)
          pen.set(dir.x*r,Math.max(.07,lift+dir.y*r),dir.z*r-.1).applyMatrix4(cut.matrix)
          position.setXYZ(k+side,pen.x,Math.max(pen.y,base0+gx*(pen.x-ox)+gz*(pen.z-oz)),pen.z)
        }
      }
      for(let side=0;side<2;side++) {
        shape.setXYZW(k+side,st.form==='ring' && cut.lance<0?.32+.68*u:u,side,old,(cut.lance>=0?-1:1)*(.11+c*.137))
        light.setXYZ(k+side,head.r,head.g,head.b)
        ink.setXYZ(k+side,tone.ink.r,tone.ink.g,tone.ink.b)
      }
    }
  }
  let filled=0
  function update(dt:number,serial:number,sweep:number,rig:T.Object3D) {
    let any=false
    for(let c=0;c<capacity;c++) {
      const cut=list[c]
      if(!cut.on) {
        if(filled>>c&1) {for(let j=0;j<rows*2;j++) position.setXYZ(c*rows*2+j,blank.x,-999,blank.z);filled&=~(1<<c)}
        continue
      }
      if(cut.serial===serial && sweep>=cut.head) {
        cut.head=sweep
        cut.matrix.copy(rig.matrixWorld)
        if(sweep>.97) cut.age+=dt
      } else {
        cut.head=Math.min(1,cut.head+dt*7)
        cut.age+=dt
      }
      cut.tail=Math.max(cut.st!.form==='ring'?cut.head-.82:0,smooth(cut.age/cut.life,.1,1.2)*.55)
      if(cut.age>=cut.life) {cut.on=false;continue}
      if(cut.head<=.01) continue
      any=true
      filled|=1<<c
      write(c)
    }
    mesh.visible=any
    if(any) for(const item of [position,shape,light,ink]) item.needsUpdate=true
  }
  return {start,update}
}

// ---------------------------------------------------------------------- Bodenzeichen

const Mark={crack:0,wave:1,seal:2,burn:3,alert:4,vortex:5} as const
function marks(scene:T.Scene,capacity=14,grid=12) {
  const side=grid+1,count=capacity*side*side,g=new T.BufferGeometry()
  const buffer=(size:number)=>new T.BufferAttribute(new Float32Array(count*size),size).setUsage(T.DynamicDrawUsage)
  const position=buffer(3),place=buffer(4),paint=buffer(4),normal=buffer(3),extent=buffer(1)
  for(let i=0;i<count;i++) {normal.setY(i,1);place.setXYZW(i,0,0,-99,.01)}
  g.setAttribute('position',position).setAttribute('aPlace',place).setAttribute('aPaint',paint).setAttribute('normal',normal).setAttribute('aExtent',extent)
  const index:number[]=[]
  for(let c=0;c<capacity;c++) for(let j=0;j<grid;j++) for(let i=0;i<grid;i++) {
    const a=c*side*side+j*side+i
    index.push(a,a+side,a+1,a+1,a+side,a+side+1)
  }
  g.setIndex(index)
  const a=attribute<'vec4'>('aPlace','vec4'),b=attribute<'vec4'>('aPaint','vec4')
  const q=a.xy,r=q.length(),age=clock.sub(a.z),k=age.div(a.w).saturate(),alive=step(age,a.w).mul(step(0,age))
  const kind=b.w.floor(),seed=b.w.fract().mul(9.7),is=(n:number)=>step(kind.sub(n).abs(),.5)
  const metres=attribute<'float'>('aExtent','float').max(.1),fine=metres.div(3.2).max(1)
  const phi=q.y.atan(q.x),rough=sample(q.mul(fine).mul(.19).add(seed)).g,grain=sample(q.mul(.07).add(seed.mul(1.3))).r
  // Risse: gezackte Strahlen und ein feines Netz dazwischen.
  const jag=sample(q.mul(.47).add(seed)).r.sub(.5).mul(.62).add(sample(q.mul(.11).add(seed)).r.sub(.5).mul(1.5))
  const bent=phi.add(jag).add(seed),away=sin(bent.mul(3.5)).abs().mul(r).div(3.5),narrow=r.oneMinus().max(0).mul(.03).add(.002).div(fine)
  const ray=smoothstep(narrow,narrow.mul(.35),away).mul(smoothstep(1,.6,r.add(grain.sub(.5).mul(.9))))
  const web=smoothstep(.66,.82,rough).mul(smoothstep(.75,.15,r)).mul(fine.mul(.4).add(.6).oneMinus().add(1).clamp(.45,1))
  const crack=ray.add(web).saturate().mul(smoothstep(0,.12,k.mul(a.w).sub(r.mul(.09)))).mul(is(Mark.crack))
  const heat=smoothstep(1.1,0,age)
  // Welle: außen eine scharfe Kante, innen Windstreifen. Die Breiten sind Meter und wachsen nicht mit dem Radius.
  const inside=k.oneMinus().pow(3).oneMinus().mul(.97).sub(r).mul(metres)
  const gust=sample(q.div(r.max(.01)).mul(.43).add(seed).add(r.mul(.03))).r
  const rim=smoothstep(-.05,.02,inside).mul(smoothstep(.16,.04,inside))
  const tail=smoothstep(-.02,.06,inside).mul(smoothstep(k.mul(.9).add(.7),0,inside)).mul(smoothstep(.42,.66,gust)).mul(.75)
  const wave=rim.add(tail).mul(k.oneMinus().mul(1.4).min(1)).mul(is(Mark.wave))
  const petal=cos(phi.mul(5).add(age.mul(1.4))).abs().mul(.23).add(.62)
  const lines=smoothstep(.035,0,r.sub(petal).abs()).add(smoothstep(.02,0,r.sub(.93).abs())).add(smoothstep(.02,0,r.sub(.34).abs()))
    .add(smoothstep(.02,0,r.sub(.86).abs()).mul(step(.2,sin(phi.mul(24).sub(age.mul(2))))))
  const seal=lines.saturate().add(smoothstep(1,.2,r).mul(.13)).mul(smoothstep(0,.16,k)).mul(smoothstep(1,.6,k)).mul(is(Mark.seal))
  const flame=sample(q.mul(.16).sub(vec2(0,clock.mul(.11))).add(seed)).r
  const burn=smoothstep(1,.35,r.add(flame.sub(.5).mul(.9))).mul(smoothstep(.36,.66,flame.add(k.oneMinus().mul(.22)))).mul(k.oneMinus().mul(1.5).min(1)).mul(is(Mark.burn))
  const alert=smoothstep(.05,0,r.sub(.94).abs()).add(step(r,k).mul(.28)).mul(smoothstep(1,.92,r)).mul(is(Mark.alert))
  const arms5=sin(phi.mul(3).add(r.mul(9)).add(age.mul(6))).mul(.5).add(.5)
  const vortex=smoothstep(1,.5,r).mul(smoothstep(0,.25,r)).mul(arms5.mul(.75).add(grain.mul(.5))).mul(smoothstep(0,.2,k)).mul(smoothstep(1,.55,k)).mul(.75).mul(is(Mark.vortex))
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4})
  const bright=wave.add(seal).add(burn).add(alert).add(vortex)
  m.colorNode=blend(b.rgb.mul(blend(float(1.65),float(1.15),is(Mark.crack))),vec3(.055,.04,.045),is(Mark.crack).mul(heat.mul(1.15).oneMinus().saturate()))
    .add(b.rgb.mul(heat).mul(crack).mul(.75)).add(vec3(1,.9,.7).mul(wave.add(seal).mul(.35)))
  m.opacityNode=bright.add(crack.mul(smoothstep(1,.65,k)).mul(.95)).saturate().mul(alive)
  const mesh=new T.Mesh(g,m)
  mesh.frustumCulled=false
  mesh.renderOrder=1
  scene.add(mesh)
  let next=0
  /** `level` ist die Höhe einer Plattform, sonst liegt das Zeichen auf dem Gelände. */
  function add(kind:number,x:number,z:number,radius:number,life:number,color:T.Color,level?:number) {
    const seed=rnd(.05,.95)
    for(let j=0;j<side;j++) for(let i=0;i<side;i++) {
      const u=i/grid*2-1,v=j/grid*2-1,k=next*side*side+j*side+i,px=x+u*radius,pz=z+v*radius
      position.setXYZ(k,px,(level??floor(px,pz))+.06,pz)
      place.setXYZW(k,u,v,clock.value,life)
      extent.setX(k,radius)
      paint.setXYZW(k,color.r,color.g,color.b,kind+seed)
    }
    next=(next+1)%capacity
    for(const item of [position,place,paint,extent]) item.needsUpdate=true
  }
  return {add}
}

// ---------------------------------------------------------------------- Schadenszahlen

function digits(scene:T.Scene,capacity=72) {
  const sheet=document.createElement('canvas')
  sheet.width=640;sheet.height=96
  const ctx=sheet.getContext('2d')!
  ctx.font='900 78px "Arial Black",system-ui,sans-serif'
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.lineJoin='round';ctx.lineWidth=15
  for(let i=0;i<10;i++) {
    ctx.strokeStyle='#000';ctx.strokeText(String(i),i*64+32,51,52)
    ctx.fillStyle='#f00';ctx.fillText(String(i),i*64+32,51,52)
  }
  const map=new T.CanvasTexture(sheet)
  const quad=new T.InstancedBufferGeometry()
  quad.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3))
  quad.setAttribute('normal',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1],3))
  quad.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
  quad.setIndex([0,1,2,0,2,3])
  quad.instanceCount=capacity
  const store=(name:string)=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
    quad.setAttribute(name,a)
    return a
  }
  const spot=store('aSpot'),glyph=store('aGlyph'),tint=store('aTint')
  for(let i=0;i<capacity;i++) spot.setW(i,-99)
  const s=attribute<'vec4'>('aSpot','vec4'),d=attribute<'vec4'>('aGlyph','vec4'),c=attribute<'vec4'>('aTint','vec4')
  const age=clock.sub(s.w),k=age.div(.85).saturate(),alive=step(age,.85).mul(step(0,age))
  const right=cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz,top=cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz
  const far=cameraPosition.sub(s.xyz).length().mul(.095).clamp(.2,2.4)
  const pop=smoothstep(0,.1,k).mul(smoothstep(.1,.28,k).mul(-.45).add(1.45)).mul(d.z).mul(far).mul(alive)
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide})
  m.positionNode=s.xyz.add(top.mul(k.oneMinus().pow(2).oneMinus().mul(.95).mul(far))).add(right.mul(d.w.mul(k).mul(far)))
    .add(right.mul(positionGeometry.x.add(d.y)).mul(pop).mul(.66)).add(top.mul(positionGeometry.y).mul(pop))
  const ink=texture(map,vec2(uv().x.add(d.x).div(10),uv().y))
  m.colorNode=blend(vec3(.05,.02,.05),c.rgb.mul(1.5),ink.r)
  m.opacityNode=ink.a.mul(smoothstep(1,.62,k))
  const mesh=new T.Mesh(quad,m)
  mesh.frustumCulled=false
  mesh.renderOrder=9
  scene.add(mesh)
  let next=0,lane=0,last=-9
  const spotAt=new T.Vector3(0,-999,0)
  return (value:number,x:number,y:number,z:number,size:number,color:T.Color)=>{
    const text=String(Math.round(value)),sway=rnd(-.5,.5)
    // Was fast gleichzeitig am selben Fleck steht, stapelt sich nach oben.
    lane=clock.value-last<.3 && Math.hypot(x-spotAt.x,z-spotAt.z)<2.4?(lane+1)%5:0
    last=clock.value
    spotAt.set(x,y,z)
    x+=rnd(-.2,.2);y+=.15+lane*.42
    for(let i=0;i<text.length;i++) {
      spot.setXYZW(next,x,y,z,clock.value)
      glyph.setXYZW(next,Number(text[i]),i-(text.length-1)/2,size,sway)
      tint.setXYZW(next,color.r,color.g,color.b,1)
      next=(next+1)%capacity
    }
    for(const a of [spot,glyph,tint]) a.needsUpdate=true
  }
}

// ---------------------------------------------------------------------- Nachbilder

function ghosts(scene:T.Scene,nami:T.Object3D,capacity=4) {
  const pool:{root:T.Group,copy:T.Object3D,strength:{value:number},tint:{value:T.Vector3},age:number,life:number}[]=[]
  function make() {
    const strength=uniform(0),tint=uniform(new T.Vector3())
    const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false})
    const band=sin(positionView.y.mul(34).add(clock.mul(9))).mul(.18).add(.82)
    m.colorNode=tint.mul(1.5)
    // Dicht vor der Kamera verschwindet es, sonst verdeckt ein zurückgelassenes Bild den Kampf.
    m.opacityNode=strength.mul(band).mul(smoothstep(2,4.4,positionView.z.negate()))
    const copy=copyRig(nami),root=new T.Group()
    copy.traverse(o=>{if(o instanceof T.Mesh || o instanceof T.InstancedMesh) {o.material=m;o.castShadow=o.receiveShadow=false}})
    // Waffen und Ketten bleiben im Nachbild weg; ihre Formen hängen von der laufenden Geste ab.
    const extra:T.Object3D[]=[]
    copy.traverse(o=>{if(o instanceof T.Mesh && o.geometry.getAttribute('aTrait')) extra.push(o)})
    for(const o of extra) o.removeFromParent()
    root.add(copy)
    root.matrixAutoUpdate=false
    root.visible=false
    root.renderOrder=2
    scene.add(root)
    return {root,copy,strength,tint,age:0,life:0}
  }
  const named=new Map<string,T.Object3D>()
  nami.traverse(o=>{if(o.name) named.set(o.name,o)})
  function leave(color:T.Color,life:number) {
    let ghost=pool.find(g=>!g.root.visible)
    if(!ghost && pool.length<capacity) pool.push(ghost=make())
    if(!ghost) return
    ghost.root.matrix.copy(nami.parent!.matrixWorld)
    ghost.root.matrixWorldNeedsUpdate=true
    ghost.copy.traverse(o=>{
      const from=named.get(o.name)
      if(from) {o.position.copy(from.position);o.quaternion.copy(from.quaternion);o.scale.copy(from.scale)}
    })
    ghost.tint.value.set(color.r,color.g,color.b)
    ghost.age=0;ghost.life=life
    ghost.root.visible=true
  }
  function update(dt:number) {
    for(const g of pool) {
      if(!g.root.visible) continue
      g.age+=dt
      g.strength.value=.34*(1-smooth(g.age/g.life,0,1))
      g.root.visible=g.age<g.life
    }
  }
  return {leave,update}
}

// ---------------------------------------------------------------------- An Nami: Klingen, Rolle, Ruf, Flug

export function windTrails(scene:T.Scene,battle:Combat,save:Save,rig:T.Object3D,muzzle:T.Object3D,
  limbs:{s:number,sleeve:T.Object3D,wing:T.Object3D}[]) {
  const {state,foe}=battle
  const {pen,stroke,spark,flush,sparks,ribbons}=brushes(scene,360,120)
  const slashes=cuts(scene)
  const nami=rig.getObjectByName('Nami'),shades=nami?ghosts(scene,nami):null
  const origin=new T.Vector3(),end=new T.Vector3(),axis=new T.Vector3()
  const trodden=new T.Vector3()
  let serial=0,before=0,trailWait=0
  function local(x:number,y:number,z:number) {pen.set(x,y,z).applyMatrix4(rig.matrixWorld)}

  battle.watch(flash=>{
    if(flash.kind==='swing' && flash.strike) {
      serial++
      const st=flash.strike,hot=state.finisher || st===arms[save.weapon].charged,wide=hot?1.25:1
      if(st.motion==='shot') return
      if(st.motion==='thrust' || st.motion==='punch') {
        // Ein Fauststoß blitzt nur kurz auf, sonst steht sein Strahl noch beim nächsten Schlag.
        const life=hot?.3:st.motion==='punch' || tip(st)==='back'?.15:.22
        slashes.start(st,save.weapon,serial,{lance:0,hot,wide,life})
        slashes.start(st,save.weapon,serial,{lance:1,hot,wide,life})
        return
      }
      slashes.start(st,save.weapon,serial,{hot,wide})
      // Zwei Klingen und Schlussangriffe schneiden gegenläufig ein zweites Mal.
      if(save.weapon===3 || (hot && st.form!=='ring')) slashes.start(st,save.weapon,serial,{flip:-1,wide:wide*.8})
    }
    if(flash.kind==='dodge') shades?.leave(state.boost>0?gold:azure,.34)
    if(flash.kind==='perfect') shades?.leave(battle.knows(skill.afterimage)?white:azure,.62)
    if(flash.kind==='step') shades?.leave(flash.id===skill.lance?jade:violet,.42)
    if(flash.kind==='breath') shades?.leave(gold,.8)
  })

  function handLight(a:Gesture,t:number) {
    const tone=tones[save.weapon],color=a.finisher?gold:tone.light
    const power=a.strike?a.wind+a.echo:0
    for(const {s,sleeve} of limbs) {
      if(!a.both && s!==a.hand && save.weapon!==3) continue
      sleeve.localToWorld(pen.set(0,-.53,0))
      spark(.01,.2*power,0,.09*power,save.weapon===3 && s<0 && !a.finisher?azure:color)
    }
    // Vor dem Treffer und beim Aufladen strömt Wind zur Waffe.
    const pull=a.heavy?Math.max(a.wind,a.load):a.load
    if(pull>.02) {
      const n=Math.round(14+16*a.load)
      for(let i=0;i<n;i++) {
        const b=i*2.4+t*(5+6*a.load),u=(i*.618+t*(1.5+1.5*a.load))%1,r=(1-u)*(1.2+.7*a.load)+.42
        local(r*sn(b),.14+u*1.9,r*cs(b))
        spark(.03*sn(b),.2,.03*cs(b),.052*pull*sn(PI*u),i%3?color:pearl)
      }
      if(a.load>.15) for(let i=0;i<3;i++) for(let j=0;j<=16;j++) {
        const u=j/16,b=i*tau/3+t*7-u*2.6,r=mix(1.5,.4,u)*(1.1-.2*a.load)
        local(r*cs(b),.1+1.9*u*u,r*sn(b))
        stroke(j,.05*a.load*sn(PI*u),a.load>.98?tone.core:tone.light,.8*a.load)
      }
    }
  }

  function shieldWall(a:Gesture,t:number) {
    const tone=tones[save.weapon],k=a.parry
    for(let i=0;i<4;i++) for(let j=0;j<=18;j++) {
      const u=j/18*2-1,h=1.1+(i-1.5)*.34+.03*sn(t*9+i),b=u*(1.05-.12*Math.abs(i-1.5))
      local(1.02*sn(b),h+.1*cs(b*2),-1.02*cs(b))
      stroke(j,(.035+.05*Math.abs(sn(t*5+i*1.7+u*3)))*k*(1-u*u),i%2?tone.light:pearl,.78*k)
    }
  }

  function dragon(a:Gesture,t:number) {
    muzzle.localToWorld(origin.set(0,-.05,-.08))
    const k=state.progress,goal=battle.target
    if(goal?.alive && rig.position.distanceTo(foe)<=20) {
      // Der Strahl durchschlägt alles auf seiner Bahn und endet nicht am ersten Ziel.
      end.copy(foe)
      end.y+=goal.height*.5
      axis.subVectors(end,origin)
      end.addScaledVector(axis.normalize(),Math.max(0,19-origin.distanceTo(end)))
    } else end.set(0,1.6,-19).applyMatrix4(rig.matrixWorld)
    axis.subVectors(end,origin).setY(0).normalize().cross(T.Object3D.DEFAULT_UP)
    for(let j=0;j<20;j++) {
      const b=j*2.4+t*9,r=(.5+.22*cs(j))*a.call
      pen.copy(origin).addScaledVector(axis,r*cs(b));pen.y+=r*sn(b)
      spark(.041,.16,.021,.07*a.call,j%3?jade:gold)
    }
    const head=smooth(k,a.contact-.09,a.contact),tail=smooth(k,.62,.9)
    if(head===tail) return
    for(let i=-2;i<=2;i++) for(let j=0;j<=30;j++) {
      const u=j/30,v=mix(tail,head,u),b=t*15-v*13+i*1.26,f=sn(u*PI),r=i?(.2+.42*f)*a.call:0
      pen.lerpVectors(origin,end,v).addScaledVector(axis,r*cs(b))
      pen.y+=r*sn(b)
      stroke(j,(i?.07:.3)*(.44+.56*f)*a.call,i?i%2?azure:jade:pearl,a.call)
      if(i && j%6===0) spark(.06,.24*f,.06,.08*f*a.call,j%4?gold:jade)
    }
  }

  function lance(t:number) {
    const k=state.progress,u=smooth(k,.2,.36)*(1-smooth(k,.8,1))
    if(u<=0) return
    for(let i=0;i<5;i++) for(let j=0;j<=26;j++) {
      const v=j/26,b=i*tau/5+v*5-t*22,r=(.08+1.15*(1-v)**1.4)*u
      local(r*cs(b),1.05+r*sn(b)*.9,1.6-4.4*v)
      stroke(j,.16*sn(PI*Math.min(1,v+.06))*u,i%2?jade:i?azure:pearl,.95*u)
    }
    local(0,1.05,-2.95)
    spark(.01,.6*u,0,.3*u,pearl)
  }

  function around(t:number) {
    // Laufende Verstärkungen: Blüten, Zeitfaden, Herz, Konter.
    if(state.petals>0) {
      const f=Math.min(1,state.petals*1.5)
      for(let i=0;i<34;i++) {
        const b=i*2.4+t*(3.4+.06*i),r=1.2+4.2*((i*.618)%1),h=.5+1.5*Math.abs(sn(i*1.3+t*2))
        local(r*cs(b),h,r*sn(b))
        spark(-.2*sn(b)*f,.07*sn(t*8+i),.2*cs(b)*f,.085*f,i%4?petalPink:pearl)
      }
      for(let i=0;i<3;i++) for(let j=0;j<=20;j++) {
        const u=j/20,b=i*tau/3+t*5-u*1.7
        local((2.4+i*1.2)*cs(b),.7+.3*i,(2.4+i*1.2)*sn(b))
        stroke(j,.14*sn(PI*u)*f,i%2?pearl:petalPink,.8*u*f)
      }
    }
    if(state.thread>0) for(let i=0;i<3;i++) for(let j=0;j<=34;j++) {
      const u=j/34,b=u*tau*.82+clock.value*(i%2?-2:2.6),r=1.1+.5*i
      local(r*cs(b),1.1+.16*i+.12*sn(u*18+i),r*sn(b))
      stroke(j,.026+.02*sn(u*40)**2,i===1?pearl:gold,sn(PI*u)*Math.min(1,state.thread*2))
    }
    if(state.heart>0) {
      const f=Math.min(1,state.heart)
      for(const s of [-1,1]) for(let i=0;i<3;i++) for(let j=0;j<=18;j++) {
        const u=j/18,flap=sn(t*5-u*2.4)*.35
        local(s*(.2+u*(2.1-.42*i)),1.45+u*(1.1-.75*i)+flap*u,.35+.8*u*u+.16*i)
        stroke(j,(.2-.03*i)*sn(PI*Math.min(1,u+.05))*f,i===1?pearl:i?jade:gold,.86*f)
      }
    }
    if(state.riposte>0 || state.boost>0) for(let i=0;i<10;i++) {
      const b=i*tau/10+t*6
      local(.62*cs(b),.5+1.1*((i*.618+t*.9)%1),.62*sn(b))
      spark(0,.13,0,.034,state.riposte>0?pearl:gold)
    }
  }

  return (a:Gesture,t:number,flight:number,climb:number,beat:number)=>{
    battle.frame(-rig.rotation.y)
    const dt=clamp(t-before,0,.1)
    before=t
    rig.updateWorldMatrix(true,false)
    slashes.update(dt,a.strike?serial:-1,a.sweep,rig)
    shades?.update(dt)
    if((state.skill===skill.stormstep || state.heart>0 && state.move==='roll' || a.execution) && state.move) {
      trailWait-=dt
      // Nur in Bewegung, sonst läge das Nachbild auf Nami selbst.
      if(trailWait<=0 && trodden.distanceTo(rig.position)>.7) {trodden.copy(rig.position);trailWait=.07;shades?.leave(a.execution?gold:state.heart>0?gold:violet,.3)}
    }
    const busy=state.petals>0 || state.thread>0 || state.heart>0 || state.riposte>0 || state.boost>0
    if(!(a.arc || a.echo || a.call || a.tuck || a.parry || a.load || flight || busy || state.skill===skill.lance)) {
      ribbons.visible=sparks.visible=false
      return
    }
    sparks.count=0
    if(a.strike) handLight(a,t)
    if(a.summon) dragon(a,t)
    if(a.parry>0) shieldWall(a,t)
    if(state.skill===skill.lance) lance(t)
    around(t)
    if(flight || a.tuck) for(const {s,wing} of limbs) {
      if(flight) {
        wing.localToWorld(origin.set(0,0,0))
        rig.worldToLocal(origin)
      }
      for(let j=0;j<=22;j++) {
        const u=j/22,w=sn(u*PI)
        if(flight) {
          const r=u*(1.6+6.4*flight)
          local(origin.x+s*u*.18,origin.y-climb*r+.16*u*sn(beat-u*4),origin.z+r)
          stroke(j,.075*flight*(1-u)*(1-u*.4),s<0?jade:pearl,.26*flight*(1-u)**1.6)
        } else {
          const b=tau*(a.roll-.51*u)+.24*s
          local(s*(.36+.12*sn(b)),.88-.71*cs(b),.72*sn(b)+u*1.94)
          stroke(j,.123*w*a.tuck,state.boost?gold:s<0?jade:azure,.91*a.tuck)
          if(j%4===1) spark(s*.12,.13,.02,.065*w*a.tuck,pearl)
        }
      }
    }
    flush()
  }
}

// ---------------------------------------------------------------------- In der Welt: Einschläge, Geschosse, Fähigkeiten

type Pillar={on:boolean,kind:FieldKind|'bolt',x:number,y:number,z:number,tx:number,ty:number,tz:number,radius:number,angle:number,age:number,life:number,weapon:number,seed:number}

export function resonance(scene:T.Scene,battle:Combat,save:Save) {
  const {state}=battle
  const {pen,stroke,spark,flush,sparks,ribbons}=brushes(scene,1100,260)
  const {emit,flush:seed}=grains(scene),ground=marks(scene),number=digits(scene)
  let old:ReturnType<typeof duelMagic>|null=null
  const here=new T.Vector3(),v=new T.Vector3(),side=new T.Vector3(),top=new T.Vector3(),from=new T.Vector3()
  const pillars:Pillar[]=Array.from({length:28},()=>({on:false,kind:'fire',x:0,y:0,z:0,tx:0,ty:0,tz:0,radius:1,angle:0,age:0,life:1,weapon:0,seed:0}))

  /** Höhe einer Plattform unter Nami, sonst undefined: Zeichen liegen dann auf dem Gelände. */
  const level=(y:number,x:number,z:number)=>y-floor(x,z)>.35 && battle.intent.grounded?y:undefined
  function pillar(kind:Pillar['kind'],x:number,y:number,z:number,radius:number,life:number,angle=0,weapon=save.weapon) {
    const item=pillars.find(q=>!q.on)??pillars[0]
    Object.assign(item,{on:true,kind,x,y,z,tx:x,ty:y,tz:z,radius,angle,age:0,life,weapon,seed:rnd(9)})
    return item
  }
  function spray(n:number,x:number,y:number,z:number,angle:number,spread:number,speed:number,kind:number,o:Grain & {colors?:T.Color[],up?:number}={}) {
    const {colors,up=2}=o
    for(let i=0;i<n;i++) {
      const a=angle+rnd(-spread,spread),f=speed*rnd(.35,1.15)
      emit(kind,x,y,z,sn(a)*f,up*rnd(-.5,1.4),-cs(a)*f,{...o,color:colors?colors[i%colors.length]:o.color,life:(o.life??.5)*rnd(.65,1.2),size:(o.size??.12)*rnd(.6,1.3)})
    }
  }
  function puff(n:number,x:number,y:number,z:number,radius:number,color=dust,size=.7) {
    for(let i=0;i<n;i++) {
      const a=i*tau/n+rnd(.4),f=radius*rnd(1.6,2.8)
      emit(Kind.dust,x+sn(a)*radius*.4,y+.15,z-cs(a)*radius*.4,sn(a)*f,rnd(.3,1.2),-cs(a)*f,{color,size:size*rnd(.7,1.3),life:rnd(.5,.95),drag:3.4,spin:rnd(-1,1)})
    }
  }
  function leaves(n:number,x:number,y:number,z:number,radius:number,colors:T.Color[],inward=1) {
    for(let i=0;i<n;i++) {
      const a=i*2.4,f=radius*rnd(1,2.6)*inward
      emit(Kind.petal,x+sn(a)*radius*(inward<0?1:.3),y+rnd(.2,1.4),z-cs(a)*radius*(inward<0?1:.3),sn(a)*f+cs(a)*2,rnd(.8,3.4),-cs(a)*f+sn(a)*2,
        {color:colors[i%colors.length],size:rnd(.06,.13),life:rnd(.7,1.4),drag:2,fall:2.4,spin:rnd(-7,7)})
    }
  }
  function rocks(n:number,x:number,y:number,z:number,radius:number,color=rock) {
    for(let i=0;i<n;i++) {
      const a=rnd(tau),r=radius*Math.sqrt(rnd(.1,1)),f=rnd(.6,2.4)
      emit(Kind.petal,x+sn(a)*r,y+.1,z-cs(a)*r,sn(a)*f,rnd(4,8.5),-cs(a)*f,{color,size:rnd(.07,.2),life:rnd(.6,1),drag:.4,fall:19,spin:rnd(-9,9)})
    }
  }

  function impact(st:Strike,f:Flash) {
    const tone=tones[f.weapon],slam=st.form==='burst' || (st.motion==='slam' && st.form!=='none')
    const reach=st.form==='burst'?st.reach:Math.min(st.reach*.72,3.4)
    const x=f.x+sn(f.angle)*reach,z=f.z-cs(f.angle)*reach,flat=level(f.y,f.x,f.z),y=flat??floor(x,z)
    if(slam && battle.intent.grounded) {
      const r=st.form==='burst'?st.spread:1.5
      ground.add(Mark.crack,x,z,r*1.25*Math.min(1.5,f.power),2.6,tone.light,flat)
      ground.add(Mark.wave,x,z,r*1.5,.55,tone.light,flat)
      puff(Math.round(6+r*2),x,y,z,r*.7)
      rocks(Math.round(4+r*2.4),x,y,z,r*.6)
      spray(Math.round(8+r*3),x,y+.2,z,0,PI,r*2.4,Kind.spark,{colors:[tone.light,tone.core],up:5,fall:9,size:.16,life:.55})
    } else if(st.form==='ring') {
      ground.add(Mark.wave,f.x,f.z,st.reach*1.12,.42,tone.light,flat)
      leaves(6,f.x,f.y,f.z,st.reach*.6,[tone.light,pearl])
      puff(5,f.x,f.y,f.z,st.reach*.45,dust,.5)
    } else if(st.power>=1.8) {
      spray(7,x,f.y+1.1,z,f.angle,.5,9,Kind.spark,{colors:[tone.light,tone.core],up:1.4,size:.14,life:.4})
      puff(3,f.x,f.y,f.z,.8,dust,.5)
    }
    if(f.weapon===2) for(let i=0;i<2;i++) arc(x,y+.2,z,x+rnd(-2.4,2.4),y+rnd(.6,2.6),z+rnd(-2.4,2.4),.2)
    if(f.weapon===5 && st.form!=='none') spray(8,x,f.y+1,z,f.angle,.8,6,Kind.ember,{colors:[tone.light,gold,coral],up:2,size:.12,life:.6,fall:-2})
    if(f.weapon===6) spray(7,x,f.y+1.1,z,f.angle,.35,8,Kind.ember,{colors:[azure,jade,pearl],up:2.4,size:.08,life:.6,fall:11})
  }
  /** Gezackter Blitz zwischen zwei Punkten. */
  function arc(x:number,y:number,z:number,tx:number,ty:number,tz:number,life=.22) {
    const item=pillar('bolt',x,y,z,.5,life)
    item.tx=tx;item.ty=ty;item.tz=tz
  }

  function burst(f:Flash) {
    const {x,y,z,power:r}=f,tone=tones[f.weapon],flat=level(y,x,z)
    switch(f.field) {
      case 'geyser':
        pillar('geyser',x,y,z,r,.75)
        ground.add(Mark.wave,x,z,r*1.4,.6,azure,flat)
        spray(14,x,y+.3,z,0,PI,r*1.3,Kind.ember,{colors:[azure,jade,pearl],up:9,fall:14,size:.12,life:.8,drag:.7})
        puff(4,x,y+.5,z,r*.6,pearl,.8)
        break
      case 'fire':
        pillar('fire',x,y,z,r,.6)
        ground.add(Mark.burn,x,z,r*1.15,1.1,tone.light,flat)
        spray(12,x,y+.3,z,0,PI,r*1.2,Kind.ember,{colors:[coral,gold,tone.light],up:5,fall:-3,size:.15,life:.75})
        break
      case 'star':
        if(f.id===skill.heart) {heart(f);break}
        pillar('star',x,y,z,r,.3)
        ground.add(Mark.wave,x,z,r*1.3,.4,tone.light,flat)
        emit(Kind.star,x,y+.6,z,0,0,0,{color:tone.core,size:1.4,life:.28})
        spray(8,x,y+.3,z,0,PI,r*2.5,Kind.spark,{colors:[gold,pearl,violet],up:5,fall:10,size:.14,life:.45})
        break
      case 'shadow':
        pillar('shadow',x,y,z,r,.42,f.angle,9)
        leaves(7,x,y,z,r*.5,[tones[9].light,tones[9].ink])
        break
      case 'thunder':
        pillar('thunder',x,y,z,r,.32)
        ground.add(Mark.crack,x,z,r*.9,1.8,violet,flat)
        emit(Kind.star,x,y+.7,z,0,0,0,{color:pearl,size:1.15,life:.16})
        spray(10,x,y+.3,z,0,PI,r*3,Kind.spark,{colors:[gold,violet,pearl],up:5,fall:9,size:.15,life:.4})
        break
      case 'mist':
        if(f.id===skill.thread) {ground.add(Mark.wave,x,z,13,1.1,gold,flat);ground.add(Mark.seal,x,z,4.4,4.2,gold,flat)}
        else ground.add(Mark.vortex,x,z,r,.6,tone.light,flat)
        leaves(f.id===skill.thread?10:6,x,y,z,r,[f.id===skill.thread?gold:tone.light,pearl],-1)
        break
      case 'petal':leaves(9,x,y,z,r*.75,[petalPink,pearl,coral]);break
      case 'quake':
        pillar('quake',x,y,z,r,.8)
        ground.add(Mark.crack,x,z,r*1.15,3.4,glow[skill.quake],flat)
        ground.add(Mark.wave,x,z,r*1.3,.6,glow[skill.quake],flat)
        puff(Math.round(8+r),x,y,z,r*.8,dust,1.1)
        rocks(Math.round(10+r*1.5),x,y,z,r*.9)
        break
      case 'ghost':
        emit(Kind.ring,x,y+1,z,0,0,0,{color:azure,size:r*.8,life:.4})
        ground.add(Mark.wave,x,z,r*1.2,.5,azure,flat)
        spray(20,x,y+1,z,0,PI,r*2.2,Kind.spark,{colors:[azure,pearl],up:4,size:.18,life:.45})
        break
    }
  }
  function heart(f:Flash) {
    const {x,y,z}=f,flat=level(y,x,z)
    ground.add(Mark.seal,x,z,6,2.4,gold,flat)
    ground.add(Mark.wave,x,z,14,1,pearl,flat)
    ground.add(Mark.wave,x,z,9,.7,jade,flat)
    pillar('petal',x,y,z,4,1.2)
    emit(Kind.ring,x,y+1.2,z,0,0,0,{color:jade,size:7,life:.6})
    emit(Kind.star,x,y+1.2,z,0,0,0,{color:gold,size:3,life:.4})
    spray(70,x,y+1,z,0,PI,17,Kind.spark,{colors:[gold,pearl,jade,petalPink],up:8,fall:5,size:.22,life:.95})
    leaves(34,x,y,z,5,[gold,pearl,jade,petalPink])
  }

  battle.watch(f=>{
    const tone=tones[f.weapon]??tones[0],{x,y,z}=f
    switch(f.kind) {
      case 'swing':
        if(f.strike && (f.power>=1.8 || f.strike.lunge>2)) puff(4,x,y,z,.6,dust,.45)
        break
      case 'contact':if(f.strike) impact(f.strike,f);break
      case 'hit': {
        const big=f.id===1,n=Math.round(6+6*f.power)
        emit(Kind.star,x,y,z,0,0,0,{color:big?gold:tone.light,size:Math.min(1.25,.4+.26*f.power),life:big?.26:.14,spin:2})
        emit(Kind.ring,x,y,z,0,0,0,{color:tone.light,size:Math.min(1.2,.42+.28*f.power),life:.2})
        spray(Math.min(22,n),x,y,z,f.angle,.85,7+2.4*f.power,Kind.spark,{colors:[tone.light,tone.core,big?gold:tone.light],up:3.4,fall:7,size:.14+.03*f.power,life:.42})
        if(f.power>1) spray(5,x,y,z,f.angle,1.3,3.5,Kind.petal,{colors:[tone.light,pearl],up:3,fall:6,size:.09,life:.8,spin:6})
        number(f.damage,x,y+.4,z,big?1.5:clamp(.62+.02*f.damage,.7,1.2),big?gold:f.damage>=40?tone.light:white)
        break
      }
      case 'kill':
        leaves(16,x,y-.4,z,1.4,[tone.light,pearl,petalPink])
        emit(Kind.ring,x,y,z,0,0,0,{color:pearl,size:2.2,life:.36})
        spray(16,x,y,z,0,PI,9,Kind.spark,{colors:[pearl,tone.light],up:6,fall:8,size:.18,life:.6})
        break
      case 'break':
        emit(Kind.ring,x,y,z,0,0,0,{color:gold,size:1.9,life:.4})
        emit(Kind.star,x,y,z,0,0,0,{color:gold,size:1.6,life:.32,spin:1.5})
        spray(26,x,y,z,0,PI,8,Kind.petal,{colors:[gold,pearl,tone.light],up:6,fall:12,size:.12,life:.9,spin:11})
        break
      case 'parry': {
        const px=x+sn(f.angle)*.85,pz=z-cs(f.angle)*.85
        emit(Kind.star,px,y+1.2,pz,0,0,0,{color:pearl,size:1.7,life:.26,spin:1})
        emit(Kind.ring,px,y+1.2,pz,0,0,0,{color:glow[skill.parry],size:2,life:.36})
        spray(22,px,y+1.2,pz,f.angle,1.4,11,Kind.spark,{colors:[pearl,gold,jade],up:4,fall:8,size:.17,life:.45})
        ground.add(Mark.wave,x,z,3,.4,glow[skill.parry],level(y,x,z))
        break
      }
      case 'block':spray(9,x+sn(f.angle)*.8,y+1.1,z-cs(f.angle)*.8,f.angle,1.1,6,Kind.spark,{colors:[gold,tone.light],up:2,fall:9,size:.11,life:.35});break
      case 'perfect':
        ground.add(Mark.wave,x,z,5.4,.6,azure,level(y,x,z))
        emit(Kind.ring,x,y+1,z,0,0,0,{color:azure,size:2.4,life:.4})
        leaves(10,x,y,z,1.4,[azure,pearl])
        break
      case 'dodge':puff(4,x,y,z,.7,dust,.5);break
      case 'hurt':
        spray(Math.round(8+6*f.power),x,y+1.1,z,f.angle+PI,.9,6,Kind.spark,{colors:[coral,alarm,pearl],up:3,fall:8,size:.15,life:.45})
        emit(Kind.ring,x,y+1.1,z,0,0,0,{color:coral,size:1.3,life:.28})
        break
      case 'burst':burst(f);break
      case 'shot':
        // Bei ganzen Salven bleibt jeder Blitz klein, sonst verschwindet Nami dahinter.
        emit(Kind.star,x+sn(f.angle)*.3,y,z-cs(f.angle)*.3,0,0,0,{color:tone.light,size:(.26+.14*f.power)*(f.id>2?.6:1),life:.11})
        break
      case 'fizzle':puff(3,x,y,z,.5,dust,.4);spray(5,x,y+.1,z,0,PI,3,Kind.spark,{color:tone.light,up:3,fall:9,size:.09,life:.3});break
      case 'warn': {
        const c=f.id?alarm:pearl
        emit(Kind.star,x,y,z,0,0,0,{color:c,size:1.7,life:Math.min(.5,f.power),spin:3})
        emit(Kind.ring,x,y,z,0,0,0,{color:c,size:1.2,life:.3})
        break
      }
      case 'charged':
        emit(Kind.ring,x,y+1.2,z,0,0,0,{color:tone.light,size:2.1,life:.35})
        emit(Kind.star,x,y+2.05,z,0,0,0,{color:tone.core,size:.85,life:.26})
        ground.add(Mark.wave,x,z,2.6,.4,tone.light,level(y,x,z))
        break
      case 'skill':
        ground.add(Mark.seal,x,z,f.id===skill.heart?5:2.5,f.id===skill.heart?1.6:.95,glow[f.id]??jade,level(y,x,z))
        if(f.id===skill.airCombo) {pillar('mist',x,y,z,3.4,1.15);puff(10,x,y,z,2)}
        break
      case 'step': {
        const c=f.id===skill.lance?jade:violet
        puff(4,x,y,z,.9,dust,.5)
        spray(12,x,y+1,z,f.angle+PI,.5,8,Kind.spark,{colors:[c,pearl],up:1.5,size:.17,life:.35})
        if(f.id===skill.stormstep) {arc(x,y+1,z,x+sn(f.angle)*7,y+1.1,z-cs(f.angle)*7,.3);ground.add(Mark.crack,x,z,1.4,1.2,violet,level(y,x,z))}
        break
      }
      case 'swap':emit(Kind.star,x,y+1.1,z,0,0,0,{color:tone.core,size:1,life:.25});leaves(5,x,y+.4,z,.7,[tone.light,pearl]);break
      case 'breath':
        pillar('petal',x,y,z,2.4,1.1)
        ground.add(Mark.seal,x,z,3.4,1.4,gold,level(y,x,z))
        leaves(22,x,y,z,2,[gold,pearl,jade])
        break
    }
  })

  // ---------- Geschosse
  function missiles(t:number) {
    for(const shot of battle.shots) {
      if(!shot.on) continue
      const tone=tones[shot.weapon],fade=smooth(shot.life-shot.age,0,.12)
      v.copy(shot.vel).normalize()
      side.crossVectors(v,T.Object3D.DEFAULT_UP).normalize()
      top.crossVectors(side,v)
      const at=(d:number,x:number,y:number)=>pen.copy(shot.pos).addScaledVector(v,d).addScaledVector(side,x).addScaledVector(top,y)
      const r=shot.radius
      if(shot.kind==='arrow' || shot.kind==='star') {
        const big=shot.kind==='star',length=Math.min(big?5:2.6,shot.age*shot.vel.length()+.4)
        for(let j=0;j<=10;j++) {at(-length*(1-j/10),0,0);stroke(j,(big?.2:.055)*j/10,j>7?tone.core:big?violet:tone.light,fade*(j/10))}
        at(.1,0,0)
        spark(v.x*(big?.9:.42),v.y*(big?.9:.42),v.z*(big?.9:.42),big?.3:.085,tone.core)
        if(big) for(let i=0;i<2;i++) for(let j=0;j<=14;j++) {
          const u=j/14,b=i*PI+u*8-t*26
          at(-3.4*u,.7*(.3+u)*cs(b),.7*(.3+u)*sn(b))
          stroke(j,.09*sn(PI*u),i?gold:tone.light,fade*(1-u))
        }
      } else if(shot.kind==='crescent') {
        for(let layer=0;layer<2;layer++) for(let j=0;j<=16;j++) {
          const u=j/16*2-1,b=u*1.45
          at(r*(cs(b)-.7)-layer*.22,r*1.25*sn(b),r*.32*sn(b)*(shot.hits.size%2?-1:1))
          stroke(j,(layer?.2:.1)*r*(1-u*u),layer?tone.light:tone.core,fade*(layer?.62:1))
        }
      } else if(shot.kind==='gale') {
        for(let i=0;i<3;i++) for(let j=0;j<=18;j++) {
          const b=j/18*tau*.86+t*(17-3*i)+i*2,q=r*(.5+.28*i)
          at(-.75*i,q*cs(b),q*sn(b))
          stroke(j,(.16-.03*i)*sn(PI*j/18),i%2?pearl:i?azure:jade,fade)
        }
        at(.5,0,0)
        spark(v.x*.8,v.y*.8,v.z*.8,.22,pearl)
      } else {
        const w=r*(1-.45*shot.age/shot.life)
        for(let j=0;j<=6;j++) {at(-.9*(1-j/6),.06*sn(t*30+j*2),.06*cs(t*26+j));stroke(j,w*.62*(j/6)**.7,j<3?coral:j<5?tone.light:gold,fade*.95)}
        if(Math.random()<.35) emit(Kind.ember,shot.pos.x,shot.pos.y,shot.pos.z,rnd(-1,1),rnd(.3,2),rnd(-1,1),{color:Math.random()<.5?gold:coral,size:.1,life:.5,fall:-1.5})
      }
    }
  }

  // ---------- Säulen, Blitze, Flammen
  function columns(dt:number,t:number) {
    for(const q of pillars) {
      if(!q.on) continue
      q.age+=dt
      const k=q.age/q.life
      if(k>=1) {q.on=false;continue}
      const rise=smooth(k,0,.28),fade=1-smooth(k,.45,1),tone=tones[q.weapon]??tones[0]
      const at=(a:number,r:number,h:number)=>pen.set(q.x+cs(a)*r,q.y+h,q.z+sn(a)*r)
      if(q.kind==='bolt') {
        from.set(q.x,q.y,q.z);v.set(q.tx,q.ty,q.tz)
        for(let i=0;i<2;i++) for(let j=0;j<=10;j++) {
          const u=j/10,w=sn(PI*u)*(.32+.1*i),n=Math.floor(q.age*38)+i*7
          pen.lerpVectors(from,v,u)
          pen.x+=w*sn(j*7.7+n*3.1+q.seed);pen.y+=w*sn(j*5.3+n*2.3);pen.z+=w*cs(j*6.1+n*4.7)
          stroke(j,i?.05:.1,i?violet:pearl,fade)
        }
      } else if(q.kind==='thunder') {
        for(let i=0;i<3;i++) for(let j=0;j<=11;j++) {
          const u=j/11,n=Math.floor(q.age*34),w=(1-u)*1.5+.12
          pen.set(q.x+w*sn(j*8.1+n*2.7+i*2+q.seed),q.y+13*(1-u),q.z+w*cs(j*5.7+n*3.9+i*3))
          stroke(j,(i?.08:.24)*(.5+.5*u),i===1?violet:i?gold:pearl,fade)
        }
      } else if(q.kind==='geyser') {
        const h=(3.4+q.radius*.9)*rise*(1-.55*smooth(k,.5,1))
        for(let i=0;i<6;i++) for(let j=0;j<=10;j++) {
          const u=j/10,a=i*tau/6+u*2.1+t*3,r=q.radius*(.34-.16*u+.5*smooth(u,.72,1))
          at(a,r,h*(1-(1-u)**1.6)-.4*smooth(u,.8,1))
          stroke(j,.34*(1-.6*u)*fade+.02,i%3?azure:pearl,.8*fade)
        }
      } else if(q.kind==='fire') {
        for(let i=0;i<9;i++) for(let j=0;j<=6;j++) {
          const u=j/6,a=i*2.4+q.seed,r=q.radius*(.25+.68*((i*.618)%1)),h=(1+1.5*((i*.38)%1))*rise
          at(a+.35*sn(t*9+i+u*3)*u,r,h*u)
          stroke(j,.24*(1-u)*fade*(1.1-.3*k),u<.35?gold:u<.7?tones[5].light:coral,.86*fade)
        }
      } else if(q.kind==='star') {
        for(let j=0;j<=8;j++) {const u=j/8;pen.set(q.x-3*(1-u)*(1-k),q.y+9*(1-u)*(1-k*.6),q.z);stroke(j,.2*u*fade,u>.7?pearl:gold,u*fade)}
      } else if(q.kind==='shadow') {
        // Gekreuzte, verspätete Schnitte.
        for(const s of [-1,1]) for(let j=0;j<=18;j++) {
          const u=j/18*2-1,open=smooth(k,0,.2),l=q.radius*1.1*open
          pen.set(q.x+cs(q.angle)*u*l,q.y+1.2+s*u*1.15*open,q.z+sn(q.angle)*u*l)
          stroke(j,.24*(1-u*u)*fade,Math.abs(u)<.4?tone.core:tone.light,fade)
        }
      } else if(q.kind==='mist') {
        // Aufwind: drei Schraubenbahnen bilden einen Wirbel.
        for(let i=0;i<4;i++) for(let j=0;j<=24;j++) {
          const u=j/24,a=i*tau/4+u*7-t*13,r=(.55+q.radius*.8*u)*(1+.2*sn(t*5+i))
          at(a,r,6.4*u*rise)
          stroke(j,.2*sn(PI*Math.min(1,u+.06))*fade,i%2?pearl:glow[skill.airCombo],.82*fade)
        }
      } else if(q.kind==='petal') {
        for(let i=0;i<6;i++) for(let j=0;j<=18;j++) {
          const u=j/18,a=i*tau/6+u*3+t*4,r=q.radius*(.2+.8*(1-u)*rise)
          at(a,r,7*u*rise)
          stroke(j,.22*sn(PI*u)*fade,i%2?gold:pearl,fade)
        }
      } else if(q.kind==='quake') {
        const n=Math.round(10+q.radius*2)
        for(let i=0;i<n;i++) {
          const a=i*tau/n+q.seed,r=q.radius*(.72+.2*sn(i*3.7)),h=(.9+.8*Math.abs(sn(i*5.1)))*rise*(1-smooth(k,.55,1))
          at(a,r,h*.45)
          spark(cs(a)*h*.45,h*1.1,sn(a)*h*.45,.25*h,i%5?i%2?rock:stone:glow[skill.quake])
        }
      }
    }
    // Sterne fallen sichtbar, bevor sie einschlagen.
    for(const f of battle.fields) {
      if(!f.on || f.kind!=='star' || f.wait>.3) continue
      const u=f.wait/.3,y=f.y+12*u
      for(let j=0;j<=7;j++) {const w=j/7;pen.set(f.x-2.4*(u+(1-w)*.22),y+2.6*(1-w),f.z);stroke(j,.13*w,w>.7?pearl:gold,w)}
      pen.set(f.x-2.4*u,y,f.z)
      spark(0,.5,0,.2,pearl)
    }
  }

  return (p:T.Vector3,t:number,dt:number)=>{
    battle.frame()
    here.copy(p)
    sparks.count=0
    missiles(t)
    columns(dt,t)
    flush()
    seed()
    // Solange ein Boss noch keine eigene Datei hat, zaubert er wie früher.
    if(state.index>=0 && !stage.boss) old??=duelMagic(scene,battle)
    old?.(p,t,dt)
  }
}
