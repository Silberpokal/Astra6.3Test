import * as T from 'three/webgpu'
import type { Combat, Danger } from './combat'
import { brushes } from './strokes'
import { clamp, smooth, tau } from './geometry'
import { sites } from './sites'

// Übergang: Zauber des alten Bosskampfs. Entfällt zusammen mit duel() in combat.ts.
const {sin,cos,PI}=Math
const gold=new T.Color(0xffc354),pearl=new T.Color(0xfff3cf),coral=new T.Color(0xff5938)
const palettes=sites.map((site,i)=>({
  light:new T.Color(site.color),
  ink:new T.Color([0x119858,0xea2919,0x147ec9,0x5258cf,0xab37e4][i%5]),
  tip:new T.Color([0xe7ff77,0xffd343,0xbaffeb,0xd9ffff,0xffd48b][i%5])
}))
export function duelMagic(scene:T.Scene,battle:Combat) {
  const {state,foe,danger}=battle
  const {pen,stroke,spark,flush,sparks,ribbons}=brushes(scene)
  const fields:Danger[]=[]
  const hit=new T.Vector3(),wound=new T.Vector3()
  let id=-1,phase=1,change=2,release=2,burst=0,flash=0,hurt=0,strike=1,shock=1
  let strength=0,angle=0,hand=1
  let {light,ink,tip}=palettes[0]

  function at(center:{x:number,z:number},a:number,x:number,y:number,z:number) {
    const s=sin(a),c=cos(a)
    pen.set(center.x+c*x+s*z,foe.y+y,center.z-s*x+c*z)
  }
  function star(r:number,c:T.Color) {
    spark(0,r,0,r*.18,c)
    spark(cos(state.facing)*r*.71,0,-sin(state.facing)*r*.71,r*.14,c)
  }

  function returnVoice(p:T.Vector3,u:number) {
    const fade=sin(PI*u)
    for(let i=0;i<5;i++){
      for(let j=0;j<=32;j++){
        const v=j/32,k=smooth(u-.21*(1-v),.09,.95)
        const a=i*tau/5+u*5.6+v*1.8,r=(1-k)*(.68+1.42*fade)
        pen.lerpVectors(foe,p,k)
        pen.x+=cos(a)*r
        pen.z+=sin(a)*r
        pen.y+=2.1-.81*k+sin(PI*k)*2.47+r*.43*sin(a+v)
        stroke(j,.125*v*fade,i%2?light:gold,v*fade)
        if(j===32) star(.37*fade,pearl)
      }
    }
  }

  function mantle(t:number,power:number) {
    const a=state.facing,force=.36+.64*power,hard=phase===2
    for(const s of [-1,1]){
      if(id===4){
        for(let j=0;j<=36;j++){
          const u=j/36,b=s*(t*1.13+power*1.6+u*5.3),r=3.1+.8*power
          at(foe,a,cos(b)*r,2.75+sin(b)*r*.56+s*cos(b)*1.34,sin(b)*1.38)
          stroke(j,(.024+.115*u)*force,j<17?ink:light,u)
          if(j===36 || j===24) star((j===36?.52:.29)*force,tip)
        }
      } else if(id===3){
        for(let i=0;i<5;i++){
          const h=.21+force*(.29+.29*sin(i*.8))
          at(foe,a,s*(1.23+i*.42+power*.5),1.1+i*.57+.14*sin(t*2+i)+power*.69,-i*.42)
          spark(s*h*.4,h,-h*.21,h*.24,i%2?light:ink)
          pen.y+=h
          star(.23*force,tip)
        }
      } else for(let i=0;i<(id===1?3:2);i++){
        const sway=sin(t*2+s+i)
        for(let j=0;j<=20;j++){
          const u=j/20,b=u*5.4+.28*sway
          if(id===0){
            const r=1.22+u*1.28+.67*sin(b+i*PI)
            at(foe,a,s*r,.2+u*(3.08+1.26*power+i*.87)+.22*sin(2*b),.85*cos(b+i*PI))
          }else if(id===1){
            at(foe,a,s*(1+u*(4-i*.45)),2.2+u*(.7-i*.76+2.1*power)+.46*sin(b-t*2)*u,-u*(1+i))
          }else{
            const r=(1.35+.63*power)*(1-u*.71)
            at(foe,a,s*(3.06+r*cos(b+PI)),2.38+.48*sway+i*.78+r*sin(b+PI),1.45*sin(b+i))
          }
          stroke(j,(id===1?.29:.17)*force*sin(PI*u),u<.36?ink:light,.57+.39*power)
          if(id===0 && j%5===4) spark(s*.22,.18,.09,.1*force,tip)
        }
      }
    }
    for(let i=0;i<(hard?42:26);i++){
      const u=(i*.618+t*(id===1?.76:.41))%1,b=i*2.4+t*.64+u
      const r=(3.8-u*1.88)*(1-.32*power),w=(.03+.048*force)*sin(PI*u)
      at(foe,b,0,.34+3.94*(id===3?1-u:u),r)
      spark(w*cos(b),w*(id===1?4:1.7),-w*sin(b),w,hard && i%3===0?gold:i%2?light:tip)
    }
    if(change<1.14){
      const k=change/1.14
      for(let i=0;i<7;i++) for(let j=0;j<=16;j++){
        const u=j/16,b=i*tau/7+3*k+u*1.31
        at(foe,b,0,.23+u*k*7.4,1.76+(1-u)*3*sin(PI*k))
        stroke(j,.23*sin(PI*u),i%2?light:gold,sin(PI*k))
        if(j===16) star(.43*sin(PI*k),gold)
      }
    }
  }

  function roots(d:Danger,charge:number,lift:number,fade:number) {
    const count=d.width>3?13:7
    for(let i=0;i<count;i++){
      const a=i*tau/count,h=(.22+.42*charge+lift*(1.8+.71*sin(i*2.3)))*Math.min(1,d.width*.32)
      for(let j=0;j<=10;j++){
        const u=j/10,r=d.width*(.39+.53*sin(u*2.1))
        at(d,a,.34*sin(u*5+i),.15+h*u*u,r)
        stroke(j,(.105+.17*lift)*(1-u*u),u<.5?ink:light,fade)
        if(j===6 || j===9) spark(.37*cos(a+i),.24*h,-.37*sin(a+i),.105*fade,tip)
      }
    }
  }

  function rain(d:Danger,charge:number,lift:number,fade:number) {
    for(let i=0;i<4;i++){
      const a=i*PI/2+.41
      for(let j=0;j<=10;j++){
        const u=j/10,h=(1-charge*charge)*(6+i*.82)+u*(2.4+lift)
        at(d,a,.42*sin(4*u)*lift,.23+h,d.width*(.43+.41*lift)+h*.29)
        stroke(j,(.22+.21*lift)*(1-u),u<.3?tip:u<.7?light:ink,fade)
        if(!j) spark(.11*sin(a),.31,.11*cos(a),.14*fade,tip)
      }
    }
  }

  function surf(d:Danger,t:number,charge:number,lift:number,fade:number) {
    const tide=d.width>30,count=tide?10:16
    for(let i=0;i<count;i++) for(let j=0;j<=14;j++){
      const u=j/14,a=(i+u*.91)*tau/count+t*(tide?.72:.21)
      const r=d.inner+(tide?.36+1.24*(1-u):.68+.27*sin(PI*u))
      const h=(.18+charge*(tide?.89:.45)+lift*.72)*sin(PI*u)**2
      at(d,a,0,.19+h,r)
      stroke(j,(.11+.22*h)*sin(PI*u),j<6?ink:light,fade)
      if(j===7 || j===9){
        pen.y+=h*.38
        spark(.19*cos(a),h*.24,-.19*sin(a),.076*fade,tip)
      }
    }
  }

  function lane(d:Danger,charge:number,casting:boolean,fade:number) {
    const ice=id===3,progress=casting?0:1-state.burst
    for(const s of [-1,1]) for(let j=0;j<=32;j++){
      const u=j/32,crest=smooth(progress-u,-.09,.12)
      const w=sin(PI*u),h=(.19+.46*charge+1.72*crest)*(.61+.33*sin(j*1.47))
      at(d,d.angle,s*(d.width*.81+.19*sin(u*8)),.21+h*.32,(2*u-1)*d.length)
      stroke(j,w*(.11+.32*crest),u<progress?tip:light,fade)
      if(j%2){
        if(ice) spark(s*.36*cos(d.angle),h,-s*.36*sin(d.angle),(.12+.19*crest)*fade,j%4===1?light:ink)
        else {
          pen.y+=h*.57
          spark(-sin(d.angle)*h*.78,h*.51,-cos(d.angle)*h*.78,.117*fade,tip)
        }
      }
    }
  }

  function constellation(d:Danger,charge:number,lift:number,fade:number) {
    for(const s of [-1,1]) for(let j=0;j<=22;j++){
      const u=j/22,b=u*9-charge*4
      const z=d.length*u*(1-charge*.71+lift*.69)
      at(d,d.angle,s*.41*sin(b),.57+.28*cos(b)+lift*.82,s*z)
      stroke(j,.09+.16*lift,u<.42?tip:light,fade*(1-u))
      if(j%5===2) star((.39+lift*.32)*fade,tip)
    }
  }

  function spray(d:Danger,count:number) {
    const u=release/.63,k=1-(1-u)**2
    for(let i=0;i<count;i++){
      const b=i*2.4,s=i%2?1:-1
      const h=(1.26+.67*cos(i*4))*sin(PI*u)
      if(d.length){
        const stars=fields.length>1
        const z=stars?s*(i*.68+k*4):d.length*(2*i/count-1)
        if(!stars && i/count>1-state.burst) continue
        at(d,d.angle,s*d.width*(.66+.37*k),.32+h,z)
      }else{
        const r=d.inner?d.inner+.65+3*k:d.width*(.54+.47*k)
        at(d,b,.42*sin(b)*k,.46+h*1.44,r)
      }
      const w=.087*(1-u)
      spark(w*cos(b)*2,w*(1-2*u)*(id===1?6:3),w*sin(b)*2,w,i%3?light:tip)
    }
  }

  function spell(t:number) {
    const casting=!!state.cast,areas=casting?danger:fields
    const charge=casting?state.charge:1,lift=casting?0:smooth(release,0,.12)
    const fade=casting?smooth(charge,0,.23):1-smooth(release,.18,.63)
    for(const d of areas){
      if(d.length){
        if(areas.length>1) constellation(d,charge,lift,fade)
        else lane(d,charge,casting,fade)
      }else if(d.inner){
        const wave=d.width<30
        surf(d,t,charge,lift,wave && !casting?smooth(state.burst,0,.15):fade)
      }else if(areas.length>2) rain(d,charge,lift,fade)
      else roots(d,charge,lift,fade)
      if(!casting && release<.63 && (!d.inner || d.width>30)) spray(d,Math.floor(36/areas.length))
    }
  }

  function scatter(center:T.Vector3,u:number,size:number,enemy:boolean) {
    const k=1-(1-u)**3
    for(let i=0;i<(enemy?24:13);i++){
      const b=i*2.4,r=(.53+.37*sin(4*i))*size,vy=.23+.72*sin(i*7)
      const x=r*sin(b),z=r*cos(b),y=size*vy,w=(1-u)*.24
      pen.set(center.x+x*k,center.y+y*k-u*u,center.z+z*k)
      spark(x*w,(y-u)*w,z*w,.065*(1-u),i%3===0?pearl:enemy?gold:coral)
    }
    if(enemy && u<.58){
      for(let j=0;j<=12;j++){
        const v=j/6-1
        at(center,angle,v*size*hand,1.74+v*size*.59+u,size*(.16-.37*v*v))
        stroke(j,.27*(1-v*v),j<7?pearl:gold,1-u/.58)
      }
    }
  }

  return (p:T.Vector3,t:number,dt:number)=>{
    if(state.index<0){
      id=-1
      sparks.visible=ribbons.visible=false
      return
    }
    if(id!==state.index%5){
      id=state.index%5
      ;({light,ink,tip}=palettes[id])
      phase=1
      change=release=strike=shock=2
      burst=flash=hurt=0
    }
    change+=dt;release+=dt;strike+=dt;shock+=dt
    if(phase!==state.phase) {phase=state.phase;change=0}
    // Kopie der Liste, nicht der Flächen: Die Welle wandert noch während
    // der Entladung. Erst danach leert der Kampf die Liste für die Nachglut.
    if(state.burst && !burst){
      release=0
      fields.length=0
      fields.push(...danger)
    }
    if(state.flash>flash){
      strike=0
      strength=clamp(.98+state.damage*.025,1.22,2.5)
      angle=Math.atan2(p.x-foe.x,p.z-foe.z)
      hand=state.combo===2?-1:1
      hit.copy(foe)
      hit.x+=sin(angle)*1.31;hit.z+=cos(angle)*1.31;hit.y+=1.82
    }
    if(state.hurt>hurt) {shock=0;wound.copy(p);wound.y+=1.18}
    burst=state.burst;flash=state.flash;hurt=state.hurt
    sparks.count=0
    if(state.result==='victory') returnVoice(p,state.farewell)
    else {
      mantle(t,Math.max(state.charge,1-smooth(release,0,.53),phase===2?.35:0))
      if(state.cast || burst || release<.63) spell(t)
    }
    if(strike<.39) scatter(hit,strike/.39,strength,true)
    if(shock<.38) scatter(wound,shock/.38,1.46,false)
    flush()
  }
}
