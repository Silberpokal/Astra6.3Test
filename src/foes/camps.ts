import { biome, sanctuary, waterAt } from '../biomes'
import { dojoSite, emit } from '../contracts'
import { random, tau } from '../geometry'
import { hamlets } from '../hamlets'
import { floor } from '../terrain'
import { kinds } from './index'
import type { Foe } from './foe'
import type { Pack } from './pack'

// Jede Weltzelle hat höchstens ein Lager. Ort und Besetzung hängen nur an der Zelle.
const cell=84,sight=76,forget=122,limit=12,rest=540
type Group=[string,number][]
const rosters:Group[][]=[
  [[['pirscher',2]],[['pirscher',3]],[['brocken',1],['pirscher',1]],[['brocken',1]],[['pirscher',2],['fetzen',2]]],
  [[['spucker',2]],[['spucker',3]],[['spucker',1],['klinge',1]],[['spucker',2],['fetzen',2]]],
  [[['bohrer',1]],[['bohrer',2]],[['bohrer',1],['fetzen',3]],[['bohrer',1],['schuetze',1]]],
  [[['wolf',3]],[['wolf',4]],[['wolf',2],['widder',1]],[['wolf',3],['schuetze',1]]],
  [[['manta',2]],[['manta',3]],[['manta',1],['klinge',1]],[['manta',2],['fetzen',2]]],
  [[['waechter',2]],[['waechter',1],['pirscher',2]],[['waechter',3]],[['waechter',2],['schuetze',1]]],
  [[['kroete',1],['fetzen',3]],[['kroete',1],['pirscher',2]],[['kroete',1],['brocken',1]],[['kroete',2],['klinge',1]]],
  [[['krebs',1]],[['krebs',2]],[['krebs',1],['fetzen',3]],[['krebs',1],['klinge',1]]],
  [[['widder',1]],[['widder',2]],[['widder',1],['manta',1]],[['widder',1],['schuetze',1]]],
  [[['mantis',1]],[['mantis',2]],[['mantis',1],['klinge',1]],[['mantis',1],['fetzen',3]],[['klinge',2],['schuetze',1]]]
]
const shades:Group[]=[[['fetzen',4]],[['klinge',1],['fetzen',2]],[['schuetze',1],['klinge',1]],[['fetzen',5]],[['schuetze',2]]]

type Camp={x:number,z:number,group:string[],dead:number,until:number,live:boolean}

/** Kein Lager am Start, beim Windhaus, in Dörfern und Arenen. */
export function wild(x:number,z:number) {
  if(Math.max(Math.abs(x),Math.abs(z))<208 || Math.hypot(x-dojoSite.x,z-dojoSite.z)<90) return false
  if(sanctuary(x,z,74)>=0) return false
  return hamlets.every(h=>Math.hypot(x-h.x,z-h.z)>h.radius+34)
}
function even(x:number,z:number) {
  const y=floor(x,z)
  if(y<.6 || waterAt(x,z)>y-.1) return false
  for(const [r,most] of [[5,1.9],[10,4]]) for(let i=0;i<6;i++){
    const a=i*tau/6+r
    if(Math.abs(floor(x+Math.sin(a)*r,z+Math.cos(a)*r)-y)>most) return false
  }
  return true
}

const known=new Set(kinds.map(k=>k.id))
function found(i:number,j:number):Camp|null {
  const rng=random(Math.imul(i,83492791)^Math.imul(j,29986577)^4711)
  rng();rng()
  if(rng()<.3) return null
  for(let t=0;t<10;t++){
    const x=(i+.12+rng()*.76)*cell,z=(j+.12+rng()*.76)*cell
    if(!wild(x,z) || !even(x,z)) continue
    const list=rng()<.2?shades:rosters[biome(x,z)]
    const group=list[Math.floor(rng()*list.length)].flatMap(([id,n])=>known.has(id)?Array<string>(n).fill(id):[])
    return group.length?{x,z,group,dead:0,until:0,live:false}:null
  }
  return null
}

