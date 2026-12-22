import * as T from 'three/webgpu'
import { attribute, cos, mix, normalWorldGeometry, positionLocal, positionWorld, sin, smoothstep, vec2, vec3, vertexColor } from 'three/tsl'
import R from '@dimforge/rapier3d-compat'
import { paint, random, Shapes, tau, type Point } from './geometry'
import { clock, cloudLight, sample, traveler, windAt } from './weather'
import { avenue, bridge, cottages, ground, path, river } from './terrain'
import { sanctuaries } from './sanctuaries'
import { hamletBuildings } from './hamletBuildings'

const red=0xd9361e, lacquer=0x8f1b22, gold=0xffbc4c, jade=0x18445a, ink=0x242335
const plaster=0xffe5b2, stone=0x66616b

function masonry() {
  const material=new T.MeshPhongNodeMaterial({side:T.DoubleSide,shininess:22})
  const p=positionWorld,tint=vertexColor().rgb
  const wood=smoothstep(.08,.26,tint.r.sub(tint.g))
  const axis=vec2(p.x.add(p.z),p.y)
  const fiber=sample(axis.mul(vec2(.82,.105)))
  const grain=sin(axis.x.mul(101).add(fiber.r.mul(19))).mul(.093).add(fiber.g.mul(.53)).add(.68)
  const rough=sample(p.xz.add(p.y.mul(vec2(.27,.98))).mul(.36))
  const chips=sample(p.xz.sub(p.y).mul(1.87))
  const plaster=rough.g.mul(.47).add(chips.g.mul(.31)).add(.56)
  material.colorNode=tint.mul(mix(plaster,grain,wood)).mul(cloudLight)
  material.specularNode=mix(vec3(.024),vec3(.23,.098,.041),wood)
  return material
}

function tiles() {
  const material=new T.MeshPhongNodeMaterial({side:T.DoubleSide,vertexColors:true,shininess:42})
  const n=normalWorldGeometry,p=positionWorld
  const lateral=n.z.abs().greaterThan(n.x.abs())
  const row=lateral.select(p.z,p.x).mul(4.1)
  const arc=lateral.select(p.x,p.z).mul(22)
  const seams=smoothstep(.04,.14,row.fract()).mul(smoothstep(.87,1,row.fract()).oneMinus())
  const ceramic=sample(p.xz.mul(.23))
  const ridges=cos(arc).mul(.25).add(.91).mul(seams.mul(.36).add(.68))
  material.colorNode=vec3(ridges.mul(ceramic.r.mul(.64).add(.98)))
  material.specularNode=vec3(ridges.pow(4).mul(.46))
  return material
}

