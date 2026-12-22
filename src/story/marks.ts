import * as T from 'three/webgpu'
import { dot, normalWorld, positionGeometry, sin, smoothstep, cameraPosition, positionWorld, vec3, uniform } from 'three/tsl'
import { floor } from '../terrain'
import { clock, sample } from '../weather'
import type { Goal } from './shared'
import { vec2 } from 'three/tsl'

// Zeichen der Geschichte in der Welt: Lichtsäulen über den Zielen und der Splitter, der nach einem Kampf herabsinkt.

const most=6
export function marks(scene:T.Scene) {
  const g=new T.CylinderGeometry(1,1,1,20,1,true).translate(0,.5,0)
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,fog:false})
  const y=positionGeometry.y,facing=dot(cameraPosition.sub(positionWorld).normalize(),normalWorld).abs()
  const streak=sample(vec2(positionGeometry.x.mul(.21).add(positionGeometry.z.mul(.17)),y.mul(.35).sub(clock.mul(.05)))).r
  m.colorNode=vec3(1.25)
  m.opacityNode=facing.pow(1.7).mul(smoothstep(0,.02,y)).mul(y.oneMinus().pow(1.6)).mul(streak.mul(.9).add(.3)).mul(sin(clock.mul(1.7)).mul(.08).add(.42))
  const beams=new T.InstancedMesh(g,m,most)
  beams.instanceMatrix.setUsage(T.DynamicDrawUsage)
  beams.setColorAt(0,new T.Color())
  beams.frustumCulled=false
  beams.name='Ziele'
  beams.count=0
  scene.add(beams)

  const power=uniform(1),glass=new T.MeshBasicNodeMaterial({fog:false})
  const rim=dot(cameraPosition.sub(positionWorld).normalize(),normalWorld).abs().oneMinus()
  glass.colorNode=vec3(.75,1,.9).mul(rim.pow(1.5).mul(2.6).add(.75)).mul(power)
  const crystal=new T.Mesh(new T.OctahedronGeometry(.13).scale(.62,1.7,.62).toNonIndexed(),glass)
  crystal.geometry.computeVertexNormals()
  crystal.visible=false
  crystal.name='Splitter'
  scene.add(crystal)

  const pose=new T.Object3D(),color=new T.Color()
  return {
    crystal,
    /** Splitter an einem Ort zeigen, null = weg. */
    shard(at:T.Vector3|null,shine=1) {
      crystal.visible=!!at
      if(at) crystal.position.copy(at)
      power.value=shine
    },
    update(p:T.Vector3,goals:readonly Goal[],show:boolean,t:number) {
      let n=0
      if(show) for(const goal of goals) {
        if(n>=most || goal.y!==undefined) continue
        const d=Math.hypot(goal.x-p.x,goal.z-p.z)
        if(d<7 || d>2600) continue
        // Weit weg breiter, sonst verschwände die Säule zwischen zwei Bildpunkten.
        const wide=T.MathUtils.clamp(d*.006,.75,9)*Math.min(1,(d-7)/14)
        pose.position.set(goal.x,floor(goal.x,goal.z)-1,goal.z)
        pose.scale.set(wide,Math.min(260,46+d*.32),wide)
        pose.updateMatrix()
        beams.setMatrixAt(n,pose.matrix)
        beams.setColorAt(n++,color.set(goal.color))
      }
      beams.count=n
      if(n) {
        beams.instanceMatrix.needsUpdate=true
        beams.instanceColor!.needsUpdate=true
      }
      if(crystal.visible) {
        crystal.rotation.y=t*1.3
        crystal.rotation.z=.16*Math.sin(t*1.1)
      }
    }
  }
}
export type Marks=ReturnType<typeof marks>
