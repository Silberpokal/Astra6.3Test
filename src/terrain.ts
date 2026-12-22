import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { matte, mix, noise, paint, random, Shapes, smooth, tau } from './geometry'
import { shopSite } from './clawd/site'
import { dojoSite } from './contracts'
import { carve, gates, lay, raster, route, soften, wildHeight } from './biomes'
import { ground as blank, groundGeometry, groundMaterials, paintGround } from './soil'
import { streaming } from './streaming'
export { region } from './biomes'

export const edge = 192
const size = edge*2+1
const heights = new Float32Array(size*size)
export function path(z:number) {
  if (z < -19) return 6 - smooth(-z,19,45)*19
  return 6 - 6*smooth(z,24,41) + 8*smooth(z,42,64)
}
export const bridge = (z:number) => 4.05 + 1.6 * (1 - (z / 20) ** 2)
export const river=(z:number)=>25+6*Math.sin((z+48)*.059)+.06*(z+50)
export const avenue=(z:number)=>88+11*Math.sin(z*.035)
export const goldfield=(x:number,z:number)=>smooth(x,23,63)*(1-smooth(x,135,163))
  *(1-smooth(Math.abs(z+28),112,137))
export const cottages:[number,number][]=[
  [69,45],[79,56],[112,24],[119,15],[70,9],[58,-18],[112,-52],[124,-43],[64,-74],[57,-87],[122,-96],
  [-9,43],[12,43],[-5,52],[14,53],[-19,46],[23,39],[-18,56],[24,51],[17,32]
]
export const cascades=[
  {z:-84,side:-1,width:4.2},{z:-99,side:1,width:6.7},
  {z:-126,side:-1,width:7.8},{z:-139,side:1,width:3.8}
]
export function gorge(x:number,z:number) {
  return smooth(-z,49,79)*(1-smooth(-z,148,174))*(1-smooth(Math.abs(x-river(z)),12,27))
}

const summits=[
  [-156,-107,83],[-128,-139,67],[-76,-146,55],[-146,-37,72],[-102,38,58],
  [-103,131,89],[-51,150,64],[35,156,73],[127,140,86],[161,106,62],
  [171,-81,74],[148,-161,84],[86,-164,61],[-45,-174,52]
]
function crags(x:number,z:number) {
  const u=x+6*noise(x*.087,z*.08),v=z+7*noise(x*.063,z*.055)
  let y=-100
  for(const [i,[a,b,peak]] of summits.entries()){
    const dx=u-a,dz=v-b
    const across=Math.abs(dx*Math.sin(i)+dz*Math.cos(i))
    const along=Math.abs(dz*Math.sin(i)-dx*Math.cos(i))
    const spur=Math.abs(dx*Math.sin(i+1.27)+dz*Math.cos(i+1.27))
    y=Math.max(y,peak-across*1.81-along*.89,peak-8-spur*2.4-across*.79)
  }
  const cut=Math.abs(noise(x*.13+z*.085,z*.067)-.5)*19
  return y-cut+noise(x*.45,z*.28)*3
}

function elevation(x:number,z:number) {
  const r = Math.hypot(x,z)
  const n = noise(x*.061,z*.061)*5 + noise(x*.19,z*.19)*1.4 + noise(x*.48,z*.48)*.55
  const slopes = smooth(r,49,108) * (4 + noise(x*.033,z*.033)*22 + n*1.6)
  const pass = 10 + n*.42 - 1.5 - (40-z)*.23 - Math.max(0,31-z)*.33
  const causeway = Math.max(0, 1 - Math.abs(x - path(z)) / 8)
  const south = mix(pass, 10 - (40-z)*.19 - Math.max(0,29-z)*.23, causeway ** 2)
  const island = Math.hypot((x+14)*.92,(z+37)*1.18)
  const north = mix(10.5, 11+n*.7 - Math.max(0, island-13)*.96, smooth(island,10,17))
  const bank = 4.1 + (-z-20)*.29 + (n-3)*.28 - Math.max(z+20,0)*1.1
  const peninsula = bank - Math.max(0,Math.abs(x-path(z))-3)*.68
  const shore = Math.max(south - .45*Math.max(0,19-z),north,peninsula)
  const hills = (Math.abs(x)-40)*.46 + n*1.45 + 8*Math.sin(z*.113+x*.07)
  const ascent = mix(4.05,10.5,smooth(-z,20,36))
  const base = mix(Math.max(-3, shore, hills),ascent,
    smooth(-z,19,22)*(1-smooth(-z,36,40))*(1-smooth(Math.abs(x-path(z)),1.8,5)))
  const ramp = smooth(Math.abs(x-6),2,8)
  const deck = mix(bridge(z) - Math.max(0,20-Math.abs(z))*1.55, base, ramp)
  const land=mix(base,deck,1-smooth(Math.abs(Math.abs(z)-20),0,5))
  const highland=6+n*1.52+noise(x*.023,z*.024)*13+slopes*.38
  const foothills=mix(land,highland,smooth(r,50,86))
  const plain=8+.054*(z+47)+n*.51+noise(x*.034,z*.031)*3.9+3.1*Math.sin(x*.074+z*.041)
  const basin=mix(foothills,plain,goldfield(x,z))
  const ridge=Math.max(basin,crags(x,z))
  if(z>=-37) return ridge
  // Der obere Flusslauf und die Abbruchkanten teilen die gleiche Mittellinie.
  const d=Math.abs(x-river(z)),length=smooth(-z,37,58)*(1-smooth(-z,148,160))
  const walls=smooth(d,9,16)*(1-smooth(d,17,34))*smooth(-z,61,91)
  const banks=mix(ridge,17+n*2.3+noise(x*.099,z*.055)*19,walls)
  const bed=-3+Math.max(0,d-8)*.67
  const channel=mix(bed,banks,smooth(d+.72*(n-3)+noise(z*.49,x*.14)-.5,10,15))
  return mix(ridge,channel,length)
}

