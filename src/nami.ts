import * as T from 'three/webgpu'
import { abs, cameraPosition, dot, float, normalWorld, positionGeometry, positionWorld, smoothstep, vec2, vec3, vertexColor } from 'three/tsl'
import { clamp, smooth } from './geometry'
import { sample, sun } from './weather'

/** Namis Oberfläche: matter Stoff mit goldenem Gegenlicht. Der Werkstoff steht im Alphakanal der Punktfarbe, siehe `kind` in tools/models.mjs. */
export function costume() {
  const m=new T.MeshPhongNodeMaterial({side:T.DoubleSide})
  const paint=vertexColor(),base=paint.rgb,code=paint.a.mul(8),p=positionGeometry
  const is=(k:number)=>abs(code.sub(k)).lessThan(.5).select(float(1),float(0))
  const skin=is(1),hair=is(2),eye=is(3),silk=is(4),bare=skin.max(eye)
  const cloth=sample(vec2(p.x.add(p.z),p.y).mul(3.6)).g.mul(.24).add(.89)
  const view=cameraPosition.sub(positionWorld).normalize(),light=dot(normalWorld,sun)
  const rim=dot(view,normalWorld).abs().oneMinus().pow(3)
  m.colorNode=base.mul(cloth.mul(bare.oneMinus()).add(bare))
  m.specularNode=vec3(float(.035).add(silk.mul(.04)).add(hair.mul(.05)).add(eye.mul(.3)))
  m.shininessNode=float(32).add(eye.mul(90))
  // An der Schattengrenze schimmert die Haut warm.
  const warm=vec3(.5,.13,.06).mul(skin).mul(smoothstep(-.45,0,light)).mul(smoothstep(.5,0,light)).mul(.1)
  m.emissiveNode=vec3(1,.59,.21).mul(rim).mul(light.add(.31).saturate()).mul(skin.mul(-.4).add(.83)).mul(eye.oneMinus())
    .add(base.mul(eye.mul(.16).add(.058))).add(warm)
  return m
}

/** Was Nami gerade erlebt, jeweils 0..1. */
export type Feeling={hurt:number,/** Kampf */fierce:number,/** Ein Schlag läuft gerade. */shout:boolean,/** Laufen außer Atem */effort:number,/** Flug */thrill:number,
  /** Freier Fall */fright:number,joy:number,sad:number,speaking:boolean,/** Augen geschlossen halten. */shut:boolean,/** Der Blick geht nach unten, zur Hand. */down:number}

/** Lider, Blick, Brauen und Mund. Alles gleitet, nichts springt. */
export function expression(joint:(name:string)=>T.Object3D) {
  const eyes=joint('Eyes'),iris=joint('Iris'),joys=joint('Joy'),gape=joint('Gape'),lip=joint('Lip')
  const sides=[-1,1].map(s=>{const brow=joint(`Brow${s}`),corner=joint(`Smile${s}`);return {s,brow,corner,browY:brow.position.y,cornerX:corner.position.x,cornerY:corner.position.y}})
  const lipY=lip.position.y
  const now={lid:1,tilt:0,lift:0,smile:0,open:0,happy:0,x:0,y:0}
  let next=0,nextLook=0,closing=-1,lookX=0,lookY=0
  gape.scale.setScalar(.001);joys.visible=false
  return (dt:number,t:number,f:Feeling)=>{
    const ease=(key:keyof typeof now,goal:number,rate:number)=>{now[key]+=(goal-now[key])*(1-Math.exp(-dt*rate))}
    if(t>next || next-t>9) {closing=0;next=t+1.8+Math.random()*3.6}
    if(closing>=0) {closing+=dt/.18;if(closing>=1) closing=-1}
    if(t>nextLook || nextLook-t>9) {
      const calm=1-Math.max(f.fierce,f.thrill)*.7
      lookX=(Math.random()-.5)*.012*calm;lookY=(Math.random()-.5)*.007*calm
      nextLook=t+.8+Math.random()*2.6
    }
    const breath=.5+.5*Math.sin(t*7.5)
    ease('lid',f.shut?.06:(1-.86*f.hurt)*(1-.13*f.fierce)*(1-.16*f.sad)*(1+.07*f.thrill+.12*f.fright),f.hurt>.3?26:12)
    // Brauen: positiv = innen gesenkt, entschlossen; negativ = innen gehoben, besorgt.
    ease('tilt',.3*f.fierce+.1*f.effort-.34*f.sad-.3*f.fright-.12*f.joy+(f.hurt>.2?.22*f.hurt:0),10)
    ease('lift',.007*f.thrill+.01*f.fright+.007*f.joy-.007*f.fierce+(f.speaking?.003*Math.sin(t*3.1):0),10)
    ease('smile',.35+.75*f.joy+.7*f.thrill-.85*f.fierce-.9*f.sad-1.1*f.hurt-.6*f.fright-.15*f.effort,9)
    ease('open',f.speaking?.2+.75*Math.max(0,Math.sin(t*15.3+2.2*Math.sin(t*6.1))):Math.max(f.hurt*.75,f.shout?.7:0,f.fright*.6,f.effort*(.16+.2*breath),f.thrill>.75?.45*f.thrill:0,f.joy*.22),20)
    ease('happy',f.joy>.5 && !f.shut && f.hurt<.2?1:0,11)
    ease('x',f.down>.3?0:lookX,24);ease('y',lookY-.01*f.down,18)
    const blink=closing>=0?Math.sin(Math.PI*closing):0,joyful=now.happy>.55
    eyes.visible=!joyful;joys.visible=joyful
    eyes.scale.y=joyful?.001:Math.max(.06,now.lid*(1-.94*blink)*(1-1.5*Math.min(.6,now.happy)))
    joys.scale.setScalar(joyful?smooth(now.happy,.4,.9)*.25+.75:.001)
    iris.position.set(now.x,now.y,0)
    for(const {s,brow,corner,browY,cornerX,cornerY} of sides) {
      brow.position.y=browY+now.lift-.004*Math.max(0,now.tilt)*3
      brow.rotation.z=s*now.tilt
      corner.position.set(cornerX*(1+.12*now.smile-.22*now.open),cornerY+.0062*now.smile,corner.position.z)
    }
    lip.position.y=lipY-.002*now.smile+.004*now.open
    const wide=now.open>.07
    gape.scale.set(wide?clamp(.62+.4*now.open+.16*now.smile,.001,1.2):.001,wide?.18+.85*smooth(now.open,0,1):.001,wide?1:.001)
  }
}
