import { Vector3 } from 'three/webgpu'
import { arms, finale, guardians, has, maxLife, type Move, type Save } from './campaign'
import { sites } from './sites'

type Pattern='roots'|'wave'|'dive'|'ember'|'tide'|'frost'|'stars'
const patterns:Pattern[][]=[
  ['roots','wave','roots'],['dive','ember','ember'],['tide','wave','tide'],
  ['frost','frost','wave'],['stars','tide','dive','wave','stars','ember']
]
const enraged:Pattern[][]=[
  ['wave','roots','wave'],['ember','dive','dive'],['roots','tide','wave','tide'],
  ['frost','frost','stars'],['stars','dive','tide','roots','stars','wave']
]
const spells={
  roots:{name:'Wurzelbruch',delay:1.23},
  wave:{name:'Schallwelle',delay:1.07},
  dive:{name:'Glutsturz',delay:.96},
  ember:{name:'Funkenregen',delay:.96},
  tide:{name:'Flut · ins Auge!',delay:1.55},
  frost:{name:'Eisspur',delay:.87},
  stars:{name:'Sternenkreuz',delay:1.12}
}
export type Danger={x:number,z:number,angle:number,width:number,length:number,inner:number}
export function inside(area:Danger,p:Vector3) {
  const x=p.x-area.x,z=p.z-area.z
  if(area.length) {
    const c=Math.cos(area.angle),s=Math.sin(area.angle)
    return Math.abs(x*c-z*s)<area.width && Math.abs(x*s+z*c)<area.length
  }
  const d=Math.hypot(x,z)
  return d>=area.inner && d<=area.width
}

