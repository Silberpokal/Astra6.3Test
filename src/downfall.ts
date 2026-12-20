import * as T from 'three/webgpu'
import { cameraPosition, dot, float, hash, instanceIndex, mix, positionGeometry, sin, smoothstep, uniform, uv, vec3 } from 'three/tsl'
import { air, farAir } from './atmosphere'
import type { Mood } from './climate'
import { clamp, mix as lerp, random, smooth } from './geometry'
import { breeze, clock, deck, sun, traveler } from './weather'

const box=new T.Vector3(46,26,46)

/** Regen, Schnee, Asche, Funken, Blütenstaub: ein Vorrat an Flächen, der endlos um die Kamera läuft. */
export function downfall(scene:T.Scene) {
  const quad=new T.PlaneGeometry(1,1)
  const index=float(instanceIndex)
  const seed=vec3(hash(index.add(.5)),hash(index.add(9173.5)),hash(index.add(21767.5)))
  const size=uniform(box),middle=uniform(new T.Vector3())
  /** Zurückgelegter Weg statt Zeit mal Tempo, damit Übergänge zwischen Biomen nicht springen. */
  const rainPath=uniform(new T.Vector3()),flakePath=uniform(new T.Vector3())
  const wrap=(path:T.Node<'vec3'>)=>seed.mul(size).add(path).sub(middle).div(size).fract().sub(.5).mul(size).add(middle)
  const inside=(p:T.Node<'vec3'>)=>{
    const d=p.sub(middle).abs().div(size)
    return smoothstep(.36,.5,d.x.max(d.y).max(d.z)).oneMinus()
  }

  // Regen: senkrechte Streifen, zur Kamera gedreht, mit dem Wind geneigt.
  const lean=uniform(new T.Vector3(0,-1,0))
  const rain=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false,side:T.DoubleSide})
  const drop=wrap(rainPath),sight=drop.sub(cameraPosition)
  const across=sight.cross(lean).normalize()
  rain.positionNode=drop.add(across.mul(positionGeometry.x).mul(sight.length().mul(.0011).add(.009)))
    .add(vec3(lean).mul(positionGeometry.y).mul(seed.x.mul(.5).add(.62)))
  const gleam=farAir(sight.normalize())
  rain.colorNode=mix(vec3(air.dome),gleam,.6).mul(1.16).add(vec3(air.flash).mul(.5))
  const fade=uniform(0)
  rain.opacityNode=uv().x.sub(.5).abs().mul(2).oneMinus().mul(smoothstep(0,.6,uv().y)).mul(.34).mul(inside(drop)).mul(fade)
    .mul(smoothstep(1.2,4,sight.length()))
  const streaks=new T.InstancedMesh(quad,rain,3400)

  // Schwebteilchen: Scheiben in Kameraebene; Taumeln und Glimmen je nach Biom.
  const tone=uniform(new T.Color()),width=uniform(.03),ember=uniform(0),sway=uniform(1),dim=uniform(0)
  const motes=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false})
  const phase=seed.x.mul(40).add(clock.mul(seed.y.mul(.9).add(.5)))
  const spot=wrap(flakePath).add(vec3(sin(phase),sin(phase.mul(.73).add(2)).mul(.4),sin(phase.mul(.87).add(4))).mul(sway).mul(.55))
  const reach=spot.sub(cameraPosition),far=reach.length()
  // Ferne Teilchen nicht unter einen Bildpunkt fallen lassen, sonst flimmern sie.
  const wide=width.mul(seed.z.mul(1.1).add(.5)).max(far.mul(.0011))
  const flat=positionGeometry.xy.mul(wide)
  const right=uniform(new T.Vector3(1,0,0)),up=uniform(new T.Vector3(0,1,0))
  motes.positionNode=spot.add(right.mul(flat.x)).add(up.mul(flat.y))
  const facing=dot(reach.normalize(),sun).saturate().pow(5)
  const hot=hash(index.add(50021.5)).lessThan(ember)
  const pulse=sin(clock.mul(seed.z.mul(2).add(1.1)).add(seed.x.mul(50))).mul(.5).add(.5)
  const ash=vec3(tone as unknown as T.Node<'vec3'>).mul(facing.mul(.9).add(.72)).mul(vec3(air.horizon).mul(.5).add(.5))
  const spark=mix(vec3(tone as unknown as T.Node<'vec3'>),vec3(air.glow),.55).mul(pulse.mul(2.4).add(1.1))
  motes.colorNode=hot.select(spark,ash)
  const disc=uv().sub(.5).length().mul(2)
  motes.opacityNode=smoothstep(.35,1,disc).oneMinus().mul(inside(spot)).mul(dim).mul(smoothstep(.5,1.8,far))
    .mul(hot.select(pulse.mul(.7).add(.3),float(.86)))
  const flakes=new T.InstancedMesh(quad,motes,2600)
  const still=new T.Matrix4()
  for(const mesh of [streaks,flakes]) {
    for(let i=0;i<mesh.count;i++) mesh.setMatrixAt(i,still)
    mesh.frustumCulled=false
    mesh.renderOrder=20
    // Ebene 1 bleibt aus Spiegelungen heraus.
    mesh.layers.set(1)
    mesh.visible=false
    scene.add(mesh)
  }
  const step=new T.Vector3()
  let budget=1
  return {
    /** Anteil der Teilchen, 0..1. Setzt die Qualitätsstufe. */
    amount(share:number) {budget=share},
    update(mood:Mood,camera:T.Camera,dt:number) {
      const {values,colours}=mood
      const above=1-smooth(camera.position.y,deck.floor.value-6,deck.floor.value+26)
      const wet=values.rain*lerp(.12,1,mood.lull)*above
      air.rain.value=wet
      const wind=breeze.value*(1+values.storm*.8)
      middle.value.copy(camera.position)
      right.value.setFromMatrixColumn(camera.matrixWorld,0)
      up.value.setFromMatrixColumn(camera.matrixWorld,1)
      camera.getWorldDirection(step)
      middle.value.addScaledVector(step,box.x*.3)
      lean.value.set(.16*wind+.04,-1,.07*wind).normalize()
      rainPath.value.addScaledVector(lean.value,dt*(19+6*values.storm))
      fade.value=smooth(wet,.015,.25)*lerp(.75,1,wet)
      streaks.visible=wet>.02
      streaks.count=Math.round(3400*budget*clamp(wet*1.1,.12,1))
      const snowy=values.motes*lerp(1,lerp(.35,1,mood.lull),smooth(values.fall,.4,1))
      flakePath.value.add(step.set(1.5*wind*(.35+values.fall),-values.fall*1.25,.62*wind*(.35+Math.abs(values.fall))).multiplyScalar(dt))
      tone.value.copy(colours.flake)
      width.value=values.size
      ember.value=values.ember
      sway.value=1.15-smooth(values.fall,.1,1.2)*.6
      dim.value=smooth(snowy,.02,.2)
      flakes.visible=snowy>.03
      flakes.count=Math.round(2600*budget*clamp(snowy,.05,1))
    }
  }
}