export function architecture(scene:T.Scene,world:R.World) {
  sanctuaries(scene,world)
  const work=new Shapes(), lights=new Shapes(),roofs=new Shapes(),windows=new Shapes(),rng=random(7)
  const cloth=new Shapes(),loose:number[]=[]
  const timber=masonry()
  function pennant(x:number,y:number,z:number,w:number,h:number) {
    const point=(side:number,t:number):Point=>[x+w*side,y-h*t,z]
    for(let i=0;i<16;i++){
      const t=i/16,u=(i+1)/16
      cloth.quad(point(-1,t),point(1,t),point(1,u),point(-1,u),i===2 || i===14?gold:red)
      loose.push(t,t,u,u)
    }
    for(let i=0;i<5;i++){
      const a=i*tau/5,dx=w*Math.sin(a)*.39,dy=w*Math.cos(a)*.39
      cloth.lump(x+dx,y-h*.39+dy,z+.024,w*.18,w*.21,.025,gold)
      while(loose.length<cloth.vertices.length/3) loose.push(.39-dy/h)
    }
  }
  function solid(x:number,y:number,z:number,w:number,h:number,d:number) {
    world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z))
  }
  function lantern(x:number,y:number,z:number,s:number) {
    work.rod([x,y,z],[x,y+.55*s,z],.25*s,.25*s,ink)
    lights.rod([x,y+.06*s,z],[x,y+.5*s,z],.273*s,.273*s,0xffc04b)
    for(const h of [.1,.43]) work.rod([x,y+h*s,z],[x,y+(h+.024)*s,z],.284*s,.284*s,lacquer)
    for(let j=0;j<6;j++){
      const u=x+.267*s*Math.cos(j*tau/6),v=z+.267*s*Math.sin(j*tau/6)
      work.rod([u,y,v],[u,y+.55*s,v],s*.019,s*.019,lacquer,4)
    }
    work.rod([x,y+.55*s,z],[x,y+.78*s,z],.41*s,.09*s,jade)
    work.lump(x,y+.78*s,z,.08*s,.13*s,.08*s,gold)
  }
  function gate(x:number,z:number,s:number) {
    const y=ground(x,z)
    for(const a of [-1,1]){
      const u=x+a*3.55*s
      for(const [bottom,top,r,b,c] of [[-1,.4,.74,.58,stone],[.4,1.48,.47,.424,ink],
        [1.48,7.65,.405,.34,red],[1.44,1.55,.46,.46,gold],[6.99,7.44,.42,.49,lacquer]]){
        work.rod([u,y+bottom*s,z],[u,y+top*s,z],r*s,b*s,c,16)
      }
      solid(u,y+3.25*s,z,.86*s,8.5*s,.86*s)
      for(const h of [1.62,5.81,6.54,7.13]) work.rod([u,y+h*s,z],[u,y+(h+.07)*s,z],.43*s,.43*s,gold,16)
      for(let k=-1;k<=1;k++) work.lump(u+k*.14*s,y+6.17*s,z+.39*s,.058*s,.058*s,.058*s,gold)
      lantern(u-a*.77*s,y+4.48*s,z,1.25*s)
      work.rod([u-a*.77*s,y+5.45*s,z],[u-a*.77*s,y+6*s,z],.035*s,.035*s,gold)
    }
    work.box(x,y+6.17*s,z,9.9*s,.44*s,.42*s,red)
    work.box(x,y+6.86*s,z,.84*s,1.39*s,.55*s,lacquer)
    work.box(x,y+6.86*s,z+.29*s,.65*s,1.12*s,.06*s,gold)
    work.box(x,y+6.86*s,z+.34*s,.56*s,1.02*s,.06*s,ink)
    for(let k=0;k<5;k++){
      const a=tau*k/5
      work.lump(x+.13*s*Math.sin(a),y+(6.86+.13*Math.cos(a))*s,z+.39*s,.068*s,.086*s,.03*s,gold)
    }
    for(let i=-12;i<12;i++) {
      const arc=(t:number,h:number,w:number):Point=>[x+t*.49*s,y+(h+.64*(t/12)**4)*s,z+w*s]
      for(const [bottom,top,w,c] of [[7.32,7.89,.4,red],[7.89,7.99,.52,gold],[7.99,8.38,.61,ink]]){
        for(const a of [-w,w]) work.quad(arc(i,bottom,a),arc(i+1,bottom,a),arc(i+1,top,a),arc(i,top,a),c)
        for(const h of [bottom,top]) work.quad(arc(i,h,-w),arc(i+1,h,-w),arc(i+1,h,w),arc(i,h,w),c)
        for(const t of [-12,12]) if(i===t || i+1===t) work.quad(arc(t,bottom,-w),arc(t,top,-w),arc(t,top,w),arc(t,bottom,w),gold)
      }
      const cord=(t:number):Point=>[x+t*.29*s,y+(5.12+.78*(t/12)**2)*s,z+.28*s]
      work.rod(cord(i),cord(i+1),.065*s,.067*s,0xd19341)
      if(i%3===0 && Math.abs(i)<=9) {
        const [u,v,b]=cord(i)
        for(let j=0;j<3;j++){
          const l=u+(.03-j%2*.07)*s, h=v-j*.13*s
          cloth.quad([l,h,b],[l+.146*s,h,b],[l+.083*s,h-.16*s,b],[l-.063*s,h-.16*s,b],plaster)
          loose.push(j*.15,j*.15,(j+1)*.15,(j+1)*.15)
        }
      }
    }
    solid(x,y+7.2*s,z,10*s,2.4*s,.85*s)
  }
  gate(path(27),27,.84)
  gate(-12,-39,.62)
  gate(avenue(-23),-23,1.32)
  gate(avenue(64),64,1.05)
  for(const z of [-76,-111,-133]){
    const cord=(t:number):Point=>[river(z)+t*15,10+t*t*5,z]
    for(let j=-9;j<9;j++){
      work.rod(cord(j/9),cord((j+1)/9),.052,.052,ink,5)
      if(j%2===0){
        const [x,y]=cord(j/9)
        lantern(x,y-1,z,1.32)
      }
    }
  }
  for(const z of [37,29,23,-24,-30]) for(const a of [-1,1]) {
    const x=path(z)+a*2.75,y=ground(x,z)
    work.box(x,y+.15,z,.83,.76,.83,stone,.68)
    work.rod([x,y+.48,z],[x,y+1.25,z],.215,.16,stone)
    work.box(x,y+1.27,z,.72,.18,.72,ink)
    lantern(x,y+1.34,z,1.12)
    solid(x,y+.94,z,.56,2.5,.56)
  }
  const deck=new Shapes()
  for(let z=-20;z<20;z++) {
    const y=bridge(z),h=bridge(z+1)
    deck.quad([3.9,y,z],[3.9,h,z+1],[8.1,h,z+1],[8.1,y,z],paint(0x846e65,0xe6be93,rng()))
    const arch=(v:number)=>.72+3.9*Math.abs(Math.cos((v+20)*Math.PI/10))**5
    deck.quad([3.91,y-arch(z),z],[8.09,y-arch(z),z],[8.09,h-arch(z+1),z+1],[3.91,h-arch(z+1),z+1],stone)
    for(const u of [0,.5]) {
      const v=z+u
      work.rod([3.97,bridge(v)+.008,v],[8.03,bridge(v)+.008,v],.012,.012,0x5d3b38,4)
    }
    for(const a of [-1,1]) {
      const x=6+a*2
      const outer=x+a*.12
      work.rod([outer,y-arch(z),z],[outer,h-arch(z+1),z+1],.22,.22,paint(0x71636b,0xbda58e,(z%3+2)*.2),6)
      work.box(x,y-.092,z+.5,.46,.24,.985,0xcab08d)
      for(const dx of [-.09,.09]) deck.quad([x+dx,y,z],[x+dx,h,z+1],[x+dx,h-arch(z+1),z+1],[x+dx,y-arch(z),z],paint(0x464053,0x8c7772,rng()))
      for(const lift of [.45,.91]) work.rod([x,y+lift,z],[x,h+lift,z+1],.066,.066,red)
      if(z%2===0) {
        work.box(x,y+.53,z,.18,1.18,.18,lacquer)
        work.lump(x,y+1.15,z,.11,.16,.11,gold)
      }
      if(z%10===0) deck.box(x,y/2-1,z,1,y+1,1.45,stone,.75)
    }
  }
  deck.mesh(scene,timber)
  world.createCollider(R.ColliderDesc.trimesh(new Float32Array(deck.vertices),new Uint32Array(deck.indices)))
  for(const x of [4,8]) for(let z=-19;z<20;z+=2) solid(x,bridge(z)+.38,z,.14,1,2)

  // Geschwungene Traufen mit hochgezogenen Ecken und vergoldeten Graten.
  function roof(x:number,y:number,z:number,w:number,h:number) {
    for(let a=0;a<4;a++){
      const dx=Math.round(Math.sin(a*tau/4)),dz=Math.round(Math.cos(a*tau/4))
      const p=(u:number,t:number,lip=0):Point=>{
        const r=w*(1-.81*t)
        return [x+r*(dx+u*dz),y+h*(t*t+.26*u**4*(1-t))+lip,z+r*(dz-u*dx)]
      }
      for(let i=-5;i<5;i++){
        const u=i/5,v=(i+1)/5
        for(let j=0;j<4;j++) roofs.quad(p(u,j/4),p(v,j/4),p(v,(j+1)/4),p(u,(j+1)/4),paint(jade,ink,rng()*.62))
        work.quad(p(u,0),p(v,0),p(v,0,-.19),p(u,0,-.19),gold)
        work.tri(p(u,0,-.19),p(v,0,-.19),[x,y-.2,z],lacquer)
        work.rod(p(u,0,-.116),p(u,.36,-.37),.087,.13,ink,5)
        work.lump(...p(u,0,-.105),.081,.086,.081,gold)
      }
      for(let i=0;i<4;i++) work.rod(p(1,i/4),p(1,(i+1)/4),.086,.066,gold)
      work.rod(p(1,0),p(1,0,.6),.17,.01,gold)
      work.rod(p(1,0,-.14),p(1,0,-.58),.025,.025,gold,5)
      lantern(...p(1,0,-1.07),.69)
    }
  }
  function keep(x:number,z:number,w:number,floors:number) {
    const base=ground(x,z)+w*.6
    const width=w*1.56+1
    for(const a of [-1,1]){
      const u=x+a*width*.39,v=z+width*.5+.34
      work.rod([u-.83,base+.71,v],[u+.83,base+.71,v],.058,.058,gold)
      pennant(u,base+.7,v,.6,4.28)
    }
    work.box(x,base-8,z,width+3,16,width+3,stone,width/(width+3))
    solid(x,base-8,z,width,16,width)
    for(let j=0;j<8;j++){
      const span=width+j*.15
      work.box(x,base-.18-j*.73,z,span+.19,.21,span+.19,0x4b4b60)
      for(const side of [-1,1]) for(let i=0;i<7;i++){
        const u=(i-3)*span/7,d=side*span/2
        const c=paint(0x484459,0x918581,rng())
        work.box(x+u,base-.6-j*.73,z+d,span/7-.034,.611,.28,c)
        work.box(x+d,base-.6-j*.73,z+u,.28,.611,span/7-.034,c)
      }
    }
    let y=base
    for(let f=0;f<floors;f++) {
      const r=w*(1-.115*f),h=1.8+r*.25
      work.box(x,y+h/2,z,r*1.38,h,r*1.38,plaster)
      work.box(x,y+.16,z,r*1.6,.34,r*1.6,lacquer)
      work.box(x,y+h-.31,z,r*1.5,.39,r*1.5,ink)
      for(const a of [-1,1]) for(const front of [true,false]){
        const bar=(u:number,v:number,d:number,length:number,height:number,depth:number,c:number)=>{
          work.box(x+(front?u:a*d),y+v,z+(front?a*d:u),front?length:depth,height,front?depth:length,c)
        }
        for(let i=-3;i<=3;i++){
          const u=i*r*.225
          bar(u,h*.5,r*.697,.16,h,.19,red)
          bar(u,h-.48,r*.735,.27,.17,.29,gold)
          bar(u,.68,r*.789,.082,.88,.084,red)
          if(i===3) continue
          const mid=u+r*.1125,d=r*.695
          const c=(i+f)%3===0?0xff9936:0x533645
          windows.box(x+(front?mid:a*d),y+h*.545,z+(front?a*d:mid),front?r*.14:.064,h*.41,front?.064:r*.14,c)
          bar(mid,h*.545,d+.051,.046,h*.45,.092,ink)
          for(const j of [.33,.54,.75]) bar(mid,h*j,d+.055,r*.145,.051,.083,ink)
        }
        for(const v of [.52,1.02]) bar(0,v,r*.79,r*1.61,.089,.107,lacquer)
        bar(0,1.09,r*.79,r*1.61,.044,.109,gold)
      }
      roof(x,y+h,z,r,r*.64)
      solid(x,y+h*.6,z,r*1.4,h*1.28,r*1.4)
      if(f===floors-1) solid(x,y+h+r*.64-.1,z,r*.42,.2,r*.42)
      y+=h+(f===floors-1?r*.64:.85)
    }
    work.rod([x,y-.35,z],[x,y+3.6,z],.22,.03,gold)
    for(let i=0;i<5;i++) work.lump(x,y+.45*i,z,.58-.088*i,.18,.58-.088*i,gold)
  }
  keep(-17,-48,7.5,5)
  keep(-27,-39,4.6,3)
  keep(-5,-46,4.4,3)
  keep(42,-23,4,4)
  keep(-55,17,3.7,3)
  for(const [x,z,c] of [[-5.7,35,0xbb263c],[9,39.6,0x275270],[-12,50,0x269282],[19,45,0xda6228]]){
    const y=ground(x,z)
    work.box(x,y+.32,z,3,1.04,1.24,ink)
    solid(x,y+.32,z,3,1.04,1.24)
    for(const s of [-1,1]){
      work.box(x+s*1.38,y+1.24,z,.14,2.8,.14,lacquer)
      lantern(x+s*1.35,y+1.73,z+.53,.72)
    }
    work.rod([x-1.93,y+2.46,z+1.12],[x+1.93,y+2.46,z+1.12],.038,.038,ink)
    for(let j=-2;j<=2;j++){
      const u=x+j*.66
      for(let k=0;k<8;k++){
        const v=y+2.43-k*.078
        cloth.quad([u-.31,v,z+1.12],[u+.31,v,z+1.12],[u+.31,v-.078,z+1.12],[u-.31,v-.078,z+1.12],k===6?gold:c)
        loose.push(k*.069,k*.069,(k+1)*.069,(k+1)*.069)
      }
    }
    for(let i=-4;i<=4;i++){
      const u=x+i*.4
      for(const s of [-1,1]){
        work.quad([u-.2,y+2.86,z],[u+.2,y+2.86,z],[u+.2,y+2.33,z+s],[u-.2,y+2.33,z+s],i%2?plaster:c)
        work.box(u,y+2.21,z+s,.4,.25,.045,i%2?plaster:c)
      }
      if(x!==9) for(let j=-1;j<=1;j++) work.lump(u*.75+x*.25,y+.96,z+j*.31,.16,.18,.15,
        [0xe24d26,0xfcb32b,0x91cd42][j+1])
    }
    if(x===9){
      work.box(x,y+1,z,1.4,.36,1.1,stone)
      lights.box(x,y+1.19,z,1.2,.08,.93,0xff6724)
      for(let j=0;j<19;j++) work.lump(x+.96*(rng()-.5),y+1.26,z+.74*(rng()-.5),.13,.1,.16,ink)
      work.box(x+.86,y+2,z,.51,2.64,.67,stone)
      work.box(x+.86,y+3.46,z,.76,.19,.97,ink)
    }
  }
  const anvil=ground(7.6,42)
  work.rod([7.6,anvil-.17,42],[7.6,anvil+.65,42],.4,.33,0x6b3927)
  work.box(7.6,anvil+.8,42,.51,.31,.37,ink,.67)
  work.box(7.6,anvil+1,42,.94,.17,.42,stone)
  solid(7.6,anvil+.47,42,.8,1.15,.7)
  for(const x of [-10,12]){
    const z=49,y=ground(x,z)
    work.rod([x,y-.5,z],[x,y+4,z],.12,.092,ink)
    pennant(x,y+3.81,z,.44,2.26)
  }
  for(let i=0;i<22;i++){
    const cord=(t:number):Point=>[t-10,ground(0,49)+3.8-.9*Math.sin(t*Math.PI/22),49]
    work.rod(cord(i),cord(i+1),.035,.035,ink,4)
    if(i%2){
      const [u,h,v]=cord(i)
      lantern(u,h-.73,v,.94)
    }
  }
  for(const [x,z] of cottages){
    const y=ground(x,z),r=3.1+rng()*1.33
    work.box(x,y-1.68,z,r*1.62,4.2,r*1.49,stone,.92)
    work.box(x,y+1.71,z,r*1.42,2.72,r*1.31,plaster)
    solid(x,y+.42,z,r*1.46,6,r*1.36)
    for(const s of [-1,1]) {
      const face=z+s*r*.662
      for(let i=-2;i<=2;i++) {
        const u=x+i*r*.31
        work.box(u,y+1.65,face,.16,2.89,.18,ink)
        if(i===0) work.box(u,y+1.43,face,1.27,2.19,.22,lacquer)
        else windows.box(u,y+1.82,face,r*.234,1.03,.13,0xf2993e)
      }
      for(const h of [.47,1.28,2.35,2.81]) work.box(x,y+h,face,1.46*r,.12,.18,ink)
    }
    roof(x,y+3.07,z,r,r*.51)
    work.box(x,y+3.02+r*.51,z,r*.45,.19,r*.45,jade)
    solid(x,y+3.02+r*.51,z,r*.45,.19,r*.45)
  }
  for(let i=0;i<15;i++){
    const x=-32+i*2,z=-34,y=ground(x,z)
    if(Math.abs(x-path(z))<3) continue
    work.box(x,y+1,z,2,5,2.5,stone,.95)
    work.box(x,y+3.8,z,1,1.1,2.45,stone)
    solid(x,y+1,z,2,5.7,2.45)
  }
  work.mesh(scene,timber)
  roofs.mesh(scene,tiles())
  // Begehbar sind genau die Ziegel, die man sieht.
  world.createCollider(R.ColliderDesc.trimesh(new Float32Array(roofs.vertices),new Uint32Array(roofs.indices),R.TriMeshFlags.FIX_INTERNAL_EDGES))
  const paper=new T.MeshBasicNodeMaterial({vertexColors:true,side:T.DoubleSide})
  const p=positionWorld
  const lattice=cos(p.y.mul(31)).mul(.12).add(.81).add(sin(p.x.add(p.z).mul(29)).mul(.08))
  paper.colorNode=vec3(lattice.mul(sin(clock.mul(2).add(p.x)).mul(.08).add(1.29)))
  windows.mesh(scene,paper,false)
  const fabric=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true})
  const free=attribute('loose','float')
  const wave=windAt(positionLocal).mul(free)
  fabric.positionNode=positionLocal.add(vec3(wave.mul(.43),free.mul(.11),wave.mul(.37).add(free.mul(.36))))
  cloth.mesh(scene,fabric).geometry.setAttribute('loose',new T.Float32BufferAttribute(loose,1))
  const candle=new T.MeshLambertNodeMaterial({vertexColors:true,side:T.DoubleSide})
  const nearby=positionWorld.sub(traveler).length().div(8).oneMinus().saturate()
  const pulse=sin(clock.mul(4).add(positionWorld.x)).mul(.09)
  const rib=cos(p.y.mul(111)).mul(.085).add(.92)
  candle.emissiveNode=vec3(1,.285,.053).mul(nearby.add(.86).add(pulse)).mul(rib)
  lights.mesh(scene,candle,false)
  hamletBuildings(scene,world,{timber,paper,fabric})
}