// Das Windhaus steht auf einer ebenen Stufe über dem Dorf.
const yard=17,terrace=15.4
const court=(x:number,z:number)=>Math.hypot(Math.max(0,Math.abs(x-dojoSite.x)-13.4),Math.max(0,Math.abs(z-dojoSite.z)-13.4))
function settled(x:number,z:number) {
  const market=(1-smooth(Math.abs(x-2),22,36))*(1-smooth(Math.abs(z-45),11,18))
  const y=mix(elevation(x,z),10+(z-40)*.125,market),d=court(x,z)
  const h=d<17?mix(yard,y,smooth(d,.4,17)):y
  // Der Clawd-Laden steht eben, ohne hohen Sockel im Hang.
  const s=Math.hypot(Math.max(0,Math.abs(x-shopSite.x)-3.7),Math.max(0,Math.abs(z-shopSite.z)-2.9))
  return s<4?mix(terrace,h,smooth(s,0,4)):h
}

/** Wege vom Dorf zu den vier Toren des Passes und zum Windhaus. */
const passes:[number,number][][]=[
  [[-18,48],[-36,49],[-52,41],[-66,30],[-80,20],[-100,14],[-118,8],[-136,0],[-156,-6],[-175,-14],[-192,-12]],
  [[17,48],[24,45],[32,44],[44,33],[56,25],[72,20],[86,17],[100,28],[112,34],[126,40],[140,43],[146,32],[156,25],[170,31],[180,24],[192,20]],
  [[7,61],[4,70],[-2,80],[-4,95],[-5,110],[-13,122],[-15,133],[-8,146],[-2,155],[-4,172],[-8,192]],
  [[-13,-65],[-12,-80],[-12,-100],[-8,-118],[-8,-140],[-11,-155],[-10,-175],[-4,-192]]
]
passes.forEach((line,i)=>{
  const [ax,az]=line[0],[bx,bz]=gates[i]
  lay(soften(line,2),settled,{x:ax,z:az,y:settled(ax,az),r:1},{x:bx,z:bz,y:wildHeight(bx,bz),r:1},.34,()=>.8)
})
const approach:[number,number][]=[[6.5,58],[12,61.3],[22,61],[29,59.4],[34.5,59.6],[36,62.4]]
lay(soften(approach,2),settled,{x:6.5,z:58,y:settled(6.5,58),r:1},{x:36,z:62.4,y:yard,r:1.4},.34,()=>.8)

for (let j=0;j<size;j++) for (let i=0;i<size;i++) {
  const x=i-edge,z=j-edge,d=Math.max(Math.abs(x),Math.abs(z))
  let y=settled(x,z)
  if(court(x,z)>0) y=carve(x,z,y)
  if(d>165) y=mix(y,wildHeight(x,z),smooth(d,165,edge))
  heights[i+j*size]=y
}
// Die Außenkanten übernehmen das Raster der ersten Reisekacheln, Zwischenpunkte liegen auf der Verbindungslinie.
for(const side of [-edge,edge]) for(const across of [false,true]){
  const at=(v:number)=>across?raster(v/2,side/2):raster(side/2,v/2)
  for(let v=-edge;v<=edge;v++){
    const y=v&1?(at(v-1)+at(v+1))/2:at(v)
    heights[across?v+edge+(side+edge)*size:side+edge+(v+edge)*size]=y
  }
}

