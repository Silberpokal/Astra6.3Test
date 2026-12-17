import * as T from 'three/webgpu'
import { mix, noise, smooth } from './geometry'
import { sites } from './sites'
import { hamlets } from './hamlets'

const names=['Smaragdwald','Aschengrat','Salzmeer','Reifgebirge','Sternensteppe','Sonnenweiden']
const low=[0x194937,0x352334,0xc19870,0x517ca0,0x3c285c,0x64813a].map(c=>new T.Color(c))
const high=[0x9cca54,0xb94c29,0xfff5cb,0xe6faff,0xc182de,0xffc543].map(c=>new T.Color(c))
const levels=[15,28,8,35,22]

export function sanctuary(x:number,z:number,r:number) {
  for(let i=0;i<sites.length;i++){
    const dx=x-sites[i].x,dz=z-sites[i].z
    if(dx*dx+dz*dz<r*r) return i
  }
  return -1
}

function climate(x:number,z:number) {
  const heat=noise(x/740+13,z/740)
  const dry=noise(z/490,x/490-23)
  if(heat<.29) return 3
  if(heat>.7) return dry>.5?1:2
  return dry<.37?0:dry>.64?4:5
}

export function biome(x:number,z:number) {
  const id=sanctuary(x,z,295)
  return id<0?climate(x,z):id
}

export function region(x:number,z:number) {
  for(const place of hamlets) if(Math.hypot(x-place.x,z-place.z)<32) return place.name
  const id=sanctuary(x,z,85)
  return id<0?names[biome(x,z)]:sites[id].name
}

export function wildHeight(x:number,z:number) {
  const id=sanctuary(x,z,295)
  const d=id<0?Infinity:Math.hypot(x-sites[id].x,z-sites[id].z)
  if(d<=49) return levels[id]
  const hill=noise(x/182,z/182)
  const fold=1-Math.abs(noise(x/95+hill,z/115)*2-1)
  const broken=noise(x/32,z/34)
  const spine=fold**3*smooth(hill,.34,.85)
  const heat=noise(x/740+13,z/740)
  const salt=smooth(heat,.58,.81)*(1-smooth(noise(z/490,x/490-23),.36,.54))
  const dunes=3*Math.sin(x*.064+z*.12+broken*2)+broken*4
  const peaks=4+hill*26+spine*(52+broken*24)+broken*6+noise(x/12,z/12)*2
  const base=mix(peaks,9+hill*9+dunes,salt)
  if(id<0) return Math.fround(Math.min(102,base))
  const wall=smooth(d,49,83)*(1-smooth(d,83,142))
  const rim=[13,49,5,41,19][id]*wall*(.3+.7*broken)
  const basin=levels[id]+rim+(id===2?dunes:(base-21)*.45)*smooth(d,49,153)
  return Math.fround(Math.min(102,mix(basin,base,smooth(d,152,295))))
}

const local=new T.Color()
export function tint(out:T.Color,x:number,z:number) {
  const b=climate(x,z),id=sanctuary(x,z,335)
  const t=noise(x/51,z/51)*.71+noise(x/8,z/8)*.29
  out.copy(low[b]).lerp(high[b],t)
  if(id>=0){
    const d=Math.hypot(x-sites[id].x,z-sites[id].z)
    const w=1-smooth(d+35*(t-.5),212,316)
    out.lerp(local.copy(low[id]).lerp(high[id],t),w)
  }
  return out
}
