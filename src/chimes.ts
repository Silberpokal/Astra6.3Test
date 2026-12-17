import * as T from 'three/webgpu'
import { positionLocal, uv, vec3 } from 'three/tsl'
import { matte, Shapes, smooth, tau } from './geometry'
import { traveler, windAt } from './weather'
import { floor, goldfield, gorge, region } from './terrain'
import { count, has, type Campaign } from './campaign'

export const bellSites=[
  {x:6,z:10,h:1.9,name:'Brücke'},
  {x:-12,z:-37,h:1.85,name:'Burghof'},
  {x:42,z:-23,h:24,name:'Ostturm'}
]

export function chimes(scene:T.Scene,story:Campaign,notify:(text:string)=>void) {
  const bell=new Shapes(),silk=new Shapes()
  const gold=0xffbb37
  bell.rod([0,-.2,0],[0,.1,0],.34,.26,gold,20)
  bell.lump(0,.1,0,.29,.24,.29,gold)
  bell.rod([0,-.22,0],[0,-.165,0],.37,.37,0xffefa2,20)
  bell.lump(0,-.24,0,.092,.121,.092,0x4d3239)
  bell.rod([0,-.28,0],[0,-.54,0],.018,.018,gold)
  for(let j=0;j<12;j++){
    const y=-j*.044
    silk.quad([-.114,y,0],[.114,y,0],[.114,y-.044,0],[-.114,y-.044,0],j===8?gold:0xf43125)
  }
  const streamer=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true})
  const wave=windAt(positionLocal.mul(4)).mul(positionLocal.y)
  streamer.positionNode=positionLocal.add(vec3(wave.mul(.32),0,wave.mul(.56)))
  const light=new T.MeshBasicNodeMaterial({color:new T.Color(3,1.37,.22)})
  const halo=new T.TorusGeometry(.89,.017,6,48)
  const ray=new T.CylinderGeometry(.17,.23,13,12,1,true)
  const beam=new T.MeshBasicNodeMaterial({color:0xffdb71,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  beam.opacityNode=uv().y.oneMinus().pow(2).mul(.32)
  const metal=bell.geometry(),paper=silk.geometry()
  const glint=new T.OctahedronGeometry(.086)
  const marks=document.querySelectorAll('#quest i')
  const bells=bellSites.map(({x,z,h},i)=>{
    const root=new T.Group(),body=new T.Mesh(metal,matte),ribbon=new T.Mesh(paper,streamer)
    const circle=new T.Mesh(halo,light.clone()),pillar=new T.Mesh(ray,beam)
    circle.material.transparent=true
    circle.material.depthWrite=false
    ribbon.position.y=-.47
    pillar.position.y=7.34
    body.add(ribbon)
    root.add(body,circle,pillar)
    root.position.set(x,floor(x,z)+h,z)
    scene.add(root)
    if(has(story.state.bells,i)) {
      root.visible=false
      marks[i].classList.add('found')
    }
    for(let k=0;k<4;k++){
      const spark=new T.Mesh(glint,light)
      spark.position.set(Math.cos(k*tau/4)*.89,Math.sin(k*tau/4)*.89,0)
      circle.add(spark)
    }
    return {root,body,circle,ribbon,pillar,mark:marks[i],foundAt:-1}
  })
  // Die Initialisierung des Audiogeräts kann den ersten Laufschritt blockieren.
  const audio=new AudioContext()
  function enable() {
    if(audio.state==='suspended') void audio.resume()
  }
  addEventListener('pointerdown',enable,{once:true})
  addEventListener('keydown',enable,{once:true})
  function ring(frequency:number,delay:number,length=2.5) {
    const osc=audio.createOscillator(),gain=audio.createGain(),start=audio.currentTime+delay
    osc.frequency.value=frequency
    gain.gain.setValueAtTime(.001,start)
    gain.gain.exponentialRampToValueAtTime(.108,start+.012)
    gain.gain.exponentialRampToValueAtTime(.001,start+length)
    osc.connect(gain).connect(audio.destination)
    osc.start(start);osc.stop(start+length+.1)
  }
  const title=document.querySelector('h1')!
  function update(t:number) {
    const p=traveler.value
    const name=Math.max(Math.abs(p.x),Math.abs(p.z))>165?region(p.x,p.z):
      Math.hypot(p.x,p.z-40)<13?'Windpost':p.y>53?'Wolkenmeer':gorge(p.x,p.z)>.4?'Jadeschlucht':goldfield(p.x,p.z)>.4?'Goldtal':
      p.z<-20?'Himmelsburg':p.z<20?'Spiegelsee':'Blütenpass'
    if(title.textContent!==name) title.textContent=name
    for(const [i,b] of bells.entries()) {
      if(!b.root.visible) continue
      if(b.foundAt>=0){
        const fade=smooth(t-b.foundAt,0,.82)
        b.circle.scale.setScalar(1+fade*1.27)
        b.circle.material.opacity=1-fade
        b.circle.rotation.y=fade*Math.PI
        b.body.position.y=.16+fade*1.74
        b.body.scale.setScalar(1-fade)
        b.pillar.scale.setScalar(1-fade)
        b.circle.children.forEach(s=>s.scale.setScalar(1-fade))
        b.root.visible=fade<1
        continue
      }
      const distance=p.distanceTo(b.root.position),near=1-smooth(distance,3,9)
      b.body.position.y=.16+.14*Math.sin(t*2+i)
      b.body.rotation.z=(.16+near*.52)*Math.cos(t*3+i)
      b.circle.rotation.set(0,.52*Math.sin(t*1.7+i),t*.53)
      b.circle.children.forEach((s,j)=>s.scale.setScalar(1+near*.53+.31*Math.sin(4*t+j)))
      b.ribbon.rotation.x=.52*Math.cos(t*4+i)
      if(distance>2.95) continue
      b.foundAt=t
      b.mark.classList.add('found')
      story.bell(i)
      const found=count(story.state.bells)
      notify(`Windglocke ${found} / 3  ·  +1 Erz  +10 Münzen`)
      for(const [j,hz] of [587,740,880,1174,1480].entries()) {
        if(j<found+2) ring(hz,j*.22)
      }
    }
  }
  return {update,tone:(hz:number,high=false)=>ring(hz,0,high?.55:.16)}
}
