import * as T from 'three/webgpu'
import { length, positionGeometry, smoothstep, vec3 } from 'three/tsl'
import { away } from '../acoustics'
import { damp } from '../fauna/kinds'
import { clamp, matte, Shapes, tau } from '../geometry'
import { Body, type Land } from './body'
import type { Pixels } from './pixels'
import type { Troupe } from './skin'
import { whirr } from './voice'

// Mini-Clawds: handgroß, mit einem Taketombo auf dem Kopf. Der Bambusrotor trägt sie; der Körper hängt darunter
// und neigt sich in die Flugrichtung. Am Boden hüpfen und picken sie wie Spatzen.

const flat=new T.Matrix4(),spin=new T.Matrix4(),blank=new T.Matrix4().makeScale(0,0,0)
/** Rotoren: Holz und, wenn er schnell dreht, eine hauchdünne Scheibe. */
export function rotors(scene:T.Scene,limit:number) {
  const s=new Shapes(),bamboo=0xe3c27a
  s.rod([0,-.02,0],[0,.15,0],.013,.011,0xb98a45,7)
  s.box(0,.158,0,.05,.045,.05,0xe2503c)
  // Zwei gegensinnig verdrehte Flügel.
  for(const e of [1,-1]) for(let i=0;i<5;i++) {
    const a=.02+i*.062,b=a+.063,w=(x:number)=>.034*(1-.35*(x/.33)**2),h=(x:number)=>.022*(1-.6*x/.33),y=.158
    s.quad([e*a,y+h(a),e*-w(a)],[e*a,y-h(a),e*w(a)],[e*b,y-h(b),e*w(b)],[e*b,y+h(b),e*-w(b)],i===4?0xe2503c:bamboo)
    s.quad([e*a,y+h(a)-.007,e*-w(a)],[e*b,y+h(b)-.007,e*-w(b)],[e*b,y-h(b)-.007,e*w(b)],[e*a,y-h(a)-.007,e*w(a)],i===4?0xe2503c:bamboo)
  }
  const wood=new T.InstancedMesh(s.geometry(),matte,limit)
  const haze=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}),r=length(positionGeometry.xz)
  haze.colorNode=vec3(1,.86,.6)
  haze.opacityNode=smoothstep(.33,.3,r).mul(smoothstep(.02,.3,r)).mul(.26)
  const disc=new T.InstancedMesh(new T.CircleGeometry(.33,28).rotateX(-Math.PI/2).translate(0,.16,0),haze,limit)
  for(const m of [wood,disc]) {m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.count=1;m.setMatrixAt(0,blank);scene.add(m)}
  wood.castShadow=true
  disc.layers.set(1)
  let n=0
  return {
    begin(){n=0},
    add(b:Body,angle:number,speed:number) {
      if(n>=limit || b.presence<=.02) return
      const g=b.scale*1.15*b.presence
      flat.copy(b.matrix).setPosition(0,0,0)
      // Nur die Neigung des Körpers, nicht seine Stauchung.
      flat.extractRotation(flat)
      flat.setPosition(b.top.x,b.top.y,b.top.z).multiply(spin.makeScale(g,g,g))
      disc.setMatrixAt(n,speed>9?flat:blank)
      wood.setMatrixAt(n++,flat.multiply(spin.makeRotationY(angle)))
    },
    flush() {
      for(const m of [wood,disc]) {if(!n) m.setMatrixAt(0,blank);m.count=Math.max(1,n);m.instanceMatrix.needsUpdate=true}
    }}
}
export type Rotors=ReturnType<typeof rotors>

type Bird={b:Body,air:boolean,wait:number,sx:number,sz:number,vx:number,vy:number,vz:number,angle:number,power:number,phase:number,ring:number,height:number,bob:number}
export type Site={x:number,z:number}
export type Sky={hero:T.Vector3,speed:number,still:number,flying:boolean,quiet:boolean,open(x:number,z:number):boolean,
  /** Scheitel von Namis Hut. */crown:T.Vector3|null}

