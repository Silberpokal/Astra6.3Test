import * as T from 'three/webgpu'
import { float, mix as blend, positionWorld, sin, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl'
import { clamp, mix, random, smooth } from './geometry'

export const clock=uniform(0)
export const traveler=uniform(new T.Vector3())
export const gust=uniform(1)
/** Windstärke der Geschichte: 0 = Windstille, 1 = normal. Schreibt „geschichte“. */
export const breeze=uniform(1)
/** Richtung zum Himmelslicht. `sky.ts` bewegt sie je nach Biom; `sun` folgt im Shader von selbst. */
export const sunlight=new T.Vector3(-.30,.229,-1).normalize()
export const sun=vec3(uniform(sunlight))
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

/** Wolkenschicht: Bedeckung 0..1, Haufen 0..1 (flach bis getürmt), Unter- und Oberkante in Metern. */
export const deck={cover:uniform(.5),heap:uniform(.8),floor:uniform(135),roof:uniform(215),
  /** Zurückgelegter Weg der Wolken in Metern. Läuft mit `breeze`, bleibt also bei Windstille stehen. */
  path:uniform(new T.Vector2())}

/** Bedeckung an einem Ort der Schicht. Wolken am Himmel und ihre Schatten am Boden lesen dasselbe Feld. */
export function coverage(place:T.Node<'vec2'>) {
  // Das Feld gilt für die ganze Schichtdicke. Feines Rauschen würde darin zu senkrechten Streifen;
  // deshalb nur die weichen Mip-Stufen (Felder ab etwa 20 m), die Ränder franst das 3D-Rauschen aus.
  const q=place.sub(deck.path)
  const broad=sample(q.mul(.00043)).level(float(3)).r
  const local=sample(q.mul(.00171).add(vec2(.37,.11))).level(float(4.4)).r
  const value=broad.mul(.42).add(local.mul(.58))
  const edge=blend(.74,.26,deck.cover)
  return smoothstep(edge.sub(.07),edge.add(.17),value)
}

/** Geländekarte um die Reisende: Höhe und Oberkante des Bergschattens. Gefüllt von `relief.ts`. */
export const relief={size:256,cell:4,data:new Uint16Array(256*256*4)}
export const reliefMap=new T.DataTexture(relief.data,relief.size,relief.size,T.RGBAFormat,T.HalfFloatType)
reliefMap.wrapS=reliefMap.wrapT=T.RepeatWrapping
reliefMap.minFilter=reliefMap.magFilter=T.LinearFilter
/** r Geländehöhe, g Schattenhöhe, b Wasserstand, a Ufernähe. Gültig bis etwa 480 m um `traveler`. */
export const reliefAt=(place:T.Node<'vec2'>)=>texture(reliefMap,place.div(relief.cell).add(.5).div(relief.size))
/** Wie stark Bergrücken das direkte Licht nehmen, 0..1. */
export const shelter=uniform(0)

const height=deck.floor.add(deck.roof.sub(deck.floor).mul(.3))
const above=height.sub(positionWorld.y)
const overhead=coverage(positionWorld.xz.add(sun.xz.div(sun.y.max(.12)).mul(above.max(0))))
const cloudShadow=overhead.mul(smoothstep(0,40,above))
/** Feine Helligkeit der Wolkenschatten für Grundfarben; den größeren Teil trägt das Sonnenlicht selbst. */
export const cloudLight=cloudShadow.mul(-.14).add(1.06)
const edge=smoothstep(380,480,positionWorld.xz.sub(traveler.xz).length())
const ridge=smoothstep(-5,7,positionWorld.y.sub(reliefAt(positionWorld.xz).g))
// Unter geschlossener Decke gibt es keine harten Wolkenschatten; dort steckt die Dämpfung schon in der Lichtstärke.
const bite=blend(.6,.24,smoothstep(.42,.75,deck.cover))
/** Anteil des direkten Sonnenlichts an diesem Punkt nach Bergen und Wolken. */
export const daylight=blend(shelter.oneMinus(),1,ridge.max(edge)).mul(cloudShadow.mul(bite).oneMinus())

export function windAt(p:T.Node<'vec3'>) {
  const front=p.x.mul(.76).add(p.z.mul(.32)).sub(clock.mul(2.46))
  const pulse=sin(front.mul(.34).add(sin(clock.mul(.61)))).mul(.42).add(.62)
  return sin(front.add(p.y.mul(.48))).add(sin(front.mul(2.53).sub(p.z)).mul(.26)).mul(pulse).add(.27).mul(breeze)
}
