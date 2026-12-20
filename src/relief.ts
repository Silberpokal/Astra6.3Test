import * as T from 'three/webgpu'
import * as land from './biomes'
import { edge, ground } from './terrain'
import { relief, reliefMap, sunlight } from './weather'

const {size,cell,data}=relief
const half=T.DataUtils.toHalfFloat
/** Wasserstand der freien Welt, sobald `biomes.ts` ihn liefert. */
const waterAt=(land as {waterAt?:(x:number,z:number)=>number}).waterAt
const dry=-60
const wrap=(n:number)=>((n%size)+size)%size

/**
 * Mitwandernde Höhenkarte im Raster der Geländekacheln. Sie rollt: Ein Feld bleibt an seinem Platz,
 * bis die Reise es durch ein neues ersetzt. Daraus kommen Bergschatten, Seeufer und die Dunsthöhe.
 */
export function reliefs() {
  const heights=new Float32Array(size*size),shade=new Float32Array(size*size),water=new Float32Array(size*size).fill(dry)
  const column=new Int32Array(size*size).fill(1e9),row=new Int32Array(size*size).fill(1e9)
  let ci=1e9,cj=1e9,cursor=0,dirty=false,cast=0,filled=false
  const last=new T.Vector3()
  function read(i:number,j:number) {
    const k=wrap(i)+wrap(j)*size
    if(column[k]===i && row[k]===j) return false
    column[k]=i;row[k]=j
    const x=i*cell,z=j*cell,inside=Math.max(Math.abs(x),Math.abs(z))<=edge
    heights[k]=inside?ground(x,z):land.wildHeight(x,z)
    const level=inside?-Infinity:waterAt?.(x,z)??-Infinity
    water[k]=level>-1e6?level:dry
    return true
  }
  // Reihe für Reihe von der Sonne weg: Jeder Punkt erbt die Schattenkante seines sonnenseitigen Nachbarn.
  function project() {
    const along=Math.abs(sunlight.z),north=sunlight.z<0?-1:1
    const side=sunlight.x/along,fall=sunlight.y/along*cell
    for(let n=0;n<size;n++) {
      const j=cj+north*(size/2-1-n),near=wrap(j)*size,far=wrap(j+north)*size
      for(let i=ci-size/2;i<ci+size/2;i++) {
        const k=wrap(i)+near
        if(!n || i===ci-size/2 || i===ci+size/2-1) {shade[k]=dry;continue}
        const u=i+side,a=Math.floor(u),t=u-a,p=far+wrap(a),q=far+wrap(a+1)
        shade[k]=Math.max(heights[p],shade[p])*(1-t)+Math.max(heights[q],shade[q])*t-fall
      }
    }
    for(let k=0;k<size*size;k++) {
      data[k*4]=half(heights[k])
      data[k*4+1]=half(Math.max(dry,shade[k]))
      data[k*4+2]=half(water[k])
    }
    reliefMap.needsUpdate=true
    last.copy(sunlight)
    dirty=false
  }
  const state={
    /** Mittlere Bodenhöhe der Umgebung, geglättet. */
    ground:10,
    /** Anteil der nahen Felder, über denen Wasser steht, und dessen Höhe. */
    wet:0,level:dry,
    update(x:number,z:number,now:number) {
      const i=Math.round(x/cell),j=Math.round(z/cell)
      const jump=Math.max(Math.abs(i-ci),Math.abs(j-cj))
      if(jump>4) {
        ci=i;cj=j;cursor=0
        if(jump>size/2) filled=false
      }
      // Von innen nach außen nachladen, höchstens drei Millisekunden je Bild. Nur der Programmstart wartet.
      const until=performance.now()+(Number.isFinite(now)?3:1e9),total=size/2
      while(cursor<total && performance.now()<until) {
        const r=cursor++
        for(let k=-r;k<=r;k++) {
          if(k<size/2) {
            dirty=read(ci+k,cj-r)||dirty
            if(r<size/2) dirty=read(ci+k,cj+r)||dirty
            dirty=read(ci-r,cj+k)||dirty
            if(r<size/2) dirty=read(ci+r,cj+k)||dirty
          }
        }
      }
      const done=cursor>=total
      if((dirty && (done || !filled) && now-cast>.35) || last.distanceToSquared(sunlight)>2e-5 && now-cast>.1 || !Number.isFinite(now)) {
        project()
        cast=Number.isFinite(now)?now:0
        if(done) filled=true
        survey()
      }
    }
  }
  function survey() {
    let sum=0,count=0,wet=0,level=0
    for(let v=-40;v<=40;v+=4) for(let u=-40;u<=40;u+=4) {
      const k=wrap(ci+u)+wrap(cj+v)*size
      if(row[k]===1e9) continue
      sum+=heights[k];count++
    }
    // Grenzen zwei Seenlandschaften aneinander, gilt der Wasserstand, der der Reisenden am nächsten liegt.
    let near=1e9
    for(let k=0;k<size*size;k++) if(water[k]>heights[k]) {
      const d=Math.hypot(column[k]-ci,row[k]-cj)
      if(d>120) continue
      wet++
      if(d<near) {near=d;level=water[k]}
    }
    state.ground=count?sum/count:state.ground
    state.wet=wet/(size*size)
    state.level=wet?level:dry
  }
  return state
}
