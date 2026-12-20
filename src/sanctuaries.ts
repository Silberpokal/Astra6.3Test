import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { wildHeight } from './biomes'
import { random } from './geometry'
import { sites } from './sites'
import { clock, traveler } from './weather'
import type { Builder, Site } from './bosses/arena-forms'
import { Mold } from './bosses/arena-mold'
import { stone } from './bosses/arena-skin'

/*
 * Zehn Arenen, eine je Eintrag in `regions`. Frei und eben bis 27 m, Kulisse bis etwa 48 m, Eingang im
 * Süden (+Z), das Wahrzeichen steht im Norden vor der Sonne. Eine Arena entsteht über mehrere Bilder
 * verteilt, sobald Nami näher als 430 m ist, und wird jenseits von 560 m wieder freigegeben.
 */
const near=430,far=560
const library:(()=>Promise<Builder>)[]=[
  ()=>import('./bosses/arena-wald').then(m=>m.rootDome),
  ()=>import('./bosses/arena-glut').then(m=>m.crucible),
  ()=>import('./bosses/arena-salz').then(m=>m.cathedral),
  ()=>import('./bosses/arena-frost').then(m=>m.iceOrgan),
  ()=>import('./bosses/arena-stern').then(m=>m.observatory),
  ()=>import('./bosses/arena-gold').then(m=>m.threshing),
  ()=>import('./bosses/arena-moor').then(m=>m.drowned),
  ()=>import('./bosses/arena-koralle').then(m=>m.coralGate),
  ()=>import('./bosses/arena-donner').then(m=>m.stormAnvil),
  ()=>import('./bosses/arena-schatten').then(m=>m.blackMoon)
]
type Place={id:number,job:Generator<void,void>|null,ready:boolean,update(t:number,dt:number):void,dispose():void}

/** Baut eine Arena in eine Gruppe. Auch die Testseite lab/bosses-b nutzt diesen Weg. */
export function raise(scene:T.Scene,world:R.World|null,id:number,builder:Builder):Place {
  const {x,z,color}=sites[id],y=wildHeight(x,z)
  const group=new T.Group()
  group.position.set(x,y,z)
  group.name=`Arena ${sites[id].name}`
  const hard=new Mold(false,11+id),soft=new Mold(false,31+id)
  const colliders:R.Collider[]=[],updates:((t:number,dt:number)=>void)[]=[]
  let material:T.Material=stone({edge:color})
  const site:Site={
    group,hard,soft,rng:random(211+id*37),
    skin(next){material.dispose();material=next},
    floor(next,radius=44) {
      const mesh=new T.Mesh(new T.CircleGeometry(radius,96).rotateX(-Math.PI/2),next)
      mesh.position.y=.045
      mesh.receiveShadow=true
      mesh.renderOrder=-6
      group.add(mesh)
    },
    add(object){group.add(object);return object},
    block(u,v,w,a,b,c,turn=0) {
      if(!world) return
      const q=new T.Quaternion().setFromAxisAngle(T.Object3D.DEFAULT_UP,turn)
      colliders.push(world.createCollider(R.ColliderDesc.cuboid(a/2,b/2,c/2).setTranslation(x+u,y+v,z+w).setRotation(q)))
    },
    tick(update){updates.push(update)}
  }
  function* build():Generator<void,void> {
    yield* builder(site)
    yield
    if(hard.count) {
      if(world) {
        const at=new Float32Array(hard.pos)
        for(let i=0;i<at.length;i+=3) {at[i]+=x;at[i+1]+=y;at[i+2]+=z}
        colliders.push(world.createCollider(R.ColliderDesc.trimesh(at,new Uint32Array(hard.index))))
        yield
      }
      hard.mesh(group,material)
      yield
    }
    if(soft.count) soft.mesh(group,material)
    scene.add(group)
  }
  const place:Place={
    id,ready:false,job:build(),
    update(t,dt){for(const f of updates) f(t,dt)},
    dispose() {
      place.job=null
      scene.remove(group)
      for(const c of colliders) world?.removeCollider(c,false)
      group.traverse(o=>{if(o instanceof T.Mesh) {
        o.geometry.dispose()
        for(const m of Array.isArray(o.material)?o.material:[o.material]) m.dispose()
      }})
      material.dispose()
    }
  }
  return place
}

export function sanctuaries(scene:T.Scene,world:R.World) {
  const places=new Map<number,Place>(),loading=new Set<number>()
  const gap=(i:number)=>Math.hypot(sites[i].x-traveler.value.x,sites[i].z-traveler.value.z)
  let last=clock.value,check=0
  function update() {
    const t=clock.value,dt=Math.min(.1,Math.max(0,t-last))
    last=t
    if(check--<=0) {
      check=12
      for(let i=0;i<sites.length;i++) {
        const d=gap(i)
        if(d<near && !places.has(i) && !loading.has(i)) {
          loading.add(i)
          library[i]().then(builder=>{
            if(gap(i)<far) places.set(i,raise(scene,world,i,builder))
          }).catch(error=>console.error('Arena',sites[i].name,error)).finally(()=>loading.delete(i))
        }
        if(d>far && places.has(i)) {places.get(i)!.dispose();places.delete(i)}
      }
    }
    for(const place of places.values()) {
      if(place.job) {
        // Wer schon in der Arena steht (Schnellreise), soll nicht auf sie warten.
        const until=performance.now()+(gap(place.id)<90?60:3.5)
        while(place.job && performance.now()<until) if(place.job.next().done) {place.job=null;place.ready=true}
      } else place.update(t,dt)
    }
  }
  // Eigener Takt: Die Arenen hängen an architecture.ts, das keine Bildschleife kennt.
  const loop=()=>{requestAnimationFrame(loop);update()}
  requestAnimationFrame(loop)
  return {update,places}
}
