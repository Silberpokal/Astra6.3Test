import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { matte, paint, random, Shapes, tau, type Point } from './geometry'
import { hamlets } from './hamlets'
import { ground } from './terrain'
import { traveler } from './weather'

const ink=0x30263a,wood=0x813c29,brass=0xf9b54b,rice=0xffeac1,stone=0x696175
const sides=[-1,1],squareZ=-14
export const artisan={x:3.1,z:-4.6}
export const workpiece={x:artisan.x+.16,z:artisan.z+.66}

/** So viele Dörfer vom Anfang der Liste baut diese Datei; alle weiteren entstehen in landmarks/towns.ts, sobald Nami sich nähert. */
export const early=4

type Materials={timber:T.Material,paper:T.Material,fabric:T.Material}

export function hamletBuildings(scene:T.Scene,world:R.World,{timber,paper,fabric}:Materials) {
  for(const {x:cx,z:cz,kind,color} of hamlets.slice(0,early)){
    const mill=kind==='mill',silk=kind==='silk',bell=kind==='bell',tea=kind==='tea'
    const accent=mill?0xbd4321:silk?0x9a3862:bell?0x295282:0x196151
    const tile=mill?0xcb812f:silk?0x493769:bell?0xe5f9ff:0x268171
    const hull=new Shapes(),roofs=new Shapes(),trim=new Shapes(),glow=new Shapes(),cloth=new Shapes()
    const loose:number[]=[],rng=random(cx+cz)
    const base=(x:number,z:number)=>ground(cx+x,cz+z)
    function solid(x:number,y:number,z:number,w:number,h:number,d:number){
      world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(cx+x,y,cz+z))
    }
    function post(x:number,z:number,top:number,r:number,c=wood){
      const low=base(x,z)-.28
      hull.rod([x,low,z],[x,top,z],r,r*.91,c)
      solid(x,(top+low)/2,z,r*1.9,top-low,r*1.9)
      trim.rod([x,low+.26,z],[x,low+.56,z],r*1.53,r*1.31,ink)
      trim.rod([x,top-.21,z],[x,top-.11,z],r*1.26,r*1.26,brass)
    }
    function lantern(x:number,y:number,z:number,r:number){
      trim.rod([x,y,z],[x,y-r*.62,z],.022,.022,ink,4)
      glow.lump(x,y-r*1.74,z,r,r*1.32,r,0xffad42)
      for(const a of [.65,2.82]) trim.rod([x,y-a*r,z],[x,y-(a+.23)*r,z],r*.64,r*.64,accent)
      trim.rod([x,y-3*r,z],[x,y-3.9*r,z],.026,r*.25,brass,5)
    }
    function banner(x:number,y:number,z:number,w:number,h:number,c:number,side=1){
      const edge=(s:number,k:number):Point=>[x+s*w/2,y-h*k/12,z]
      for(let k=0;k<12;k++){
        cloth.quad(edge(-1,k),edge(1,k),edge(1,k+1),edge(-1,k+1),k===1||k===10?brass:k===9?rice:c)
        loose.push(side*k/12,side*k/12,side*(k+1)/12,side*(k+1)/12)
      }
    }
    // Die Dachflächen bilden zugleich die Landeflächen.
    function canopy(x:number,y:number,z:number,r:number,h:number,n:number,c:number){
      const rim=(i:number,t:number):Point=>{
        const a=(i+.5)*tau/n,d=r*(1-.88*t)
        const curl=(tea||silk)?h*.17*(1-t)*(i%1===0?1:0):0
        return [x+d*Math.sin(a),y+h*t*t+curl,z+d*Math.cos(a)]
      }
      for(let i=0;i<n;i++){
        for(const u of [i,i+.5]){
          for(const t of [0,.5]) roofs.quad(rim(u,t),rim(u+.5,t),rim(u+.5,t+.5),rim(u,t+.5),c)
          const p=rim(u,0),q=rim(u+.5,0)
          roofs.tri([x,y-.16,z],p,q,ink)
          trim.rod(p,q,.095,.095,brass,5)
        }
        for(const t of [0,.5]) trim.rod(rim(i,t),rim(i,t+.5),.058,.058,accent,5)
      }
      roofs.rod([x,y+h-.13,z],[x,y+h+.15,z],r*.16,r*.124,accent,n)
      hull.rod([x,y+h+.15,z],[x,y+h+.84,z],r*.106,.025,brass,n)
    }
    function cottage(x:number,z:number,r:number){
      const y=base(x,z),h=silk?3.9:3.1,top=y+h
      hull.box(x,y-.26,z,2*r+.28,1.43,2*r+.28,stone,.96)
      hull.box(x,y+h/2,z,2*r,h,2*r,bell?0x984e36:rice)
      solid(x,y+(h-1)/2,z,2*r+.16,h+1,2*r+.16)
      for(const s of sides){
        const face=z+s*r
        for(const a of sides){
          hull.box(x+a*r,y+h/2,face,.19,h+.19,.19,ink)
          const u=x+a*r*.63
          glow.box(u,y+1.75,face,r*.44,1.25,.145,0xffac4c)
          trim.box(u,y+1.75,face+s*.092,.062,1.38,.077,wood)
          trim.box(x+s*(r+.12),y+1.74,z+.32*a,.085,1.23,.058,ink)
        }
        trim.box(x+s*r,y+1.74,z,.13,1.37,1.83,ink)
        glow.box(x+s*(r+.079),y+1.74,z,.076,1.17,1.67,0xe38442)
        for(const k of [.46,1.13,2.36,h-.09]){
          trim.box(x,y+k,face,2*r+.19,.127,.21,wood)
          trim.box(x+s*r,y+k,z,.21,.127,2*r+.19,wood)
        }
        hull.box(x,y+1.13,face,1.18,2.25,.24,accent)
        for(const a of sides) trim.box(x+a*.42,y+1.1,face+s*.13,.044,2.16,.07,brass)
        trim.box(x,y+.09,face+s*.28,1.52,.27,.56,stone)
        if(s*z<=0){
          for(const a of sides) banner(x+a*.34,y+2.29,face+s*.2,.65,.7,color,s)
          const u=x+1.58,v=face+s*.35
          if(bell){
            trim.rod([u,top,v],[u,top-.42,v],.036,.036,wood)
            trim.rod([u,top-.67,v],[u,top-.31,v],.22,.11,brass)
            banner(u,top-.67,v,.145,.46,color,s)
          }else lantern(u,top,v,.25)
        }
      }
      if(bell){
        const w=r+.66,peak=top+r*1.27
        for(const s of sides){
          const u=x+s*w,v=z+s*w
          roofs.quad([x,peak,z-w],[x,peak,z+w],[u,top,z+w],[u,top,z-w],tile)
          roofs.tri([x-w,top,v],[x+w,top,v],[x,peak,v],accent)
          trim.rod([x,peak,v],[x+s*w,top,v],.14,.14,ink)
          trim.rod([x,peak,v],[x-s*w,top,v],.14,.14,ink)
          glow.lump(x,top+.85,v,.38,.38,.095,color)
          for(let i=-4;i<=4;i++) trim.rod([u,top,z+i*w/5],[u,top-.18-rng()*.61,z+i*w/5],.085,0,color,5)
        }
        roofs.box(x,top-.095,z,2*w,.19,2*w,ink)
        hull.box(x+r*.62,peak-.94,z+.6,.54,2.96,.54,wood)
        trim.box(x+r*.62,peak+.55,z+.6,.79,.21,.75,tile)
      }else{
        canopy(x,top,z,r*1.56,silk?3.7:mill?2.35:1.47,8,tile)
        if(tea) canopy(x,top+1.09,z,r*.92,1.33,6,accent)
      }
    }
    const houses=tea?[[-12,-10],[-12,2],[-8,13],[11,11],[14,-8]]:
      silk?[[-10,-13],[10,-13],[-15,1],[14,1],[-8,12],[8,12]]:
      bell?[[-12,-10],[13,-9],[-11,2],[12,3],[-7,13],[7,12]]:
      [[-12,-11],[12,-11],[-14,0],[14,0],[-8,12],[9,12]]
    for(const [x,z] of houses) cottage(x,z,1.94+rng()*.52)

    const z=squareZ,y=base(0,z)
    if(mill){
      roofs.rod([0,y-1,z],[0,y+7.9,z],3.19,2.15,rice,12)
      for(const h of [.45,3,6.65,7.8]){
        const r=3.23-.117*h
        hull.rod([0,y+h,z],[0,y+h+.27,z],r,r,wood,12)
      }
      hull.box(0,y+1.15,z+2.91,1.7,2.4,.52,accent)
      for(let i=0;i<12;i++){
        const a=tau*i/12,dx=Math.sin(a),dz=Math.cos(a)
        trim.rod([dx*3.09,y+.4,z+dz*3.09],[dx*2.2,y+7.89,z+dz*2.2],.092,.096,wood,5)
        glow.rod([dx*2.68,y+4,z+dz*2.68],[dx*2.54,y+5.26,z+dz*2.54],.23,.23,0xff9a2b)
      }
      canopy(0,y+8,z,3.65,2.8,12,accent)
      hull.rod([0,y+6.36,z+1.9],[0,y+6.36,z+3.55],.27,.27,ink)
    }else if(silk){
      // Mondtor mit zwei Sicheln und frei hängenden Stoffbahnen.
      for(const s of sides){
        post(s*4,z,y+8,.25,accent)
        for(let i=0;i<4;i++) banner(s*(3.67-i*.51),y+7.7,z,.49,6.8-i*1.14,i%2?color:0x6263aa)
        for(let i=0;i<25;i++){
          const arc=(j:number,w:number):Point=>{
            const a=j/25*Math.PI*.95-1.28
            return [s*(.28+(4.24-w)*Math.cos(a)),y+7.5+(4.24-w)*Math.sin(a),z+s*.14]
          }
          const width=(k:number)=>.032+.68*Math.sin(Math.PI*k/25)
          roofs.quad(arc(i,0),arc(i+1,0),arc(i+1,width(i+1)),arc(i,width(i)),s<0?color:brass)
        }
      }
      hull.box(0,y+7.82,z,10,.3,.51,ink)
      solid(0,y+7.82,z,10,.3,.51)
      for(let i=-4;i<=4;i++) lantern(i,y+7.69,z+.48,i? .21:.4)
    }else{
      const count=bell?4:8,h=bell?6.9:4.28,r=bell?3.45:4.62
      for(let i=0;i<count;i++){
        const a=(i+.5)*tau/count,u=Math.sin(a)*r,v=z+Math.cos(a)*r
        post(u,v,y+h,.22,accent)
        const b=a+tau/count
        hull.rod([u,y+h-.44,v],[Math.sin(b)*r,y+h-.44,z+Math.cos(b)*r],.21,.21,wood)
        lantern(u*1.16,y+h,z+(v-z)*1.16,.34)
      }
      canopy(0,y+h,z,r*1.39,bell?3.65:1.85,count,tile)
      canopy(0,y+h+(bell?2.04:1.36),z,r*.91,bell?3.35:1.45,count,accent)
      if(bell){
        hull.box(0,y+5.9,z,5.2,.34,.52,wood)
        solid(0,y+5.9,z,5.2,.34,.52)
        solid(0,y+4.52,z,2.12,2.45,2.12)
      }else{
        hull.rod([0,y-.26,z],[0,y+.78,z],.94,1.34,wood,12)
        world.createCollider(R.ColliderDesc.cylinder(.54,1.3).setTranslation(cx,y+.26,cz+z))
        lantern(0,y+4.2,z,.61)
        for(const s of sides){
          hull.box(s*2.17,y+.15,z,.65,.64,2.7,accent)
          solid(s*2.17,y+.15,z,.65,.64,2.7)
        }
      }
    }
    // Ortsübliche Handarbeit an der offenen Marktseite des Platzes.
    const ax=artisan.x,az=artisan.z+.85,ay=base(ax,artisan.z),wz=workpiece.z
    hull.box(ax,ay+.24,az,2.42,1.13,.92,wood)
    solid(ax,ay+.24,az,2.42,1.13,.92)
    trim.box(ax,ay+.76,az,2.52,.1,1,brass)
    banner(ax,ay+.77,az+.5,1.92,.58,accent)
    if(silk){
      for(const s of sides) trim.box(ax+s*.79,ay+1.15,wz,.08,.74,.09,wood)
      for(const h of [.94,1.5]) trim.box(ax,ay+h,wz,1.85,.088,.083,ink)
      for(let i=-9;i<=9;i++) trim.box(ax+.077*i,ay+1.22,wz,.052,.53,.03,i===9?brass:i%3?color:rice)
    }else{
      for(const i of [-1,0,1]){
        const u=workpiece.x+i*.76,v=i?az:wz,r=mill?.31:bell?.23:.163
        trim.rod([u,ay+.81,v],[u,ay+1.1,v],r*(bell?1.35:.74),r,bell?brass:rice)
        trim.rod([u,ay+1.1,v],[u,ay+1.13,v],r,r*.87,tea?accent:mill?color:ink)
      }
      // Lackierter Briefkasten mit dem Siegel der Windpost direkt beim Gastgeber.
      const px=-3.78,pz=-2.96,py=base(px,pz)
      hull.box(px,py+.46,pz,.29,1.28,.29,wood)
      hull.box(px,py+1.3,pz,.98,.98,.78,0xc92921)
      hull.box(px,py+1.9,pz,1.31,.35,1.05,ink,.48)
      solid(px,py+.93,pz,1,2.15,.78)
      trim.box(px,py+1.54,pz+.398,.77,.15,.041,brass)
      trim.box(px,py+1.54,pz+.429,.65,.07,.044,ink)
      trim.box(px,py+1.17,pz+.401,.54,.32,.044,rice)
      for(const s of sides){
        trim.rod([px+s*.255,py+1.31,pz+.424],[px,py+1.14,pz+.43],.017,.017,accent,4)
        trim.rod([px+s*.49,py+1.3,pz],[px+s*.84,py+1.57,pz],.091,.023,brass,5)
      }
      trim.lump(px,py+1.15,pz+.45,.069,.069,.03,accent)
      trim.lump(px,py+2.1,pz,.1,.147,.1,brass)
      if(mill||tea) for(let i=0;i<3;i++){
        const u=ax+1.66+i*.44,v=az-i%2*.66,q=base(u,v)
        if(mill){
          trim.lump(u,q+.43,v,.45,.54,.41,rice)
          trim.rod([u,q+.78,v],[u,q+1,v],.12,.22,rice)
          trim.rod([u,q+.82,v],[u,q+.87,v],.155,.155,wood)
        }else{
          trim.rod([u,q-.08,v],[u,q+.49,v],.27,.38,0xd99446,10)
          for(let j=-2;j<=2;j++) trim.lump(u+j*.083,q+.54,v,.126,.126,.26,j%2?color:accent,j)
        }
      }
    }
    for(const s of sides){
      const x=7.2*s,top=base(x,-6.6)+4.65
      post(x,-6.6,top,.12,ink)
      trim.box(x,top-.12,-6.6,1.98,.09,.12,wood)
      banner(x,top-.15,-6.51,1.06,2.65,accent)
      lantern(x-s*.82,top,-6.6,.27)
      for(let i=-4;i<=4;i++){
        const u=x+i*.53,v=6.9+s*.32*Math.cos(i),h=base(u,v)
        if(tea || mill){
          for(let j=0;j<3;j++){
            const b=v+j*.61,q=base(u,b)
            if(tea){
              trim.lump(u,q+.36,b,.49,.52,.45,paint(0x236e42,color,rng()*.66))
              trim.lump(u+.12,q+.78,b,.109,.093,.103,i%3?rice:0xff8e9e)
            }else for(let k=0;k<5;k++){
              const p=u+rng()*.48-.24,f=b+rng()*.58-.29,g=q+.67+rng()*.38
              trim.rod([p,q-.09,f],[p,g,f],.015,.012,0xbb8422,3)
              cloth.tri([p-.072,g,f],[p+.072,g,f],[p+.09,g+.36,f],color)
              loose.push(0,0,.45)
            }
          }
        }else if(i%2===0){
          trim.rod([u,h-.14,v],[u,h+.52,v],.25,.17,stone)
          lantern(u,h+1.06,v,.16)
        }
      }
    }
    // Die eingelegten Rosetten liegen auf dem gleichen Dreiecksraster wie Rapier.
    for(let i=0;i<32;i++){
      const p=(k:number,r:number):Point=>{
        const a=tau*k/32,x=r*Math.cos(a),z=r*Math.sin(a)
        return [x,base(x,z)+.043,z]
      }
      const r=i%2?1.94:1.75
      trim.quad(p(i,2.21),p(i+.96,2.21),p(i+.96,2.46),p(i,2.46),i%2?accent:rice)
      trim.tri(p(i,2.15),p(i+.94,2.15),p(i+.47,r),i%2?brass:color)
    }
    for(const [dx,dz] of [[0,-9],[-10,0],[10,0],[0,13]]){
      const start=3.08/Math.hypot(dx,dz)
      for(let i=0;i<14;i++){
        const f=start+(1-start)*i/13
        const x=dx*f+rng()*.23,z=dz*f+rng()*.23
        trim.lump(x,base(x,z)+.015,z,dx?.37:.64,.055,dx?.64:.37,paint(0x846959,0xffdda6,rng()*.76))
      }
    }
    world.createCollider(R.ColliderDesc.trimesh(new Float32Array(roofs.vertices),
      new Uint32Array(roofs.indices),R.TriMeshFlags.FIX_INTERNAL_EDGES).setTranslation(cx,0,cz))
    // Zwei Entfernungsstufen: Silhouetten bis zum Nebel, feine Arbeiten nur im Nahbereich.
    function range(limit:number){
      const lod=new T.LOD(),group=new T.Group()
      lod.position.set(cx,0,cz)
      lod.addLevel(group,0).addLevel(new T.Group(),limit,.07)
      scene.add(lod)
      return group
    }
    const far=range(582),near=range(155)
    for(const shape of [hull,roofs,trim,glow,cloth]){
      const mesh=new T.Mesh(shape.geometry(),shape===glow?paper:shape===cloth?fabric:timber)
      if(shape===cloth) mesh.geometry.setAttribute('loose',new T.Float32BufferAttribute(loose,1))
      mesh.castShadow=mesh.receiveShadow=shape!==glow
      const group=shape===trim||shape===cloth?near:far
      group.add(mesh)
    }
  }
}

