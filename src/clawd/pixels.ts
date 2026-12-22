import * as T from 'three/webgpu'
import { normalWorld, vec3 } from 'three/tsl'
import { smooth, tau } from '../geometry'
import { floor } from '../terrain'

// Alles, was Clawds an Zeichen und Krümeln von sich geben, besteht aus kleinen Würfeln: ein Vorrat, ein Zeichenvorgang.

const drawings={
  herz:{color:0xff4766,rows:['.##.##.','#o#####','#######','.#####.','..###..','...#...']},
  note:{color:0xffd873,rows:['..####','..#..#','..#..#','.##.##','###.##','.#..#.']},
  frage:{color:0xfff0d6,rows:['.###.','#...#','...#.','..#..','.....','..#..']},
  ruf:{color:0xffcf4a,rows:['##','##','##','##','..','##']},
  schlaf:{color:0xcfe6ff,rows:['####','..#.','.#..','####']},
  zorn:{color:0xff4632,rows:['.#.#.','##.##','.....','##.##','.#.#.']},
  tropfen:{color:0x83d6ff,rows:['..#..','.###.','.#o#.','.###.']},
  stern:{color:0xffd34a,rows:['..#..','..#..','#####','.###.','.#.#.']},
  glanz:{color:0xfff2b8,rows:['..#..','..#..','##o##','..#..','..#..']},
  wolke:{color:0xf6e9da,rows:['.##..','#####','.###.']}
} as const
export type Sign=keyof typeof drawings

type Bar={x:number,y:number,w:number,light:boolean}
/** Waagerechte Läufe zu Balken zusammenfassen. */
const glyphs=Object.fromEntries(Object.entries(drawings).map(([name,{rows}])=>{
  const bars:Bar[]=[],h=rows.length,w=rows[0].length
  rows.forEach((row,j)=>{
    for(let i=0;i<w;i++) {
      const c=row[i]
      if(c==='.') continue
      let end=i
      while(row[end+1]===c) end++
      bars.push({x:(i+end)/2-(w-1)/2,y:(h-1)/2-j,w:end-i+1,light:c==='o'})
      i=end
    }
  })
  return [name,bars]
})) as Record<Sign,Bar[]>

type Spot={x:number,y:number,z:number}
type Mark={sign:Sign,at:()=>Spot,age:number,life:number,size:number,side:number,seed:number,orbit:number}
type Crumb={x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,age:number,life:number,turn:number,color:T.Color,fall:number}

export function pixels(scene:T.Scene,camera:T.Camera,limit=620) {
  const material=new T.MeshBasicNodeMaterial()
  material.colorNode=vec3(normalWorld.y.mul(.16).add(normalWorld.z.mul(.05)).add(.94))
  const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),material,limit)
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(limit*3),3).setUsage(T.DynamicDrawUsage)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.count=0
  scene.add(mesh)
  const marks:Mark[]=[],crumbs:Crumb[]=[],o=new T.Object3D(),tint=new T.Color(),white=new T.Color(0xffffff)
  const right=new T.Vector3(),up=new T.Vector3(),ahead=new T.Vector3()
  function sign(name:Sign,at:()=>Spot,{life=1.5,size=1,orbit=0}={}) {
    if(marks.length>=34) marks.shift()
    marks.push({sign:name,at,age:0,life,size,side:Math.random()<.5?-1:1,seed:Math.random()*tau,orbit})
  }
  /** Krümel rundum; `up` gibt ihnen Auftrieb. */
  function crumble(x:number,y:number,z:number,n:number,color:T.ColorRepresentation,speed=1.6,size=.032,rise=1.4,fall=9) {
    for(let i=0;i<n;i++) {
      if(crumbs.length>=260) crumbs.shift()
      const a=Math.random()*tau,s=speed*(.35+Math.random()*.9)
      crumbs.push({x,y,z,vx:Math.cos(a)*s,vy:rise*(.4+Math.random()*.9),vz:Math.sin(a)*s,size:size*(.6+Math.random()*.8),age:0,life:.5+Math.random()*.5,
        turn:Math.random()*tau,color:new T.Color(color).multiplyScalar(.85+Math.random()*.3),fall})
    }
  }
  function update(dt:number) {
    let n=0
    const put=(color:T.Color)=>{
      if(n>=limit) return
      o.updateMatrix()
      mesh.setMatrixAt(n,o.matrix)
      mesh.setColorAt(n++,color)
    }
    camera.matrixWorld.extractBasis(right,up,ahead)
    for(let i=marks.length-1;i>=0;i--) {
      const m=marks[i]
      m.age+=dt
      if(m.age>m.life) {marks.splice(i,1);continue}
      const p=m.at(),k=m.age/m.life,a=m.age/.2
      // Aufploppen mit Überschwung, dann schweben und am Ende zusammenschnurren.
      const pop=(a<1?1.25*Math.sin(a*Math.PI*.62)/.93*Math.min(1,a*1.6):1+.25*Math.exp(-(a-1)*2.2)*Math.cos((a-1)*3.4)*.9)*(1-smooth(k,.8,1))
      const s=.034*m.size*Math.max(.01,Math.min(1.35,pop))
      const sway=m.orbit?0:Math.sin(m.age*3.1+m.seed)*.035*m.size
      let cx=p.x+right.x*(m.side*.1*m.size+sway),cy=p.y+.2*m.size+.17*m.size*(m.orbit?.3:k)+up.y*0,cz=p.z+right.z*(m.side*.1*m.size+sway)
      if(m.orbit) {
        const b=m.age*5.4+m.seed
        cx=p.x+Math.cos(b)*m.orbit;cz=p.z+Math.sin(b)*m.orbit;cy=p.y+.09+.03*Math.sin(b*2)
      }
      const roll=(m.orbit?m.age*3:Math.sin(m.age*4.2+m.seed)*.16),c=Math.cos(roll),sn=Math.sin(roll)
      tint.set(drawings[m.sign].color)
      for(const bar of glyphs[m.sign]) {
        const u=(bar.x*c-bar.y*sn)*s,v=(bar.x*sn+bar.y*c)*s
        o.position.set(cx+right.x*u+up.x*v,cy+right.y*u+up.y*v,cz+right.z*u+up.z*v)
        o.quaternion.setFromRotationMatrix(camera.matrixWorld)
        o.rotateZ(roll)
        o.scale.set(s*bar.w*.96,s*.96,s*1.5)
        put(bar.light?white:tint)
      }
    }
    for(let i=crumbs.length-1;i>=0;i--) {
      const c=crumbs[i]
      c.age+=dt
      if(c.age>c.life) {crumbs.splice(i,1);continue}
      c.vy-=c.fall*dt
      c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt
      const ground=floor(c.x,c.z)+c.size*.5
      if(c.y<ground && c.fall>2) {c.y=ground;c.vy=Math.abs(c.vy)*.4;c.vx*=.6;c.vz*=.6}
      o.position.set(c.x,c.y,c.z)
      o.rotation.set(c.turn+c.age*5,c.turn*2+c.age*4,0)
      o.scale.setScalar(c.size*(1-smooth(c.age/c.life,.55,1)))
      put(c.color)
    }
    mesh.count=n
    mesh.visible=n>0
    if(n) {mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true}
  }
  return {sign,crumble,update}
}
export type Pixels=ReturnType<typeof pixels>
