import * as T from 'three/webgpu'
import { matte, Shapes, smooth, tau, type Point } from './geometry'
import { floor } from './terrain'
import { veil } from './veil'
import { traveler } from './weather'
import { hamlets } from './hamlets'
import { artisan, hamletMotion, workpiece } from './hamletBuildings'

export const villagers = [
  {x:-3,z:38},
  {x:6,z:42},
  {x:7,z:35}
]

function resident(i:number){
  const skin=i===1?0xb46943:0xffbf8f,hair=[0x472337,0x271c29,0x234159][i%3]
  const silk=[0xc82e4d,0x334962,0x1e9789,0x70528b,0xa66439,0x258173,0xd85a2a][i]
  const hem=i===1?0x75412b:silk,gold=0xffbf48
  const torso=new Shapes(),head=new Shapes(),sleeve=new Shapes(),leg=new Shapes()
  torso.rod([0,.56,0],[0,.98,0],.307,.18,hem,10)
  torso.rod([0,.56,0],[0,.6,0],.309,.3,gold,10)
  torso.rod([0,.93,0],[0,1.29,0],.18,.25,silk,10)
  torso.rod([0,1.29,0],[0,1.38,0],.25,.114,0xfff0ca,10)
  torso.rod([0,.91,0],[0,1.03,0],.214,.205,0x3e253b,10)
  torso.box(0,.97,.204,.105,.084,.029,gold)
  torso.rod([-.126,1.33,.163],[.13,1.01,.151],.039,.023,gold)
  head.lump(0,.18,0,.226,.254,.223,skin)
  head.lump(0,.275,-.05,.265,.238,.243,hair)
  head.lump(-.085,.333,.14,.17,.073,.09,hair)
  for(const s of [-1,1]){
    head.lump(s*.08,.198,.187,.026,.039,.021,0x271929)
    head.lump(s*.19,.2,.079,.045,.141,.068,hair)
    head.lump(s*.2,.098,.072,.027,.046,.03,gold)
  }
  head.box(0,.117,.196,.059,.012,.012,0x912836)
  if(i===0||i===5){
    head.lump(0,.49,-.08,.15,.15,.15,hair)
    head.rod([-.235,.46,-.08],[.23,.55,-.08],.016,.031,gold)
    if(i===0){
      torso.box(0,1.1,-.24,.46,.37,.19,0x9c452d)
      for(let j=-1;j<=1;j++) torso.rod([j*.136,1.21,-.24],[j*.136,1.47,-.24],.056,.056,0xffecc3)
    }else for(let j=0;j<5;j++){
      head.lump(.18+.063*Math.sin(j*tau/5),.49+.063*Math.cos(j*tau/5),.035,.048,.048,.048,0xff8299)
    }
  }else if(i===1){
    head.rod([0,.283,0],[0,.36,0],.248,.246,0xdf4836,12)
    head.lump(0,.056,.109,.18,.124,.124,hair)
    torso.box(0,1.15,.21,.273,.31,.054,hem)
  }else if(i===6){
    for(const s of [-1,1]){
      head.lump(.195*s,.419,-.085,.124,.133,.14,hair)
      head.lump(.222*s,.385,.026,.095,.045,.064,gold)
    }
  }else{
    head.rod([0,.36,0],[0,.578,0],.38,.062,i===2?0x27415b:i===3?0x903145:0xeaa34f,12)
    head.rod([0,.362,0],[0,.385,0],.39,.37,gold,12)
  }
  sleeve.rod([0,0,0],[0,-.43,0],.113,.139,silk)
  sleeve.rod([0,-.39,0],[0,-.435,0],.144,.143,gold)
  sleeve.lump(0,-.479,0,.077,.11,.079,skin)
  leg.rod([0,0,0],[0,-.51,0],.105,.082,0x35283e)
  leg.box(0,-.524,.039,.16,.115,.262,0x492737)
  return [torso,head,sleeve,leg].map(model=>model.geometry())
}

