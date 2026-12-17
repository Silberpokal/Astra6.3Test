import * as T from 'three/webgpu'
import { mix as blend, positionWorld, sin, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl'
import { clamp, mix, random, smooth } from './geometry'

export const clock=uniform(0)
export const traveler=uniform(new T.Vector3())
export const gust=uniform(1)
export const sunlight=new T.Vector3(-.30,.229,-1).normalize()
export const sun=vec3(sunlight)
export const canyon=uniform(0)

// Periodisches Höhenfeld: Wolkendichte, Falten und zwei Ableitungen in einer Textur.
function field() {
  const size=512, rng=random(544)
  const height=new Float32Array(size*size),fold=new Float32Array(size*size)
  const pixels=new Uint8Array(size*size*4)
  for(let n=4;n<=256;n*=2){
    const values=Float32Array.from({length:n*n},()=>rng()-.5)
    const scale=n/size,weight=.43*(4/n)**.74
    for(let j=0;j<size;j++){
      const z=j*scale,b=Math.floor(z),v=smooth(z-b,0,1)
      const row=b*n,next=(b+1)%n*n
      for(let i=0;i<size;i++){
        const x=i*scale,a=Math.floor(x),u=smooth(x-a,0,1)
        const k=j*size+i,c=(a+1)%n
        const f=mix(mix(values[row+a],values[row+c],u),mix(values[next+a],values[next+c],u),v)
        height[k]+=weight*f
        fold[k]+=weight*(1-Math.abs(f)*2.5)
      }
    }
  }
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const k=j*size+i
    const dx=height[j*size+(i+1)%size]-height[j*size+(i+size-1)%size]
    const dy=height[(k+size)%height.length]-height[(k+height.length-size)%height.length]
    pixels[k*4]=clamp(128+height[k]*365,0,255)
    pixels[k*4+1]=clamp(255*fold[k],0,255)
    pixels[k*4+2]=clamp(128+dx*5150,0,255)
    pixels[k*4+3]=clamp(128+dy*5150,0,255)
  }
  const map=new T.DataTexture(pixels,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

const map=field()
export const sample=(coord:T.Node<'vec2'>)=>texture(map,coord)
export const drift=vec2(clock.mul(-.0036),clock.mul(-.0014))
const cloudUV=positionWorld.xz.add(positionWorld.y.negate().add(64).mul(sun.xz.div(sun.y))).mul(.0031).add(drift)
const cloudShadow=smoothstep(.36,.76,sample(cloudUV).r)
export const cloudLight=blend(cloudShadow.mul(-.42).add(1.15),1,smoothstep(54,77,positionWorld.y))

export function windAt(p:T.Node<'vec3'>) {
  const front=p.x.mul(.76).add(p.z.mul(.32)).sub(clock.mul(2.46))
  const pulse=sin(front.mul(.34).add(sin(clock.mul(.61)))).mul(.42).add(.62)
  return sin(front.add(p.y.mul(.48))).add(sin(front.mul(2.53).sub(p.z)).mul(.26)).mul(pulse).add(.27)
}
