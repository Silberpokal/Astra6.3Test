import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { color, dot, mix as blend, normalWorldGeometry, positionWorld, smoothstep, vec2, vec3, vertexColor } from 'three/tsl'
import { matte, mix, noise, paint, random, Shapes, smooth, tau } from './geometry'
import { cloudLight, sample, sun } from './weather'
import { tint, wildHeight } from './biomes'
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

for (let j=0;j<size;j++) for (let i=0;i<size;i++) {
  const x=i-edge,z=j-edge,d=Math.max(Math.abs(x),Math.abs(z))
  let y=elevation(x,z)
  const market=(1-smooth(Math.abs(x-2),22,36))*(1-smooth(Math.abs(z-45),11,18))
  y=mix(y,10+(z-40)*.125,market)
  if(d>165) y=mix(y,wildHeight(x,z),smooth(d,165,edge))
  heights[i+j*size]=y
}
// Alle Außenkanten folgen dem Viermeterraster der ersten Reisekacheln.
for(let i=0;i<size-1;i+=4) for(const stride of [1,size]) for(const side of [0,size-1]){
  const k=i*stride+side*(stride===1?size:1)
  for(let j=1;j<4;j++) heights[k+j*stride]=mix(heights[k],heights[k+4*stride],j/4)
}

// Identische Dreiecksdiagonale in der Darstellung und im Rapier-Trimesh.
export function ground(x:number,z:number) {
  if(Math.max(Math.abs(x),Math.abs(z))>edge){
    const i=Math.floor(x/4)*4,j=Math.floor(z/4)*4,a=(x-i)/4,b=(z-j)/4
    const east=wildHeight(i+4,j),south=wildHeight(i,j+4)
    return a+b<1?wildHeight(i,j)*(1-a-b)+east*a+south*b:
      east*(1-b)+south*(1-a)+wildHeight(i+4,j+4)*(a+b-1)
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
  return Math.min(pass,road,plaza,lane) - .6*noise(x*1.4,z*1.4)
}

const p=positionWorld
const slope=normalWorldGeometry.y.abs()
const stoneUV=vec2(p.x.sub(p.z.mul(.68)).add(p.y.mul(.37)),p.y.add(p.z.mul(.34)).sub(p.x.mul(.24)))
const fault=sample(stoneUV.mul(vec2(.023,.011)))
const strata=sample(stoneUV.mul(vec2(.081,.056)).add(fault.r.mul(.07)))
const fracture=fault.g.mul(.67).add(strata.g.mul(.33))

function groundMaterial() {
  const mat=new T.MeshLambertNodeMaterial()
  const grass=sample(p.xz.mul(.065)),sand=sample(p.xz.mul(.64))
  const gravel=sample(p.xz.mul(1.87))
  const soil=vertexColor().rgb.mul(grass.r.mul(.82).add(.58))
    .mul(sand.g.mul(.51).add(.71)).mul(gravel.r.mul(.44).add(.79))
  // Steile Flanken aus drei Achsen abtasten, damit die Textur am Grat nicht streckt.
  const n=normalWorldGeometry.abs().pow(4)
  const weights=n.div(n.x.add(n.y).add(n.z))
  const rockSpace=p.mul(vec3(.107,.072,.096)).add(strata.g.mul(.038)).add(fault.r.mul(.083))
  const fissures=sample(rockSpace.yz).rg.mul(weights.x).add(sample(rockSpace.xz).rg.mul(weights.y))
    .add(sample(rockSpace.xy).rg.mul(weights.z))
  const bands=fracture.mul(.35).add(fissures.g.mul(.65))
  const rock=blend(color(0x21293d),color(0xa5989c),smoothstep(.31,.81,bands))
    .mul(fissures.r.mul(.44).add(.85))
  const r=p.xz.sub(vec2(1,40)).length()
  const coursing=p.xz.mul(vec2(1.52,2.36)).add(gravel.gb.mul(.081))
  const seam=coursing.add(vec2(coursing.y.floor().mul(.5),0)).fract().sub(.5).abs()
  const mortar=smoothstep(.42,.5,seam.x.max(seam.y)).mul(.48)
  const paving=blend(soil,color(0xc99469).mul(sand.r.add(.46)).mul(mortar.oneMinus()),smoothstep(4,6,r).oneMinus().mul(.84))
  const scree=blend(rock,paving,smoothstep(.51,.86,slope.add(grass.r.sub(.5).mul(.31))))
  const exposed=smoothstep(-.19,.36,dot(normalWorldGeometry,sun).add(strata.r.sub(.5).mul(.36)))
  const high=smoothstep(27,64,p.y)
  const ridge=blend(vec3(.64,.82,1.16),vec3(1.24,1.04,.87),exposed)
  const snow=smoothstep(72,80,p.y.add(slope.mul(19)).add(bands.mul(14)).sub(fissures.r.mul(18)))
  const frost=blend(color(0x97bde9),color(0xfff3ed),exposed).mul(fissures.r.mul(.27).add(.89))
  const wet=smoothstep(.08,.59,p.y.add(sand.r.mul(.19))).oneMinus()
  const stone=scree.mul(blend(vec3(1),ridge,high)).mul(blend(vec3(1),vec3(.42,.7,.81),wet))
  mat.colorNode=blend(stone,frost,snow).mul(cloudLight)
  return mat
}

export function terrain(scene:T.Scene,world:R.World) {
  const land = new Shapes(), pebbles = new Shapes(), rng=random(33)
  for (let j=0;j<size;j++) for (let i=0;i<size;i++) {
    const k = i+j*size, x=i-edge,z=j-edge,y=heights[k]
    const grade = Math.hypot(ground(x+.5,z)-ground(x-.5,z),ground(x,z+.5)-ground(x,z-.5))
    const f = noise(x*.18,z*.18)*.66 + rng()*.34
    const grass = paint(0x3e793f,0xc8d763,f)
    const straw=paint(0xb47718,0xffce52,f)
    grass.lerp(straw,Math.max(goldfield(x,z),.52*(1-smooth(Math.hypot(x,z-39),12,34))))
    const stone = paint(0x354760,0x7e8179,f)
    const dirt = paint(0xb98865,0xf5d69a,f)
    const c = paint(grass,stone,smooth(grade,.65,1.47))
    c.lerp(dirt, (1-smooth(trail(x,z),.77,1.85))*Math.max(smooth(Math.abs(z),17,20),goldfield(x,z)))
    c.lerp(new T.Color(0xbdc98d),1-smooth(y,0,1.8))
    const d=Math.max(Math.abs(x),Math.abs(z))
    if(d>165) c.lerp(tint(grass,x,z),smooth(d,165,edge))
    land.point([x,y,z],c)
    if (j<size-1 && i<size-1) land.indices.push(k,k+size,k+1,k+1,k+size,k+size+1)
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
  const material=groundMaterial()
  const mesh=land.mesh(scene,material,false)
  mesh.receiveShadow=true
  world.createCollider(R.ColliderDesc.trimesh(new Float32Array(land.vertices),new Uint32Array(land.indices),R.TriMeshFlags.FIX_INTERNAL_EDGES))
  return streaming(scene,world,material,edge,ground)
}