function tools(){
  const letter=new Shapes(),mallet=new Shapes(),parcel=new Shapes(),broom=new Shapes()
  const mill=new Shapes(),silk=new Shapes(),bell=new Shapes(),tea=new Shapes(),fan=new Shapes()
  const ink=0x372839,gold=0xffb949,wood=0x924c28,rice=0xffeccc
  letter.box(0,-.61,0,.36,.24,.025,rice)
  for(const s of [-1,1]) letter.rod([.17*s,-.503,.02],[0,-.62,.02],.009,.009,wood,4)
  letter.lump(0,-.62,.025,.04,.04,.019,0xbe2826)
  mallet.rod([0,-.42,0],[0,-1.18,0],.045,.052,wood)
  mallet.box(0,-1.16,0,.26,.29,.45,ink)
  mallet.box(0,-1.16,-.226,.25,.29,.04,gold)
  parcel.box(0,1.05,.39,.55,.43,.4,0xc0833c)
  parcel.box(0,1.05,.39,.078,.45,.42,rice)
  parcel.box(0,1.05,.39,.57,.077,.42,0xdb2e23)
  broom.rod([0,.29,0],[0,-1.17,0],.029,.034,wood,5)
  for(let i=-3;i<=3;i++) broom.rod([0,-1.04,0],[i*.068,-1.47,0],.03,.049,gold,4)
  mill.rod([0,-.34,.36],[0,-.62,-.16],.046,.074,wood)
  silk.box(0,-.65,0,.37,.088,.079,gold)
  bell.lump(0,-.527,0,.11,.12,.14,0x72e6f1)
  tea.lump(0,-.59,-.13,.146,.135,.135,0x4a5f45)
  tea.rod([0,-.58,-.16],[0,-.78,-.054],.061,.036,wood)
  tea.lump(0,-.59,.011,.044,.044,.036,gold)
  const end=(a:number):Point=>[Math.sin(a)*.42,-.5-Math.cos(a)*.42,0]
  for(let i=-4;i<4;i++){
    fan.tri([0,-.479,0],end(i*.29),end((i+1)*.29),i%2?rice:0xd73226)
    fan.rod([0,-.479,0],end(i*.29),.012,.008,gold,4)
  }
  return {letter,mallet,parcel,broom,mill,silk,bell,tea,fan}
}

type Role='post'|'smith'|'school'|'courier'|'child'|'sweep'|'host'|'vendor'|typeof hamlets[number]['kind']
type Person={x:number,z:number,role:Role,look:number,rx?:number,rz?:number}

function inhabitants():Person[]{
  const people:Person[]=[
    {...villagers[0],role:'post',look:0},
    {...villagers[1],role:'smith',look:1},
    {...villagers[2],role:'school',look:2},
    {x:-1,z:47.5,role:'courier',look:3,rx:3.5,rz:1.23},
    {x:8,z:47.6,role:'courier',look:4,rx:3.6,rz:1.18},
    {x:-12,z:38,role:'sweep',look:5},
    {x:1,z:54,role:'child',look:6,rx:2.38,rz:1.75},
    {x:16.5,z:37,role:'child',look:6,rx:2.54,rz:1.27},
    {x:-5.7,z:34,role:'vendor',look:4},
    {x:19,z:44,role:'vendor',look:5},
    {x:-12,z:49,role:'vendor',look:3}
  ]
  for(const {x,z,kind} of hamlets){
    people.push(
      {x:x-2.5,z:z-2.5,role:'host',look:kind==='bell'||kind==='mill'?4:5},
      {x:x+artisan.x,z:z+artisan.z,role:kind,look:kind==='silk'?3:kind==='tea'?5:4},
      {x:x-5.1,z:z-6.1,role:'sweep',look:3},
      {x:x+2,z:z+4.3,role:'courier',look:4,rx:4.6,rz:1.29},
      {x:x-5.8,z:z+1.46,role:'child',look:6,rx:1.49,rz:1.18},
      {x:x+6.8,z:z+.78,role:'child',look:6,rx:1.26,rz:1.32},
      {x:x-.42,z:z-8.1,role:'courier',look:5,rx:3.96,rz:.96}
    )
  }
  return people
}