// Identische Dreiecksdiagonale in der Darstellung und in Rapier.
export function ground(x:number,z:number) {
  if(Math.max(Math.abs(x),Math.abs(z))>edge){
    const i=Math.floor(x/2),j=Math.floor(z/2),a=x/2-i,b=z/2-j
    const east=raster(i+1,j),south=raster(i,j+1)
    return a+b<1?raster(i,j)*(1-a-b)+east*a+south*b:east*(1-b)+south*(1-a)+raster(i+1,j+1)*(a+b-1)
  }
  const u=x+edge,v=z+edge
  const i=Math.min(size-2,Math.floor(u)),j=Math.min(size-2,Math.floor(v)),k=i+j*size,a=u-i,b=v-j
  if (a+b<1) return heights[k]*(1-a-b)+heights[k+1]*a+heights[k+size]*b
  return heights[k+1]*(1-b)+heights[k+size]*(1-a)+heights[k+size+1]*(a+b-1)
}
export function floor(x:number,z:number) {
  const h = ground(x,z)
  return Math.abs(x-6)<2.1 && Math.abs(z)<=20 ? Math.max(bridge(z),h) : Math.max(-.32,h)
}
export function trail(x:number,z:number) {
  const pass=Math.abs(x-path(z))+Math.max(0,Math.abs(z)-66)
  const road=Math.abs(x-avenue(z))+Math.max(0,Math.abs(z+30)-106)
  const plaza=Math.max(Math.abs(x-2)-4.1,Math.abs(z-40)-4)
  const lane=Math.abs(z-48)+Math.max(0,Math.abs(x-2)-20)
  // Clawd-Laden mit Vorplatz
  const shop=Math.max(Math.abs(x-shopSite.x)-3.9,Math.abs(z-shopSite.z+1.6)-4.6)
  return Math.min(pass,road,plaza,lane,route(x,z).d-.7,court(x,z)-.6,shop) - .6*noise(x*1.4,z*1.4)
}

export function terrain(scene:T.Scene,world:R.World) {
  const land=blank(size*size),pebbles=new Shapes(),rng=random(33)
  const index=new Uint32Array((size-1)**2*6),slope=new T.Vector3()
  for(let j=0,q=0;j<size;j++) for(let i=0;i<size;i++) {
    const k=i+j*size,x=i-edge,z=j-edge,y=heights[k],d=Math.max(Math.abs(x),Math.abs(z))
    const e=d>edge-3?2:1
    slope.set((ground(x-e,z)-ground(x+e,z))/(2*e),1,(ground(x,z-e)-ground(x,z+e))/(2*e)).normalize()
    land.position.set([x,y,z],k*3)
    slope.toArray(land.normal,k*3)
    const way=1-(trail(x,z)-.2)/3.4
    paintGround(land,k,x,z,y,slope.y,1-smooth(d,158,edge),way*Math.max(smooth(Math.abs(z),17,20),goldfield(x,z)),1-smooth(y,.1,1.1))
    // Stroh auf den Goldfeldern, Sand am Seeufer.
    const straw=Math.max(goldfield(x,z),.46*(1-smooth(Math.hypot(x,z-39),12,34)))*(1-smooth(d,150,170))
    const c=paint(0xb07a1e,0xffd25c,noise(x*.18,z*.18)),shore=(1-smooth(y,.4,2))*.8
    const out=land.color,m=k*3
    out[m]=mix(mix(out[m],c.r,straw),.50,shore);out[m+1]=mix(mix(out[m+1],c.g,straw),.56,shore);out[m+2]=mix(mix(out[m+2],c.b,straw),.27,shore)
    if(j<size-1 && i<size-1){index.set([k,k+size,k+1,k+1,k+size,k+size+1],q);q+=6}
  }
  for (let i=0;i<1400;i++) {
    const z=(i%2?1:-1)*(21+rng()*48), x=path(z)+(rng()-.5)*4.7
    const r = rng()**3*.28+.026
    const c=paint(0x9c785e,0xffe5af,rng())
    const corner = (a:number):[number,number,number] => {
      const u=x+Math.sin(a)*r, v=z+Math.cos(a)*r*.7
      return [u,ground(u,v)+.018,v]
    }
    for (let j=0;j<6;j++) pebbles.tri([x,ground(x,z)+.04,z],corner(j*tau/6),corner((j+1)*tau/6),c)
  }
  pebbles.mesh(scene,matte,false).receiveShadow=true
  const materials=groundMaterials()
  const mesh=new T.Mesh(groundGeometry(land,index),materials.near)
  mesh.receiveShadow=true
  scene.add(mesh)
  // Rapier erwartet die Höhen spaltenweise; seine Teilung entspricht genau unserer Diagonale.
  const columns=new Float32Array(size*size)
  for(let i=0;i<size;i++) for(let j=0;j<size;j++) columns[i*size+j]=heights[i+j*size]
  world.createCollider(R.ColliderDesc.heightfield(size-1,size-1,columns,{x:edge*2,y:1,z:edge*2},R.HeightFieldFlags.FIX_INTERNAL_EDGES))
  return streaming(scene,world,materials,edge,ground)
}