/** Ein Schwarm. `sites` nennt Landeplätze um einen Ort. */
export function swarm(size:number,land:Land,pixels:Pixels,seed:number,sites:(x:number,z:number)=>Site|null) {
  const birds:Bird[]=Array.from({length:size},(_,i)=>{
    const b=new Body(land,pixels)
    b.seed=(seed+i*.137)%1;b.scale=.27+.09*((i*.618+seed)%1);b.tone=.96+.1*((i*.37)%1)
    b.presence=0;b.shown=0
    return {b,air:false,wait:0,sx:0,sz:0,vx:0,vy:0,vz:0,angle:i,power:0,phase:i*tau/size,ring:1.1+1.5*((i*.618)%1),height:3.2+1.8*((i*.41)%1),bob:i*1.7}
  })
  // Mittelpunkt des Schwarms und seine Reise zum nächsten Platz.
  const heart=new T.Vector3(),goal=new T.Vector3()
  let placed=false,flying=false,timer=0,hum=0,guest:Bird|null=null,again=4
  function scatter(q:Bird,i:number,open:Sky['open']) {
    for(let k=0;k<8;k++) {
      const a=i*2.4+k*1.9+seed*7,r=.55*Math.sqrt(i+.4)+k*.1
      q.sx=goal.x+Math.sin(a)*r;q.sz=goal.z+Math.cos(a)*r
      if(open(q.sx,q.sz)) return
    }
  }
  function settle(site:Site,open:Sky['open']) {
    goal.set(site.x,0,site.z);heart.copy(goal);placed=true;flying=false;timer=6+Math.random()*10
    birds.forEach((q,i)=>{
      scatter(q,i,open)
      q.b.put(q.sx,land.ground(q.sx,q.sz,1e3),q.sz,Math.random()*tau);q.b.presence=0;q.b.shown=1;q.air=false;q.power=0
    })
  }
  function depart(from:T.Vector3|null,open:Sky['open']) {
    let site:Site|null=null
    for(let i=0;i<10 && !site;i++) {
      const a=from?Math.atan2(heart.x-from.x,heart.z-from.z)+(Math.random()-.5)*2:Math.random()*tau,r=14+Math.random()*18
      const x=heart.x+Math.sin(a)*r,z=heart.z+Math.cos(a)*r
      if(open(x,z) && Math.abs(land.ground(x,z,1e3)-land.ground(x+1,z,1e3))<.5) site={x,z}
    }
    if(!site) site={x:heart.x,z:heart.z}
    goal.set(site.x,0,site.z);flying=true;timer=from?6:9+Math.random()*6
    birds.forEach((q,i)=>{if(q===guest) return;scatter(q,i,open);q.wait=.05+Math.random()*(from?.45:1.6)})
    birds[0].b.say(from?'staunen':'juhu',.7)
  }
  function lift(q:Bird) {
    q.air=true;q.b.do(null);q.b.poke(4);q.vy=2.4;q.b.aloft=true;q.b.grounded=false
    pixels.crumble(q.b.x,q.b.y+.03,q.b.z,2,0xe2cfae,.8,.02,.5,3)
  }
  return {birds,
    get placed(){return placed},heart,
    settle,
    leave(){for(const q of birds) q.b.shown=0},
    update(dt:number,t:number,w:Sky,crew:Troupe,props:Rotors) {
      if(placed && birds.every(q=>!q.b.shown && q.b.presence<=0)) {placed=false;guest=null}
      const far=Math.hypot(heart.x-w.hero.x,heart.z-w.hero.z)
      if(!placed) {
        if(w.quiet) return
        again-=dt
        if(again<=0) {again=3;const s=sites(w.hero.x,w.hero.z);if(s) settle(s,w.open)}
        return
      }
      if(far>95 || w.quiet) this.leave()
      timer-=dt
      if(!flying) {
        const close=birds.some(q=>q!==guest && !q.air && Math.hypot(q.b.x-w.hero.x,q.b.z-w.hero.z)<1.3+w.speed*.42) && w.hero.y-heart.y<9
        if(close && w.speed>1.4) depart(w.hero,w.open)
        else if(timer<0) depart(null,w.open)
      } else {
        const k=1-Math.exp(-dt*.7)
        heart.x+=(goal.x-heart.x)*k;heart.z+=(goal.z-heart.z)*k
        if(timer<0 && birds.every(q=>!q.air || q===guest)) {flying=false;timer=14+Math.random()*22}
      }
      heart.y=damp(heart.y,land.ground(heart.x,heart.z,1e3),1.5,dt)
      // Steht Nami lange still, setzt sich einer auf ihren Hut.
      if(!guest && w.crown && w.still>5 && far<16 && !w.flying && !flying) {
        guest=birds.reduce((m,q)=>Math.hypot(q.b.x-w.hero.x,q.b.z-w.hero.z)<Math.hypot(m.b.x-w.hero.x,m.b.z-w.hero.z)?q:m)
        lift(guest)
      }
      if(guest && (!w.crown || w.speed>1.2 || w.flying)) {const q=guest;guest=null;q.wait=0;scatter(q,1,w.open);if(!q.air) lift(q);q.b.say('juhu',.7);if(!flying) {flying=true;timer=1}}
      let buzz=0
      for(const [i,q] of birds.entries()) {
        const {b}=q,host=q===guest?w.crown:null
        if(flying && !q.air && !host && q.wait>=0 && timer>0) {if((q.wait-=dt)<0) lift(q)}
        if(q.air) {
          // Kreisen um die Mitte; zum Ende hin senkt sich jeder auf seinen eigenen Platz.
          const landing=host || timer<0
          let tx:number,ty:number,tz:number
          if(host) {tx=host.x;tz=host.z;ty=host.y+(Math.hypot(tx-b.x,tz-b.z)>.35?.45:0)}
          else if(landing) {
            const g=land.ground(q.sx,q.sz,1e3),d=Math.hypot(q.sx-b.x,q.sz-b.z)
            tx=q.sx;tz=q.sz;ty=g+Math.min(2.4,Math.max(0,d-.12)*1.1)
          } else {
            const a=q.phase+t*1.15
            tx=heart.x+Math.sin(a)*q.ring*1.5;tz=heart.z+Math.cos(a)*q.ring*1.5;ty=heart.y+q.height+Math.sin(t*1.7+q.bob)*.35
          }
          const k=landing?2.6:1.7,top=landing?3.4:5.2
          let ax=clamp((tx-b.x)*k,-top,top),az=clamp((tz-b.z)*k,-top,top),ay=clamp((ty-b.y)*2.8,landing?-1.7:-2.5,3.4)
          for(const o of birds) {
            if(o===q || !o.air) continue
            const dx=b.x-o.b.x,dy=b.y-o.b.y,dz=b.z-o.b.z,l=dx*dx+dy*dy+dz*dz
            if(l<.3 && l>1e-5) {const f=1.1/Math.sqrt(l);ax+=dx*f;ay+=dy*f*.6;az+=dz*f}
          }
          q.vx=damp(q.vx,ax,3.2,dt);q.vz=damp(q.vz,az,3.2,dt);q.vy=damp(q.vy,ay,4,dt)
          b.x+=q.vx*dt;b.y+=q.vy*dt;b.z+=q.vz*dt
          const v=Math.hypot(q.vx,q.vz)
          if(v>.4) b.aim=Math.atan2(q.vx,q.vz)
          b.tilt=damp(b.tilt,clamp(v*.1,0,.5),5,dt)
          q.power=damp(q.power,30,5,dt);buzz++
          if(host && Math.hypot(tx-b.x,tz-b.z)<.09 && Math.abs(b.y-host.y)<.08) {q.air=false;b.do('sitzen');b.feel('stolz',4);b.say('stolz',.6)}
          else if(landing && !host && b.y<=ty+.05 && Math.hypot(tx-b.x,tz-b.z)<.2) {
            q.air=false;q.wait=0;b.aloft=false;b.tilt=0;b.vx=q.vx*.3;b.vz=q.vz*.3;b.vy=-.8
          }
        } else {
          q.power=damp(q.power,0,1.1,dt)
          if(host) {b.x=host.x;b.y=host.y;b.z=host.z;b.aloft=true;b.tilt=0;if(!b.act) b.do('sitzen');b.aim=b.yaw}
          else if(!b.busy && b.grounded) {
            // Am Boden: hüpfen, umschauen, picken.
            q.bob-=dt
            if(q.bob<0) {
              q.bob=.7+Math.random()*2.6
              const u=Math.random(),home=Math.hypot(b.x-goal.x,b.z-goal.z)>2.4
              if(u<.5 || home) {b.do(null);b.aim=home?Math.atan2(goal.x-b.x,goal.z-b.z):b.yaw+(Math.random()-.5)*2.4;b.leap(.3,Math.sin(b.aim)*.9,Math.cos(b.aim)*.9)}
              else if(u<.7) b.do('nicken');else if(u<.8) b.do('sitzen',2.5);else if(u<.86) {b.do('winken',1);b.say('hallo',.3)} else b.do('umsehen',2.2)
            }
          }
          b.speed=0
        }
        q.angle+=q.power*dt
        b.look=far<14 && i%2===0?w.hero:null
        b.update(dt,t)
        crew.add(b);props.add(b,q.angle,q.power)
      }
      if(buzz && (hum-=dt)<0) {hum=.55;const q=birds[Math.floor(Math.random()*size)];if(away(q.b)<26) whirr(q.b,.5+.5*buzz/size)}
    }}
}
export type Swarm=ReturnType<typeof swarm>