function workshopAir(scene:T.Scene){
  const haze=new T.MeshLambertNodeMaterial({color:0xffe8cb,transparent:true,depthWrite:false,opacity:.22})
  const steam=new T.InstancedMesh(new T.IcosahedronGeometry(1),haze,12)
  const hot=new T.MeshBasicNodeMaterial({color:new T.Color(4.4,1.65,.23)})
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.028),hot,15)
  for(const mesh of [steam,sparks]){
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.layers.set(1)
    scene.add(mesh)
  }
  const tea=hamlets.find(site=>site.kind==='tea')!
  const kettle=new T.Vector3(tea.x+workpiece.x,floor(tea.x+artisan.x,tea.z+artisan.z)+1.15,tea.z+workpiece.z)
  const chimney=new T.Vector3(9.86,floor(9,39.6)+3.56,39.6)
  const anvil=floor(7.6,42)+1.13
  const puff=new T.Object3D()
  return (t:number)=>{
    const home=chimney.distanceToSquared(traveler.value)<90**2
    const source=home?chimney:kettle,scale=home?1:.24
    steam.visible=home||kettle.distanceToSquared(traveler.value)<38**2
    if(steam.visible){
      for(let i=0;i<steam.count;i++){
        const f=(i/steam.count+t*.36)%1,w=f*scale
        puff.position.copy(source)
        puff.position.x+=w*(2.1*f+.43*Math.sin(3*t+i))
        puff.position.y+=w*4.16
        puff.position.z+=w*.43*Math.cos(t*2+i)
        puff.rotation.set(t+i,i,t*.44)
        puff.scale.setScalar(scale*(.28+f*.71)*smooth(1-f,0,.29))
        puff.updateMatrix()
        steam.setMatrixAt(i,puff.matrix)
      }
      steam.instanceMatrix.needsUpdate=true
    }
    const age=((t*4+Math.PI)%tau)/tau
    sparks.visible=home&&age<.36
    if(sparks.visible){
      for(let i=0;i<sparks.count;i++){
        const speed=1.4+i*.17
        puff.position.set(7.29+age*speed*Math.cos(i*2.4),anvil+age*(speed*2-17*age),41.81+age*speed*Math.sin(i*2.4))
        puff.rotation.set(i,t,i)
        puff.scale.setScalar(1-age/.36)
        puff.updateMatrix()
        sparks.setMatrixAt(i,puff.matrix)
      }
      sparks.instanceMatrix.needsUpdate=true
    }
  }
}

