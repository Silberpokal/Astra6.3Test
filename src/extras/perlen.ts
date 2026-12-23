import * as T from 'three/webgpu'
import { cameraPosition, dot, normalWorld, positionWorld, sin, vec3 } from 'three/tsl'
import { sound } from '../chimes'
import { on, playable, stage } from '../contracts'
import { clamp, random, smooth, tau } from '../geometry'
import { floor } from '../terrain'
import { clock } from '../weather'
import { ledger } from './ledger'
import { plugs, type Extra, type Realm } from './plugs'
import './perlen.css'

// Windperlen: Beute und Währung. Gegner und Lager lassen sie fallen, in der Welt hängen sie in Bögen, die zum
// Hinfliegen einladen. Wer nah genug ist, zieht sie an.

type Pearl={x:number,y:number,z:number,vx:number,vy:number,vz:number,age:number,/** Liegt sie, oder fliegt sie schon zu Nami? */pull:number,worth:number,seed:number}
type Trail={key:string,points:{x:number,y:number,z:number}[]}
const limit=240,cell=104,sight=150,again=900
/** Beute je Art: Schwere geben mehr. */
const loot:Record<string,number>={fetzen:1,pirscher:3,klinge:4,schuetze:4,spucker:3,bohrer:4,wolf:3,manta:4,waechter:6,kroete:5,krebs:7,brocken:8,widder:6,mantis:7}

