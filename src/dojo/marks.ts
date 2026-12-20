import * as T from 'three/webgpu'
import { float, instancedDynamicBufferAttribute, smoothstep, uv, vec3 } from 'three/tsl'

const capacity=40
/**
 * Zeichen direkt in der Welt statt einer Anzeige: ein Ring zieht sich auf die Trefferstelle zusammen.
 * Jedes Bild neu füllen, dann `flush`. Alle Ringe sind ein Zeichenvorgang.
 */
export function marks(scene:T.Scene) {
  const make=()=>new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  const where=make(),tint=make(),shape=make()
  const at=instancedDynamicBufferAttribute<'vec4'>(where,'vec4'),color=instancedDynamicBufferAttribute<'vec4'>(tint,'vec4')
  const form=instancedDynamicBufferAttribute<'vec4'>(shape,'vec4')
  const material=new T.SpriteNodeMaterial({transparent:true,depthWrite:false,depthTest:false,fog:false})
  material.positionNode=at.xyz
  material.scaleNode=at.w
  const r=uv().sub(.5).length().mul(2)
  const line=smoothstep(form.y,form.y.mul(.35),r.sub(form.x).abs())
  const disc=smoothstep(form.x,form.x.sub(.06),r).mul(form.z)
  const halo=smoothstep(form.y.mul(4),float(0),r.sub(form.x).abs()).mul(.22)
  material.colorNode=color.rgb.mul(vec3(1.35))
  material.opacityNode=line.add(halo).add(disc).saturate().mul(color.a).mul(smoothstep(1,.94,r))
  const sprite=new T.Sprite(material)
  sprite.frustumCulled=sprite.visible=false
  sprite.renderOrder=20
  scene.add(sprite)
  const c=new T.Color()
  let n=0
  return {
    /** `size` in Metern, `radius` 0..1 davon, `fill` deckt die Innenfläche. */
    ring(p:T.Vector3,size:number,radius:number,tone:number,alpha=1,thick=.035,fill=0) {
      if(n>=capacity || alpha<=.01) return
      c.set(tone)
      where.setXYZW(n,p.x,p.y,p.z,size*2)
      tint.setXYZW(n,c.r,c.g,c.b,alpha)
      shape.setXYZW(n++,Math.min(.93,radius),thick,fill,0)
    },
    flush() {
      sprite.visible=n>0
      if(n) {
        sprite.count=n
        where.needsUpdate=tint.needsUpdate=shape.needsUpdate=true
      }
      n=0
    }
  }
}
export type Marks=ReturnType<typeof marks>