/** Blitze: ein Faden aus der Wolke zum Boden und ein Leuchten, das Wolken, Dunst und Landschaft trifft. */
export function lightning(scene:T.Scene,height:(x:number,z:number)=>number) {
  const joints=30,twigs=5,count=(joints+twigs*9)*2,rng=random(90211)
  const points=new Float32Array(count*3),edges=new Float32Array(count*3),sides=new Float32Array(count)
  const index:number[]=[]
  const lanes=[joints,...Array.from({length:twigs},()=>9)]
  let first=0
  for(const n of lanes) {
    for(let i=0;i<n;i++) {
      const k=(first+i)*2
      sides[k]=-1;sides[k+1]=1
      if(i) index.push(k-2,k-1,k,k,k-1,k+1)
    }
    first+=n
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(points,3).setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('normal',new T.BufferAttribute(edges,3).setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(Array.from(sides).flatMap(s=>[s*.5+.5,0])),2))
  geometry.setIndex(index)
  const material=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false,side:T.DoubleSide,blending:T.AdditiveBlending})
  const heat=uniform(0)
  const beam=uv().x.sub(.5).abs().mul(2).oneMinus()
  material.colorNode=mix(vec3(.45,.4,1),vec3(1.5,1.5,1.7),beam.pow(2)).mul(heat).mul(beam.pow(1.4)).mul(3)
  const bolt=new T.Mesh(geometry,material)
  bolt.frustumCulled=false
  bolt.visible=false
  bolt.layers.set(1)
  scene.add(bolt)
  const side=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
  function lane(start:number,n:number,from:T.Vector3,to:T.Vector3,jag:number,thick:number,camera:T.Camera) {
    side.subVectors(to,from).cross(a.subVectors(from,camera.position)).normalize()
    b.subVectors(to,from)
    let shift=0
    for(let i=0;i<n;i++) {
      const t=i/(n-1)
      shift=(shift+(rng()-.5)*jag)*.86
      const lift=(rng()-.5)*jag*.5,w=thick*(1-t*.55)
      for(const s of [0,1]) {
        const k=(start+i)*2+s,v=shift+(s?w:-w)
        points[k*3]=from.x+b.x*t+side.x*v
        points[k*3+1]=from.y+b.y*t+side.y*v+(i && i<n-1?lift*.3:0)
        points[k*3+2]=from.z+b.z*t+side.z*v
      }
    }
  }
  const from=new T.Vector3(),to=new T.Vector3(),twig=new T.Vector3(),end=new T.Vector3()
  function strike(camera:T.Camera) {
    camera.getWorldDirection(to)
    const turn=Math.atan2(to.x,to.z)+(rng()-.5)*1.7,far=230+rng()*330
    const x=traveler.value.x+Math.sin(turn)*far,z=traveler.value.z+Math.cos(turn)*far
    to.set(x,height(x,z)-2,z)
    from.set(x+(rng()-.5)*90,deck.floor.value+(deck.roof.value-deck.floor.value)*.35,z+(rng()-.5)*90)
    air.strike.value.copy(from)
    lane(0,joints,from,to,16,.9,camera)
    let at=joints
    for(let i=0;i<twigs;i++) {
      const k=Math.floor(4+rng()*20)*2
      twig.fromArray(points,k*3)
      end.set(twig.x+(rng()-.5)*110,twig.y-22-rng()*46,twig.z+(rng()-.5)*110)
      lane(at,9,twig,end,9,.42,camera)
      at+=9
    }
    geometry.getAttribute('position').needsUpdate=true
  }
  let next=6,born=-9,echo=0,now=0
  return {
    /** Sekunden seit dem letzten Einschlag und dessen Entfernung in Metern, falls jemand donnern möchte. */
    last:{age:99,distance:0},
    strike(camera:T.Camera) {strike(camera);born=now;echo=.16+rng()*.09},
    update(force:number,camera:T.Camera,dt:number) {
      now+=dt
      if(force>.12) {
        next-=dt*force
        if(next<0) {next=3.4+rng()*9;this.strike(camera);this.last.distance=from.distanceTo(traveler.value)}
      }
      const age=now-born
      this.last.age=age
      // Vorschlag und Hauptschlag: höchstens zwei Helligkeitswechsel je Einschlag.
      const flare=Math.max(Math.exp(-age*13)*.55,age>echo?Math.exp(-(age-echo)*5.2):0)
      const power=age<1.6 && born>0?flare:0
      air.flash.value=power*(camera.position.y>deck.roof.value?.5:1)
      heat.value=power*(age<.75?1:0)
      bolt.visible=heat.value>.03
    }
  }
}