export function perlen({scene,hero}:Realm):Extra {
  const m=new T.MeshBasicNodeMaterial({fog:true})
  const rim=dot(cameraPosition.sub(positionWorld).normalize(),normalWorld).abs().oneMinus()
  const shimmer=sin(clock.mul(2.3).add(positionWorld.x.add(positionWorld.z).mul(1.7))).mul(.12)
  m.colorNode=vec3(.78,1,.93).mul(rim.pow(2).mul(1.5).add(.72).add(shimmer)).add(vec3(1,.55,.7).mul(rim.oneMinus().pow(5)).mul(.35))
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),m,limit)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.name='Windperlen'
  scene.add(mesh)

  const box=document.createElement('div'),ball=document.createElement('i'),sum=document.createElement('span'),plus=document.createElement('small')
  box.id='pearls'
  box.setAttribute('aria-label','Windperlen')
  box.append(ball,sum,plus)
  document.querySelector('#hud')?.append(box)
  let recent=0,shown=0,streak=0,last=-9
  sum.textContent=String(ledger.pearls)
  on('pearl:change',({n,total})=>{
    recent=shown>0 && Math.sign(recent)===Math.sign(n)?recent+n:n
    shown=1.6
    sum.textContent=String(total)
    plus.textContent=`${recent>0?'+':'−'}${Math.abs(recent)}`
    box.classList.add('on')
  })

  const loose:Pearl[]=[]
  plugs.burst=(x,y,z,n)=>{
    n=Math.round(n)
    // Viele Perlen auf einmal werden wertvoller statt zahlreicher.
    const count=Math.min(n,14)
    for(let i=0;i<count;i++) {
      if(loose.length>=limit-70) {ledger.earn(Math.ceil((n-i)/count));continue}
      const a=i*2.4+Math.random(),s=1.2+Math.random()*2.2
      loose.push({x,y:y+.4,z,vx:Math.sin(a)*s,vy:3.2+Math.random()*2.6,vz:Math.cos(a)*s,age:0,pull:0,
        worth:Math.floor(n/count)+(i<n%count?1:0),seed:Math.random()*tau})
    }
  }
  on('foe:down',({kind,x,y,z})=>plugs.burst(x,y,z,loot[kind]??3))
  on('camp:clear',({count})=>{
    const {x,y,z}=hero.position
    plugs.burst(x,y+1.4,z,6+count*3)
  })

  // ---------- Perlenbögen in der Welt: Ort und Form hängen nur an der Zelle.
  const taken=new Map<string,{mask:number,at:number}>(),trails=new Map<string,Trail|null>()
  function trail(i:number,j:number) {
    const key=`${i}:${j}`
    let t=trails.get(key)
    if(t!==undefined) return t
    if(trails.size>260) trails.clear()
    const rng=random(Math.imul(i,49979687)^Math.imul(j,86028121)^9137)
    rng();rng()
    t=null
    if(rng()<.42) {
      const high=rng()<.55,n=6+Math.floor(rng()*5),yaw=rng()*tau,bend=(rng()-.5)*.34,gap=high?5.5:2.2,arch=high?5:1.4
      let x=(i+.2+rng()*.6)*cell,z=(j+.2+rng()*.6)*cell
      const lift=high?16+rng()*26:1.1,base=floor(x,z),points:Trail['points']=[]
      for(let k=0;k<n;k++) {
        const a=yaw+bend*k,h=Math.sin(k/(n-1)*Math.PI)*arch,y=high?Math.max(base+lift+h,floor(x,z)+7):floor(x,z)+lift+h*.6
        points.push({x,y:Math.max(y,1.2),z})
        x+=Math.sin(a)*gap;z+=Math.cos(a)*gap
      }
      t={key,points}
    }
    trails.set(key,t)
    return t
  }

  const o=new T.Object3D(),chest=new T.Vector3()
  function chime(t:number) {
    // Rasch hintereinander gesammelt klettert die Tonleiter.
    streak=t-last<.7?Math.min(streak+1,11):0
    last=t
    const scale=[0,2,4,7,9]
    sound.bell(880*2**((scale[streak%5]+12*Math.floor(streak/5))/12),.2,.7)
  }
  return {
    update(dt,t,real) {
      if(shown>0 && (shown-=real)<=0) {recent=0;box.classList.remove('on')}
      const p=hero.position,free=playable(),reach=hero.flying?7:2.6
      chest.set(p.x,p.y+1,p.z)
      let n=0
      const put=(x:number,y:number,z:number,size:number)=>{
        if(n>=limit) return
        o.position.set(x,y,z)
        o.scale.setScalar(size)
        o.updateMatrix()
        mesh.setMatrixAt(n++,o.matrix)
      }
      for(let i=loose.length-1;i>=0;i--) {
        const q=loose[i],dx=chest.x-q.x,dy=chest.y-q.y,dz=chest.z-q.z,d=Math.hypot(dx,dy,dz)
        q.age+=dt
        if(q.pull>0 || (free && q.age>.55 && d<reach+2.6) || q.age>9) {
          q.pull+=dt
          // Mitgezogen: jedes Bild ein festes Stück des Wegs, so holt sie auch Momo im Sturzflug ein.
          const k=1-Math.exp(-dt*(4+q.pull*22))
          q.x+=dx*k;q.y+=dy*k;q.z+=dz*k
          if(d<.45 || q.pull>1.2) {loose.splice(i,1);ledger.earn(q.worth);chime(t);continue}
        } else {
          q.vy-=13*dt
          q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt
          const ground=floor(q.x,q.z)+.2
          if(q.y<ground) {q.y=ground;q.vy=Math.abs(q.vy)*.45;q.vx*=.6;q.vz*=.6}
        }
        put(q.x,q.y+(q.pull?0:.05*Math.sin(t*3+q.seed)),q.z,(.11+.025*Math.min(4,q.worth))*Math.min(1,q.age*6))
      }
      if(stage.mode==='free' || stage.mode==='dialogue') {
        const i=Math.floor(p.x/cell),j=Math.floor(p.z/cell)
        for(let v=j-1;v<=j+1;v++) for(let u=i-1;u<=i+1;u++) {
          const line=trail(u,v)
          if(!line) continue
          let done=taken.get(line.key)
          if(done && t-done.at>again) {taken.delete(line.key);done=undefined}
          line.points.forEach((q,k)=>{
            if(done && done.mask>>k&1) return
            const d=Math.hypot(q.x-chest.x,q.y-chest.y,q.z-chest.z)
            if(d>sight) return
            if(free && d<reach) {
              if(!done) taken.set(line.key,done={mask:0,at:t})
              done.mask|=1<<k
              loose.push({...q,vx:0,vy:0,vz:0,age:1,pull:.01,worth:1,seed:0})
              // Ein ganzer Bogen gibt einen kleinen Nachschlag.
              if(done.mask===(1<<line.points.length)-1) {ledger.earn(5);sound.bell(1760,.4,1.6)}
              return
            }
            put(q.x,q.y+.12*Math.sin(t*1.8+k*.7),q.z,.24*(1-smooth(d,sight-35,sight))*clamp(1+d/70,1,2.6))
          })
        }
      }
      mesh.count=n
      mesh.visible=n>0
      if(n) mesh.instanceMatrix.needsUpdate=true
    }
  }
}