export function village(scene:T.Scene){
  const people=inhabitants(),move=hamletMotion(scene),air=workshopAir(scene)
  const batches:T.InstancedMesh[]=[]
  // Eigenes Material, damit niemand riesig vor der Kamera steht.
  const folk=matte.clone()
  folk.maskNode=veil
  function batch(g:T.BufferGeometry,n:number){
    const mesh=new T.InstancedMesh(g,folk,n)
    mesh.count=0
    mesh.frustumCulled=false
    mesh.castShadow=mesh.receiveShadow=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    batches.push(mesh)
    return mesh
  }
  const models=Array.from({length:7},(_,i)=>{
    const n=people.filter(person=>person.look===i).length
    return resident(i).map((g,k)=>batch(g,k<2?n:n*2))
  })
  const props=tools()
  const carried=new Map<Shapes,T.InstancedMesh>()
  for(const shape of Object.values(props)) carried.set(shape,batch(shape.geometry(),people.length))
  const root=new T.Object3D(),joint=new T.Object3D()
  function attach(mesh:T.InstancedMesh,x:number,y:number,pitch:number,yaw:number,tilt:number){
    joint.position.set(x,y,0)
    joint.rotation.set(pitch,yaw,tilt,'YXZ')
    joint.updateMatrix()
    mesh.setMatrixAt(mesh.count++,joint.matrix.premultiply(root.matrix))
  }
  function hold(shape:Shapes,transform:T.Matrix4){
    const mesh=carried.get(shape)!
    mesh.setMatrixAt(mesh.count++,transform)
  }
  return (t:number)=>{
    move(t)
    air(t)
    const p=traveler.value
    for(const mesh of batches) mesh.count=0
    for(const [i,{x,z,role,look,rx=0,rz=0}] of people.entries()){
      // Yuna, Ren und Sora kommen als Figuren aus der Geschichte.
      if(i<villagers.length) continue
      if((x-p.x)**2+(z-p.z)**2>108**2) continue
      const [body,face,arm,boot]=models[look]
      const child=role==='child',smith=role==='smith',post=role==='post'||role==='host'
      const phase=t*(child?1.14:.43)+i
      const u=x+rx*Math.sin(phase),v=z+rz*Math.cos(phase),y=floor(u,v)
      if(Math.abs(y-p.y)>90) continue
      const near=Math.hypot(u-p.x,v-p.z,y-p.y)<5.8
      const lookAt=Math.atan2(p.x-u,p.z-v)
      const idle=Math.sin(t*2.05+i),swing=Math.cos(t*3.16+i)
      const stride=Math.sin(t*(child?10:5.86)+i)
      const walk=rx?stride*(child?.78:.47):0
      let yaw=0
      if(rx) yaw=Math.atan2(rx*Math.cos(phase),-rz*Math.sin(phase))
      else if(smith) yaw=Math.PI/2
      else if(role==='sweep') yaw=.52*swing
      else if(post||role==='school') yaw=near?lookAt:role==='school'?-1:.77
      const bounce=child?.19*Math.max(0,stride):.069*Math.abs(walk)
      root.position.set(u,y+bounce,v)
      root.scale.setScalar(smith?1.09:child?.74:1)
      root.rotation.set(smith?.078*idle:0,yaw,.033*walk,'YXZ')
      root.updateMatrix()
      body.setMatrixAt(body.count++,root.matrix)
      const glance=near&&!rx?.52*Math.sin(lookAt-yaw):.18*Math.sin(t+i)
      attach(face,0,1.35,(smith||(!post&&!rx&&!near)?.29:0)+.07*idle,glance,.043*idle)
      if(role==='courier') hold(props.parcel,root.matrix)
      for(const s of [-1,1]){
        attach(boot,.104*s,.58,walk*s,0,0)
        let pitch=-walk*s-.19+.08*idle,tilt=s*.19,turn=0
        let prop:Shapes|undefined
        if(role==='courier'){
          pitch=-1.06+.035*idle;tilt=s*.07
        }else if(post){
          if(s===1){
            tilt=near?2.24+.44*Math.sin(4*t+i):.34+.13*idle
          }else if(role==='post'){
            pitch=-.65-.17*idle;tilt=-.62;prop=props.letter
          }else{
            pitch=-1.3;tilt=-.38;turn=.26*swing;prop=props.fan
          }
        }else if(role==='school'){
          pitch=-1.18+.75*Math.sin(t*3.66+s*1.28)
          tilt=s*(.31+.25*idle)
        }else if(smith&&s===1){
          pitch=-1.37-.71*(1+Math.cos(t*4));tilt=.035;prop=props.mallet
        }else if(role==='sweep'&&s===1){
          pitch=-.66;tilt=.18;turn=swing*.83;prop=props.broom
        }else if(role==='vendor'){
          pitch=-1.07+.28*Math.sin(2*t+i+s);tilt=s*.4
        }else if(role==='mill'||role==='bell'||role==='silk'||role==='tea'){
          pitch=-1.21
          tilt=s*.07
          if(s===1){
            prop=props[role]
            tilt=-.11
            if(role==='silk') turn=.72*swing-.24
            else if(role==='mill') pitch-=.37+.27*swing
            else if(role==='bell') turn=.37*swing-.32
            else pitch-=.55+.3*idle
          }
        }
        attach(arm,s*.24,1.26,pitch,turn,tilt)
        if(prop) hold(prop,joint.matrix)
      }
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=true
    }
  }
}