export function hamletMotion(scene:T.Scene){
  const mechanisms=hamlets.slice(0,early).map(({x,z,kind,color})=>{
    const form=new Shapes()
    const mill=kind==='mill',bell=kind==='bell',tea=kind==='tea'
    const pivot=new T.Vector3(x,ground(x,z+squareZ),z+squareZ)
    if(mill){
      pivot.y+=6.36;pivot.z+=3.52
      for(let i=0;i<4;i++){
        const a=i*tau/4
        const p=(r:number,w:number):Point=>[Math.sin(a)*r+Math.cos(a)*w,Math.cos(a)*r-Math.sin(a)*w,0]
        form.rod(p(0,0),p(4.34,0),.12,.08,wood)
        for(let j=2;j<9;j++){
          const r=j*.48,s=r+.46
          form.quad(p(r,0),p(s,0),p(s,s*.25),p(r,r*.25),j===7?0xc23922:j%2?rice:color)
          form.rod(p(r,-.1),p(r,r*.25),.026,.026,ink,4)
        }
      }
      form.rod([0,0,-.18],[0,0,.39],.54,.37,brass,12)
    }else if(bell){
      pivot.y+=5.84
      form.rod([0,-.36,0],[0,0,0],.15,.15,wood)
      form.rod([0,-2.64,0],[0,-.32,0],1.19,.51,0x35707b,16)
      for(const h of [.42,.83,2.21,2.52]){
        const r=.49+.32*h
        form.rod([0,-h-.13,0],[0,-h,0],r,r,brass,16)
      }
      form.rod([0,-2.68,0],[0,-2.62,0],1.22,1.22,ink,16)
      form.rod([0,-3.37,0],[0,-2.56,0],.08,.08,wood)
      form.lump(0,-3.42,0,.23,.28,.23,brass)
    }else{
      pivot.y+=tea?7.36:7.62
      const count=tea?10:7
      if(tea) form.lump(0,.43,0,.42,.32,.42,brass)
      for(let i=0;i<count;i++){
        const a=i*tau/count,dx=Math.sin(a),dz=Math.cos(a)
        if(tea){
          form.lump(dx*1.13,.29,dz*1.13,.51,.25,.97,i%2?rice:0xff859b,-a)
        }else{
          const h=1+i*.46
          form.rod([0,0,0],[dx*1.56,0,dz*1.56],.034,.034,brass,4)
          form.rod([dx*1.56,0,dz*1.56],[dx*1.56,-h,dz*1.56],.019,.019,wood,4)
          form.lump(dx*1.56,-h,dz*1.56,.29,.44,.29,i%2?color:rice)
          form.rod([dx*1.56,-h-.34,dz*1.56],[dx*1.56,-h-.76,dz*1.56],.04,.1,brass)
        }
      }
    }
    const mesh=new T.Mesh(form.geometry(),matte)
    mesh.position.copy(pivot)
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(mesh)
    return {mesh,mill,bell}
  })
  return (t:number)=>{
    for(const {mesh,mill,bell} of mechanisms){
      mesh.visible=mesh.position.distanceToSquared(traveler.value)<582**2
      if(!mesh.visible) continue
      if(mill) mesh.rotation.z=-.52*t+.17*Math.sin(t*.8)
      else if(bell) mesh.rotation.z=.23*Math.sin(t*1.86)
      else mesh.rotation.y=t*.41+.18*Math.sin(t)
    }
  }
}
