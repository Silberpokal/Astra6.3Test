import * as T from 'three/webgpu'
import { texture, uv } from 'three/tsl'
import { count, has } from '../campaign'
import { skillNames } from '../contracts'
import { random, tau } from '../geometry'
import type { Kit } from './kit'
import { place } from './layout'
import { lacquer, timber } from './materials'
import { Sculpt } from './sculpt'

/** Fähigkeiten, die das Windhaus lehrt, in der Reihenfolge der Geschichte. */
export const taught=[3,1,7,5,8,2,4,10,9,6] as const
const stats=[['power','Kraft','Schläge treffen härter'],['vigor','Ausdauer','mehr Leben'],['focus','Sinn','mehr Kraft für Fähigkeiten']] as const

/** Zwei Holztafeln an der Südwand: links Kerben je Übung, rechts Namensbretter der gelernten Techniken. */
export function boards(k:Kit) {
  const s=k.story.state
  const sheets=[-1,1].map(side=>{
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=640
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    const face=new T.MeshLambertNodeMaterial()
    face.colorNode=texture(map,uv()).rgb
    const at=place('boards',side*3.9,2.05,-.05),group=new T.Group(),frame=new Sculpt()
    group.position.copy(at)
    group.rotation.y=Math.PI
    frame.box(0,0,-.03,2.9,1.86,.05,0x4d3224)
    for(const e of [-1,1]) {frame.box(0,e*.95,.02,3.04,.1,.12,0x3a2430);frame.box(e*1.47,0,.02,.1,1.98,.12,0x3a2430)}
    for(const e of [-1,1]) for(const f of [-1,1]) frame.box(e*1.47,f*.95,.09,.14,.14,.03,0xd8a64e)
    const hooks=new Sculpt()
    for(const e of [-1,1]) hooks.tube(0xcaa053,[[e*1.1,1,.02,.018],[e*.9,1.2,0,.016],[e*.7,1.34,-.02,.016]],6)
    frame.into(group,lacquer);hooks.into(group,timber,false)
    const plate=new T.Mesh(new T.PlaneGeometry(2.84,1.78),face)
    plate.receiveShadow=true
    group.add(plate)
    k.root.add(group)
    return {canvas,map,at}
  })
  function planks(g:CanvasRenderingContext2D,seed:number) {
    const rng=random(seed)
    for(let i=0;i<5;i++) {
      const y=i*128
      g.fillStyle=['#b98a56','#b18250','#bf9160','#ab7c4b','#b78956'][i]
      g.fillRect(0,y,1024,128)
      for(let j=0;j<46;j++) {
        g.strokeStyle=`rgba(${rng()>.5?'80,48,24':'226,184,128'},${.06+rng()*.13})`
        g.lineWidth=.7+rng()*2.2
        const h=y+4+rng()*120
        g.beginPath();g.moveTo(0,h);g.bezierCurveTo(340,h+rng()*12-6,680,h+rng()*12-6,1024,h+rng()*8-4);g.stroke()
      }
      g.fillStyle='rgba(40,22,14,.6)';g.fillRect(0,y+125,1024,3)
    }
  }
  function brush(g:CanvasRenderingContext2D,x0:number,y0:number,x1:number,y1:number,w:number,color:string,seed:number) {
    const rng=random(seed)
    g.fillStyle=color
    const n=26,dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy)
    g.beginPath()
    for(let pass=0;pass<2;pass++) for(let i=0;i<=n;i++) {
      const t=pass?1-i/n:i/n,e=(pass?1:-1)*w*(.55+.5*Math.sin(Math.PI*Math.min(1,t*1.25+.12)))*(.86+rng()*.28)/2
      const x=x0+dx*t-dy/l*e,y=y0+dy*t+dx/l*e
      if(!pass && !i) g.moveTo(x,y);else g.lineTo(x,y)
    }
    g.closePath();g.fill()
  }
  const signs=[
    (g:CanvasRenderingContext2D)=>{brush(g,-30,24,22,-30,14,'#33180f',1);brush(g,-26,-22,30,26,17,'#33180f',2);brush(g,-34,2,34,-2,9,'#33180f',3)},
    (g:CanvasRenderingContext2D)=>{for(let i=0;i<3;i++) {g.beginPath();g.lineWidth=11-i*2;g.strokeStyle='#33180f';g.arc(0,30-i*6,42-i*13,Math.PI*1.12,Math.PI*1.9);g.stroke()}brush(g,0,-40,0,30,12,'#33180f',4)},
    (g:CanvasRenderingContext2D)=>{g.beginPath();g.lineWidth=10;g.strokeStyle='#33180f';for(let i=0;i<60;i++) {const a=i*.17,r=4+i*.62;g.lineTo(r*Math.cos(a),r*Math.sin(a))}g.stroke()}
  ]
  /** `fresh` 0..1 schlägt die neueste Kerbe gerade ein. */
  function left(stat=-1,fresh=1) {
    const {canvas,map}=sheets[0],g=canvas.getContext('2d')!
    planks(g,5)
    stats.forEach(([name,title],row)=>{
      const y=118+row*196
      g.save();g.translate(84,y);signs[row](g);g.restore()
      g.fillStyle='#2b140d';g.font='600 46px Georgia,serif';g.textBaseline='middle'
      g.fillText(title,156,y)
      for(let i=0;i<10;i++) {
        const x=420+i*58,on=i<s[name]
        g.fillStyle='rgba(46,24,14,.32)';g.fillRect(x-4,y-46,8,92)
        if(!on) continue
        const k=row===stat && i===s[name]-1?fresh:1
        // Kerbe: dunkler Grund, helle frische Kante, mit Zinnober ausgelegt.
        brush(g,x-9,y-54,x+8,y-54+108*k,22,'#3a1a10',i*7+row)
        brush(g,x-7,y-50,x+8,y-50+100*k,12,['#c9372c','#2f8a66','#2f6fb0'][row],i*5+row)
        if(k>.98) brush(g,x-13,y-50,x+2,y+46,2.6,'#f0cf96',i*3+row)
      }
    })
    map.needsUpdate=true
  }
  function right(id=-1,turn=1) {
    const {canvas,map}=sheets[1],g=canvas.getContext('2d')!
    planks(g,9)
    taught.forEach((skill,i)=>{
      const x=256+(i%2)*512,y=66+Math.floor(i/2)*127,on=has(s.skills,skill) || skill===id
      const k=skill===id?turn:1,flat=Math.abs(Math.cos(k*Math.PI)),shown=on && k>.5
      g.save();g.translate(x,y);g.scale(Math.max(.03,skill===id?flat:1),1)
      g.fillStyle='rgba(30,14,10,.42)';g.fillRect(-212,-42,436,96)
      g.fillStyle=shown?'#7d2028':'#8f6640';g.fillRect(-220,-48,436,94)
      g.strokeStyle=shown?'#e5b25a':'#6d4a2d';g.lineWidth=5;g.strokeRect(-213,-41,422,80)
      g.beginPath();g.arc(-186,0,7,0,tau);g.fillStyle='#33201a';g.fill()
      g.textAlign='center';g.textBaseline='middle'
      if(shown) {g.fillStyle='#ffeecb';g.font='600 44px Georgia,serif';g.fillText(skillNames[skill],10,1)}
      else {g.strokeStyle='rgba(52,28,16,.5)';g.lineWidth=4;g.beginPath();for(let j=0;j<40;j++) {const a=j*.21,r=2+j*.5;g.lineTo(r*Math.cos(a),r*Math.sin(a))}g.stroke()}
      g.restore()
    })
    map.needsUpdate=true
  }
  left();right()
  let seen=`${s.power},${s.vigor},${s.focus},${s.skills}`
  return {left,right,at:sheets.map(sheet=>sheet.at),stats,
    /** Nach dem Laden oder einem Neustart der Geschichte nachziehen. */
    sync() {
      const now=`${s.power},${s.vigor},${s.focus},${s.skills}`
      if(now===seen) return
      seen=now
      left();right()
    },
    get worn() {return Math.min(1,(s.power+s.vigor+s.focus)/26+count(s.skills)/26)}}
}