export function camps(pack:Pack) {
  const {field}=pack,map=new Map<string,Camp|null>(),open=new Set<Camp>()
  let next=0,quietX=NaN,quietZ=NaN
  const at=(i:number,j:number)=>{
    const key=`${i}:${j}`
    let camp=map.get(key)
    if(camp===undefined){
      // Besiegte Lager nicht vergessen, alles andere entsteht jederzeit gleich neu.
      if(map.size>900) for(const [k,c] of map) if(!c || (!c.live && !c.dead)) map.delete(k)
      map.set(key,camp=found(i,j))
    }
    return camp
  }
  function enter(camp:Camp) {
    camp.live=true
    open.add(camp)
    const asleep=Math.abs(camp.x*7+camp.z*3)%5<2
    for(const [i,id] of camp.group.entries()) {
      if(camp.dead>>i&1) continue
      const a=i*2.4+camp.x,r=camp.group.length>1?1.6+Math.sqrt(i)*1.5:0,kind=kinds.find(k=>k.id===id)!
      const f:Foe=pack.add(id,camp.x+Math.sin(a)*r,camp.z+Math.cos(a)*r,a*3,false,asleep && !!kind.sleeps)
      f.home.set(camp.x,f.position.y,camp.z)
      f.gone=()=>{
        if(f.hp>0) return
        camp.dead|=1<<i
        camp.until=field.time+rest
        if(camp.dead===(1<<camp.group.length)-1) emit('camp:clear',{x:camp.x,z:camp.z,count:camp.group.length})
      }
    }
  }
  /** Wer hier bald auftaucht: erst die Lager ringsum nach Nähe, dann Schatten und die Arten des Bioms. */
  function soon(x:number,z:number) {
    const i=Math.floor(x/cell),j=Math.floor(z/cell),near:Camp[]=[]
    for(let v=j-2;v<=j+2;v++) for(let u=i-2;u<=i+2;u++){const camp=at(u,v);if(camp) near.push(camp)}
    near.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))
    return [...new Set([...near.flatMap(c=>c.group),...[...shades,...rosters[biome(x,z)]].flat().map(([id])=>id)])].filter(id=>known.has(id))
  }
  /** Gerade besiegte oder aufgelöste Gegend ruhen lassen, bis Nami weitergezogen ist. */
  function hush() {quietX=field.player.x;quietZ=field.player.z}
  function update(quiet:boolean) {
    const {x,z}=field.player
    if(field.time<next && field.time>next-1) return
    next=field.time+.3
    pack.prepare(soon(x,z))
    if(!Number.isNaN(quietX) && Math.hypot(x-quietX,z-quietZ)>150) quietX=NaN
    for(const camp of open){
      const far=Math.hypot(camp.x-x,camp.z-z)
      const mine=field.foes.filter(f=>!f.staged && f.home.x===camp.x && f.home.z===camp.z)
      if(far>forget || quiet) for(const f of mine) f.leave()
      if(!mine.length && (far>forget || quiet || camp.dead)){camp.live=false;open.delete(camp)}
    }
    if(quiet || !Number.isNaN(quietX) || field.height>30) return
    const i=Math.floor(x/cell),j=Math.floor(z/cell)
    for(let v=j-1;v<=j+1;v++) for(let u=i-1;u<=i+1;u++){
      const camp=at(u,v)
      if(!camp || camp.live) continue
      const far=Math.hypot(camp.x-x,camp.z-z)
      if(far>sight) continue
      if(camp.dead){
        if(field.time<camp.until || far<55){if(camp.dead===(1<<camp.group.length)-1 || far<30) continue}
        else camp.dead=0
      }
      // Nicht vor Namis Augen auftauchen, außer sie kommt gerade erst an.
      if(far<24 && field.time>3 && Math.hypot(field.velocity.x,field.velocity.z)<30) continue
      if(field.foes.length+camp.group.length>limit) continue
      enter(camp)
      return
    }
  }
  return {update,hush,at,cell}
}
