import * as T from 'three/webgpu'
import { cameraPosition, cross, normalGeometry, positionGeometry, positionView, smoothstep, uv, vec3 } from 'three/tsl'

const gold=new T.Color(0xffc354)

// Zwei Stapel für die ganze Arena. Die Mittellinien werden erst im Vertexshader
// quer zum Blick aufgefächert; das Normalenattribut enthält dazu die Tangente.
export function brushes(scene:T.Scene,capacity=544,facets=224) {
  const buffer=(size:number)=>new T.BufferAttribute(new Float32Array(capacity*2*size),size).setUsage(T.DynamicDrawUsage)
  const position=buffer(3),tangent=buffer(3),color=buffer(4),side=buffer(2)
  const index=new T.BufferAttribute(new Uint16Array(capacity*6),1).setUsage(T.DynamicDrawUsage)
  const cloth=new T.BufferGeometry()
  cloth.setAttribute('position',position).setAttribute('normal',tangent)
  cloth.setAttribute('color',color).setAttribute('uv',side).setIndex(index)
  const veil=smoothstep(2,5.6,positionView.z.negate())
  const soft={vertexColors:true,transparent:true,depthWrite:false}
  const silk=new T.MeshBasicNodeMaterial({...soft,side:T.DoubleSide})
  const across=cross(normalGeometry,cameraPosition.sub(positionGeometry))
  silk.positionNode=positionGeometry.add(across.mul(uv().y.div(across.length().max(.001))))
  const edge=uv().x.abs()
  silk.colorNode=vec3(smoothstep(.03,.52,edge).oneMinus().mul(1.6).add(.85))
  silk.opacityNode=veil.mul(smoothstep(.23,1,edge).oneMinus())
  const ribbons=new T.Mesh(cloth,silk)

  const gem=new T.OctahedronGeometry()
  const faces=gem.getAttribute('normal'),tint=new T.Float32BufferAttribute(new Float32Array(faces.count*3),3)
  for(let i=0;i<faces.count;i++){
    const v=1.36+.8*faces.getY(i)+.51*faces.getX(i)
    tint.setXYZ(i,v,v,v)
  }
  gem.setAttribute('color',tint)
  const facet=new T.MeshBasicNodeMaterial(soft)
  facet.opacityNode=veil.mul(.94)
  const sparks=new T.InstancedMesh(gem,facet,facets)
  sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  sparks.setColorAt(0,gold)
  sparks.instanceColor!.setUsage(T.DynamicDrawUsage)
  for(const mesh of [ribbons,sparks]){
    mesh.frustumCulled=mesh.visible=false
    mesh.renderOrder=mesh===ribbons?1:2
    scene.add(mesh)
  }

  const pen=new T.Vector3(),axis=new T.Vector3(),pose=new T.Object3D()
  let n=0,m=0
  function stroke(j:number,r:number,c:T.Color,alpha:number) {
    if(n>=position.count) return
    const {x,y,z}=pen
    for(let k=n;k<n+2;k++){
      position.setXYZ(k,x,y,z)
      color.setXYZW(k,c.r,c.g,c.b,alpha)
      side.setXY(k,k===n?-1:1,k===n?-r:r)
    }
    if(j>0){
      const i=j===1?n-2:n-4
      const dx=x-position.getX(i),dy=y-position.getY(i),dz=z-position.getZ(i)
      for(let k=n-2;k<n+2;k++) tangent.setXYZ(k,dx,dy,dz)
      index.array[m++]=n-2;index.array[m++]=n-1;index.array[m++]=n
      index.array[m++]=n;index.array[m++]=n-1;index.array[m++]=n+1
    }
    n+=2
  }
  function spark(x:number,y:number,z:number,r:number,c:T.Color) {
    if(r<.003 || sparks.count>=sparks.instanceMatrix.count) return
    const length=axis.set(x,y,z).length()
    if(length<.001) return
    pose.position.copy(pen)
    pose.scale.set(r,length,r*.82)
    pose.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,axis.divideScalar(length))
    pose.updateMatrix()
    sparks.setMatrixAt(sparks.count,pose.matrix)
    sparks.setColorAt(sparks.count++,c)
  }
  function flush() {
    ribbons.visible=m>0
    sparks.visible=sparks.count>0
    cloth.setDrawRange(0,m)
    for(const a of [position,tangent,color,side,index]) a.needsUpdate=true
    sparks.instanceMatrix.needsUpdate=sparks.instanceColor!.needsUpdate=true
    n=m=0
  }
  return {pen,stroke,spark,flush,sparks,ribbons}
}

