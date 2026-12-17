import * as T from 'three/webgpu'
import { positionLocal, positionWorld, sin, vec3, vertexColor } from 'three/tsl'
import R from '@dimforge/rapier3d-compat'
import { matte, paint, random, Shapes, tau, type Point } from './geometry'
import { sites } from './sites'
import { clock } from './weather'
import { wildHeight } from './biomes'

export function sanctuaries(scene:T.Scene,world:R.World){
  const light=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  const pulse=sin(positionWorld.y.mul(.6).sub(clock.mul(1.7))).mul(.38).add(1.74)
  light.colorNode=vertexColor().rgb.mul(pulse)
  const sparks=new T.MeshBasicNodeMaterial()
  sparks.colorNode=vertexColor().rgb.mul(3)
  const wave=sin(positionLocal.x.add(clock.mul(.64)))
  sparks.positionNode=positionLocal.add(vec3(wave,sin(positionLocal.z.add(clock)).mul(1.42),wave.mul(.48)))
  for(const [id,site] of sites.entries()){
    const {x,z,color}=site,y=wildHeight(x,z),rng=random(109+id)
    const stone=new Shapes(),glow=new Shapes(),motes=new Shapes()
    const at=(a:number,r:number,h:number):Point=>[x+r*Math.sin(a),y+h,z+r*Math.cos(a)]
    const count=[9,13,12,16,7][id]
    const step=tau/count
    // In den Boden eingelegte, nicht kollidierende Siegel.
    for(let i=0;i<count;i++){
      const a=(i+.5)*step
      for(let j=-5;j<5;j++){
        const u=a+j*step/10,v=u+step/10
        for(const r of [21,24.5]) glow.quad(at(u,r,.025),at(v,r,.025),at(v,r+.09,.025),at(u,r+.09,.025),color)
        const tooth=18+2.5*Math.cos(j*.62)
        glow.rod(at(u,tooth,.05),at(v,18+2.5*Math.cos((j+1)*.62),.05),.046,.046,color,4)
      }
      glow.quad(at(a,21,.04),at(a-.044,22.8,.04),at(a,24.5,.04),at(a+.044,22.8,.04),color)
      const h=13+rng()*14
      if(id===0){
        const bark=0x4c3541,root=at(a,36,-1),fork=at(a-.05,35,h*.54)
        stone.rod(root,fork,2.8,1.45,bark)
        for(let j=-2;j<=2;j++){
          const b=a+j*.107,tip=at(b,35+rng()*6,h+rng()*5)
          stone.rod(at(b,30,-.5),at(a,36,5),.42,1.72,bark)
          stone.rod(fork,tip,1.34,.32,bark)
          stone.lump(...tip,7,4.9,7,paint(0x115546,0x8dc649,rng()),b)
          const fruit=at(b,33,h*.58+rng()*4)
          stone.rod(tip,fruit,.12,.042,0x417338,4)
          glow.lump(...fruit,.35,.78,.35,color)
        }
        for(let j=0;j<7;j++){
          const b=a+j*step/7
          const arch=(u:number)=>at(a+u*step,34,6+6*Math.sin(Math.PI*u))
          stone.rod(arch(j/7),arch((j+1)/7),.75,.74,0x5d683b)
          glow.lump(...at(b,33,6+6*Math.sin(Math.PI*j/7)),.2,.2,.2,color)
        }
      }else if(id===1){
        for(let j=0;j<6;j++){
          const b=a+.14*rng(),r=32+rng()*12,l=h*(.27+.73*rng())
          const base=at(b,r,-2),tip=at(b,r+4,l)
          stone.rod(base,tip,2.5,1.84,paint(0x231b31,0x673638,rng()),6)
          glow.rod(at(b,r-2,.02),at(b,r+2.5,l),.18,.04,color,5)
          glow.rod(tip,at(b,r+4,l+.18),1.77,1.46,0xff8c18,6)
        }
        for(let j=0;j<9;j++){
          const u=a+step*j/9,v=u+step/9
          glow.quad(at(u,27,.04),at(v,27,.04),at(v,31,.04),at(u,31,.04),0xff4210)
          stone.lump(...at(u,28,.12),1,.43,1,0x412239)
        }
      }else if(id===2){
        for(const r of [33,41]){
          const lift=r===33?15:24
          stone.rod(at(a,r,-1),at(a,r,lift),1.51,.88,0xffe4b9,8)
          for(const k of [1,3,lift-1,lift]) stone.rod(at(a,r,k),at(a,r,k+.43),1.74,1.61,0xc78d45)
          stone.rod(at(a,r,lift),at(a,r,lift+10),1.52,0,0xe9fcff,6)
          for(const s of [-1,1]) for(let j=0;j<8;j++){
            const arch=(t:number,dy:number)=>at(a+s*step*t*t*.5,r,lift+9*t+dy)
            stone.rod(arch(j/8,0),arch((j+1)/8,0),.72,.72,0xfff6dc)
            glow.rod(arch(j/8,-.77),arch((j+1)/8,-.77),.12,.12,color,5)
          }
        }
        const b=a+step/2
        glow.rod(at(b,33,23),at(b,33,17),.12,.08,color)
        glow.lump(...at(b,33,16),.76,2,.76,color)
      }else if(id===3){
        for(let j=-2;j<=2;j++){
          const b=a+j*.058,r=34+Math.abs(j)*1.3,l=h*1.57-4*Math.abs(j)
          const tip=at(b,r,l),c=paint(0x4869ad,0xafffff,rng())
          stone.rod(at(b,r,-2),tip,1.37,1.02,c,6)
          stone.rod(tip,at(b,r+1,l+5),1.02,0,0xe4faff,6)
          glow.rod(at(b,r-1.18,1),at(b,r-1.05,l),.09,.15,color,4)
          for(const k of [2,l-2]) stone.rod(at(b,r,k),at(b,r,k+.34),1.51,1.4,0xd4e4ff)
        }
      }else{
        const core=at(a,37,h)
        stone.rod(at(a,37,1),at(a,37,8),0,3.6,0x362651)
        stone.rod(at(a,37,8),at(a,37,12),3.6,0,0x754584)
        glow.lump(...core,1.25,1.25,1.25,color)
        for(let j=0;j<48;j++) for(const tilt of [-1,1]){
          const orbit=(t:number):Point=>{
            const u=t*tau/48
            return at(a+Math.sin(u)*.21,37+tilt*Math.cos(u)*3,h+Math.cos(u)*7)
          }
          glow.rod(orbit(j),orbit(j+1),.094,.094,tilt===1?color:0xffdc93,4)
          if(j%8===0) stone.lump(...orbit(j),.61,.61,.61,0xfcbc6d)
        }
      }
    }
    for(let j=0;j<174;j++){
      const s=.035+rng()*.083
      motes.lump(...at(rng()*tau,26+rng()*11,1+rng()*19),s,2*s,s,color)
    }
    stone.mesh(scene,matte)
    world.createCollider(R.ColliderDesc.trimesh(new Float32Array(stone.vertices),new Uint32Array(stone.indices)))
    glow.mesh(scene,light,false)
    motes.mesh(scene,sparks,false)
  }
}