export function combat(s:Save,sound:(tone:number,high?:boolean)=>void) {
  const foe=new Vector3(),origin=new Vector3(),end=new Vector3()
  const danger:Danger[]=[]
  const drill:{moves:readonly Move[],hits:number}={moves:[],hits:0}
  const state={
    index:-1,hp:0,life:maxLife(s),energy:100,move:'' as Move|'',progress:0,combo:0,
    pattern:'roots' as Pattern,finisher:false,link:0,farewell:0,
    cooldown:0,boost:0,hurt:0,flash:0,damage:0,cast:'',charge:0,burst:0,
    facing:0,phase:1,stun:0,outside:0,result:'' as ''|'victory'|'defeat'|'retreat'
  }
  let timer=0,duration=0,sequence=0,rest=0,last:Move|''=''
  let windup=0,impact=0,resolved=false,buffer:Move|undefined
  function practice(moves:readonly Move[]=[]) {
    drill.moves=moves
    drill.hits=0
  }
  function breakChain() {
    buffer=undefined
    last=state.move=''
    state.finisher=false
    state.progress=state.combo=state.link=timer=0
    practice()
  }
  function reset() {
    state.index=-1
    state.result=state.cast=''
    state.charge=state.burst=state.hurt=state.flash=state.stun=state.boost=state.cooldown=0
    state.life=maxLife(s)
    state.energy=100
    state.phase=1
    breakChain()
    sequence=state.outside=state.farewell=0
    danger.length=0
  }
  function begin(index:number,y:number) {
    reset()
    state.index=index
    state.hp=guardians[index].hp
    foe.set(sites[index].x,y,sites[index].z)
    state.facing=0
    rest=1.6
  }
  function use(move:Move) {
    if(state.result) return
    if(state.move && (move!=='roll' || state.progress<.48 || state.move==='roll')) {
      if(state.progress>.57) buffer=move
      return
    }
    if(move==='call' && (!s.training || state.cooldown)) return
    const arm=arms[s.weapon]
    const cost={roll:20,light:10,heavy:23,call:0}[move]
    if(state.energy<cost) return
    state.energy-=cost
    const chain=last==='light' && state.link>0
    state.finisher=move==='heavy' && chain && state.combo===3 && (has(s.mastery,s.weapon) || drill.moves===finale)
    state.combo=move==='light' && chain?state.combo%3+1:1
    duration={roll:.53,light:arm.beat,heavy:arm.beat*1.65,call:.77}[move]
    state.link=duration+.46
    last=move
    impact=duration*(move==='heavy'?.61:.4)
    if(move==='call') state.cooldown=6
    buffer=undefined
    state.move=move
    state.progress=timer=0
    sound(state.finisher?880:move==='call'?660:move==='roll'?180:300)
  }
  function hit(p:Vector3) {
    const arm=arms[s.weapon],call=state.move==='call',heavy=state.move==='heavy'
    if(call && s.training>=3) state.life=Math.min(maxLife(s),state.life+18)
    if(state.index<0 || p.distanceTo(foe)>(call?19:arm.reach+(heavy?.75:0))) return
    if(state.finisher){
      if(s.weapon===0) state.energy=Math.min(100,state.energy+40)
      if(s.weapon===1) state.life=Math.min(maxLife(s),state.life+12)
      if(s.weapon===3) state.cooldown=0
    }
    state.damage=Math.round((call?34:arm.power*(state.finisher?3:heavy?2.15:state.combo===3?1.65:1))*(state.boost?1.7:1))
    state.boost=0
    state.hp=Math.max(0,state.hp-state.damage)
    state.flash=.29
    sound(heavy?88:135,true)
    if(!state.hp) {
      state.result='victory'
      state.cast=''
      state.charge=state.burst=0
      danger.length=0
      buffer=undefined
      sound(988,true)
    } else if(heavy && s.weapon===2 && state.cast && (state.finisher || state.charge<.7) && !state.stun) {
      state.stun=4
      state.cast=''
      state.charge=0
      danger.length=0
      rest=1.34
    }
  }
  function keepInArena(point:Vector3) {
    const site=sites[state.index]
    const dx=point.x-site.x,dz=point.z-site.z
    const radius=Math.hypot(dx,dz)
    if(radius<=18) return
    point.x=site.x+dx*18/radius
    point.z=site.z+dz*18/radius
  }
  function prepare(p:Vector3) {
    const hard=state.phase===2
    const list=(hard?enraged:patterns)[state.index]
    const pattern=state.pattern=list[sequence++%list.length]
    const next=spells[pattern]
    state.cast=next.name
    windup=next.delay*(hard?.81:1)
    state.charge=0
    resolved=false
    origin.copy(foe)
    danger.length=0
    function ring(x:number,z:number,width:number,inner=0) {
      danger.push({x,z,width,inner,angle:0,length:0})
    }
    switch(pattern) {
      case 'roots':
        ring(foe.x,foe.z,hard?6:4.7)
        if(hard) ring(p.x,p.z,2)
        break
      case 'wave': ring(foe.x,foe.z,2.5,1);break
      case 'tide': {
        const offset=hard?4.5:0
        ring(foe.x+offset*Math.sin(state.facing),foe.z+offset*Math.cos(state.facing),48,hard?3.5:5)
        break
      }
      case 'ember':
        ring(p.x,p.z,hard?3.7:2.9)
        for(let j=0;j<(hard?4:2);j++) ring(p.x+Math.cos(j*1.57)*6,p.z+Math.sin(j*1.57)*6,2.5)
        break
      case 'stars':
        for(let j=0;j<(hard?3:2);j++) danger.push({x:p.x,z:p.z,angle:state.facing+j*Math.PI/(hard?3:2),width:1.35,length:30,inner:0})
        break
      case 'dive':case 'frost': {
        const angle=state.facing
        end.set(p.x+Math.sin(angle)*5,foe.y,p.z+Math.cos(angle)*5)
        keepInArena(end)
        danger.push({x:(end.x+foe.x)/2,z:(end.z+foe.z)/2,angle:Math.atan2(end.x-foe.x,end.z-foe.z),
          width:pattern==='dive'?2.5:1.85,length:foe.distanceTo(end)/2+1,inner:0})
        break
      }
    }
    sound(220+state.index*30)
  }
  function boss(dt:number,p:Vector3) {
    const i=state.index,site=sites[i]
    state.outside=Math.hypot(p.x-site.x,p.z-site.z)>24?state.outside+dt:0
    if(state.outside>=2) {state.result='retreat';return}
    if(state.phase===1 && state.hp<=guardians[i].hp/2) {
      state.phase=2
      sequence=0
      sound(110,true)
    }
    if(!state.cast && !state.burst) {
      const dx=p.x-foe.x,dz=p.z-foe.z,d=Math.hypot(dx,dz)
      if(d>.01) state.facing=Math.atan2(dx,dz)
      if(d>1.9) {
        const step=Math.min(d-1.9,dt*(i===3?6:3.6))
        foe.x+=dx/d*step;foe.z+=dz/d*step
        keepInArena(foe)
      }
      rest-=dt
      if(rest<=0) prepare(p)
      return
    }
    const pattern=state.pattern,wave=pattern==='wave',dash=pattern==='dive'||pattern==='frost'
    if(state.cast) {
      state.charge=Math.min(1,state.charge+dt/windup)
      if(state.charge<1) return
      state.cast=''
      state.charge=0
      state.burst=1
      sound(64,true)
    }
    if(wave) {
      danger[0].inner=1+24*(1-state.burst)
      danger[0].width=danger[0].inner+1.5
    }
    if(dash) foe.lerpVectors(origin,end,Math.min(1,1-state.burst+dt/.27))
    const contact=dash?foe.distanceTo(p)<danger[0].width:danger.some(area=>inside(area,p))
    if(!resolved && contact) {
      resolved=true
      if(state.move==='roll' && state.progress>=.04 && state.progress<.78) {
        if(s.training>=2) {
          state.boost=3
          state.energy=Math.min(100,state.energy+35)
          sound(990,true)
        }
      } else {
        state.hurt=.37
        state.life=Math.max(0,state.life-(16+i*3+4*(state.phase-1)))
        if(!state.life) state.result='defeat'
      }
    }
    state.burst=Math.max(0,state.burst-dt/(wave?1.65:dash?.27:.18))
    if(!state.burst) {
      danger.length=0
      rest=(pattern==='frost' && sequence%3===1?.24:1.55)*(state.phase===2?.74:1)
    }
  }
  function tick(dt:number,p:Vector3) {
    if(state.result==='victory') state.farewell=Math.min(1,state.farewell+dt/1.15)
    else if(state.result) return
    for(const field of ['cooldown','boost','hurt','flash','stun','link'] as const) state[field]=Math.max(0,state[field]-dt)
    if(!state.link) drill.hits=0
    if(state.move) {
      const previous=timer
      timer+=dt
      state.progress=Math.min(1,timer/duration)
      if(previous<impact && timer>=impact) {
        if(drill.moves.length){
          if(drill.moves[drill.hits]!==state.move) drill.hits=0
          if(drill.moves[drill.hits]===state.move) drill.hits++
        }
        if(state.move!=='roll') hit(p)
      }
      if(timer>=duration) {
        state.move=''
        state.finisher=false
        if(buffer) {const next=buffer;buffer=undefined;use(next)}
      }
    } else state.energy=Math.min(100,state.energy+dt*32)
    if(state.index>=0 && !state.result) boss(dt,p)
  }
  return {state,foe,danger,drill,practice,breakChain,reset,begin,use,tick}
}
export type Combat=ReturnType<typeof combat>
