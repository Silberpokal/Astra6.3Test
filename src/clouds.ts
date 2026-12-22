import * as T from 'three/webgpu'
import { Break, dot, float, floor, Fn, If, interleavedGradientNoise, Loop, mix, passTexture, perspectiveDepthToViewZ, screenCoordinate, smoothstep, texture, texture3D, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { air, farAir } from './atmosphere'
import { random, smooth } from './geometry'
import { clock, coverage, deck, sun } from './weather'

type Float=T.Node<'float'>
type Vec2=T.Node<'vec2'>
type Vec3=T.Node<'vec3'>
type Vec4=T.Node<'vec4'>

/** Periodischer Rauschwürfel: r bauschige Grundform, g feine Bläschen zum Ausfransen der Ränder. */
function billow() {
  const size=matchMedia('(pointer:coarse)').matches?48:64,rng=random(7121)
  const form=new Float32Array(size**3),foam=new Float32Array(size**3)
  // Abstand zum nächsten Zellpunkt; umgedreht ergibt er runde Köpfe mit scharfen Tälern.
  function bubbles(n:number,wide:number,fine:number) {
    const spots=Float32Array.from({length:n*n*n*3},()=>rng()),scale=n/size
    for(let k=0,w=0;w<size;w++) for(let v=0;v<size;v++) for(let u=0;u<size;u++,k++) {
      const x=u*scale,y=v*scale,z=w*scale,i=Math.floor(x),j=Math.floor(y),l=Math.floor(z)
      let best=9
      for(let c=l-1;c<=l+1;c++) for(let b=j-1;b<=j+1;b++) for(let a=i-1;a<=i+1;a++) {
        const s=((((c+n)%n)*n+(b+n)%n)*n+(a+n)%n)*3
        const dx=a+spots[s]-x,dy=b+spots[s+1]-y,dz=c+spots[s+2]-z,d=dx*dx+dy*dy+dz*dz
        if(d<best) best=d
      }
      const f=1-Math.min(1,Math.sqrt(best))
      form[k]+=f*wide
      foam[k]+=f*fine
    }
  }
  function swell(n:number,weight:number) {
    const grid=Float32Array.from({length:n**3},()=>rng()),scale=n/size
    for(let k=0,w=0;w<size;w++) for(let v=0;v<size;v++) for(let u=0;u<size;u++,k++) {
      const x=u*scale,y=v*scale,z=w*scale,i=Math.floor(x),j=Math.floor(y),l=Math.floor(z)
      const a=smooth(x-i,0,1),b=smooth(y-j,0,1),c=smooth(z-l,0,1),i1=(i+1)%n,j1=(j+1)%n,l1=(l+1)%n
      const at=(p:number,q:number,r:number)=>grid[(r*n+q)*n+p]
      const near=(at(i,j,l)*(1-a)+at(i1,j,l)*a)*(1-b)+(at(i,j1,l)*(1-a)+at(i1,j1,l)*a)*b
      const far=(at(i,j,l1)*(1-a)+at(i1,j,l1)*a)*(1-b)+(at(i,j1,l1)*(1-a)+at(i1,j1,l1)*a)*b
      form[k]+=(near*(1-c)+far*c)*weight
    }
  }
  bubbles(4,.5,0)
  bubbles(8,.24,.5)
  bubbles(16,.1,.5)
  swell(4,.28)
  swell(8,.12)
  const data=new Uint8Array(size**3*2)
  for(const [field,offset] of [[form,0],[foam,1]] as const) {
    let low=9,high=-9
    for(const f of field) {if(f<low) low=f;if(f>high) high=f}
    for(let k=0;k<field.length;k++) data[k*2+offset]=255*(field[k]-low)/(high-low)
  }
  const map=new T.Data3DTexture(data,size,size,size)
  map.format=T.RGFormat
  map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping
  map.minFilter=map.magFilter=T.LinearFilter
  map.unpackAlignment=1
  map.needsUpdate=true
  return map
}

const state={} as T.RendererUtils.RendererState
const quad=new T.QuadMesh(new T.NodeMaterial()),size=new T.Vector2()

/**
 * Wolken als Körper: Ein Strahl je Bildpunkt sammelt Dichte und Licht zwischen Unter- und Oberkante.
 * Der Durchgang läuft klein und verrauscht, das zweite Bild mittelt ihn über die Zeit. Beim Zusammensetzen
 * zählen nur Nachbarn gleicher Tiefe, damit Grate und Figuren scharf vor den Wolken stehen.
 */
class CloudPass extends T.Node<'vec4'> {
  static get type() {return 'CloudPass'}
  /** Anteil der Bildkante. */
  scale=.5
  readonly steps=uniform(28,'int')
  readonly taps=uniform(3,'int')
  private raw=new T.RenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
  private calm=new T.RenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
  private past=new T.RenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
  private march=new T.NodeMaterial()
  private settle=new T.NodeMaterial()
  private output:T.TextureNode
  private count=0
  private tick=uniform(0)
  private keep=uniform(0)
  private texel=uniform(new T.Vector2(1,1))
  private eye=uniform(new T.Vector3())
  private world=uniform(new T.Matrix4())
  private lens=uniform(new T.Matrix4())
  private before=uniform(new T.Matrix4())
  private now=new T.Matrix4()
  private near=uniform(.1)
  private far=uniform(1000)

  constructor(private depth:T.TextureNode,private camera:T.PerspectiveCamera) {
    super('vec4')
    this.updateBeforeType=T.NodeUpdateType.FRAME
    this.output=(passTexture as unknown as (pass:unknown,map:T.Texture)=>T.TextureNode)(this,this.calm.texture)
  }

  private away(at:Vec2) {
    return perspectiveDepthToViewZ(this.depth.sample(at).r,this.near,this.far).negate()
  }

  private density(p:Vec3,fine:boolean) {
    const h=p.y.sub(deck.floor).div(deck.roof.sub(deck.floor))
    const cover=coverage(p.xz)
    // Wo die Bedeckung dicht ist, wächst die Wolke hoch; am Rand bleibt sie flach. So entstehen Kuppeln.
    const top=mix(float(.42),cover.mul(.78).add(.24),deck.heap)
    const profile=smoothstep(0,.1,h).mul(smoothstep(top.mul(.5),top,h).oneMinus())
    const body=cover.mul(profile)
    const q=vec3(p.x.sub(deck.path.x),p.y.mul(1.2),p.z.sub(deck.path.y)).div(290)
    const cube=texture3D(this.noise,q,float(0)).r
    const solid=cube.sub(body.mul(.92).oneMinus()).div(body.max(.04)).saturate().mul(smoothstep(0,.05,body))
    if(!fine) return solid
    const curl=texture3D(this.noise,q.mul(4.1).add(vec3(0,clock.mul(.009),0)),float(0)).g
    const fray=mix(curl,curl.oneMinus(),smoothstep(.02,.4,h)).mul(.62)
    return solid.sub(fray.mul(solid.oneMinus())).div(fray.oneMinus().max(.2)).saturate()
  }
  private noise=billow()

  private span(ray:Vec3) {
    const slope=ray.y.abs().max(.0004).mul(ray.y.greaterThanEqual(0).select(1,-1))
    const a=deck.floor.sub(this.eye.y).div(slope),b=deck.roof.sub(this.eye.y).div(slope)
    return vec2(a.min(b).max(0),a.max(b).max(0).min(2700))
  }

  private look(at:Vec2) {
    const ndc=at.mul(2).sub(1).mul(vec2(1,-1))
    const view=this.lens.mul(vec4(ndc,1,1)).xyz
    return this.world.mul(vec4(view.div(view.z.negate()),0)).xyz
  }

  private gather=Fn(()=>{
    const at=uv(),direction=this.look(at).toVar(),ray=direction.normalize().toVar()
    const distance=this.away(at).toVar()
    const limit=distance.greaterThan(this.far.mul(.96)).select(float(1e5),distance.mul(direction.length()))
    const range=this.span(ray).toVar()
    const start=range.x.toVar(),length=range.y.min(limit).sub(start).max(0).toVar()
    const colour=vec3(0).toVar(),clear=float(1).toVar(),seen=float(0).toVar()
    If(length.greaterThan(.5),()=>{
      const noise=interleavedGradientNoise(screenCoordinate.xy.add(this.tick.mul(5.588238))).toVar()
      // Lange, flache Strahlen setzen ihre Schritte vorn dichter.
      const power=mix(float(1),float(2.1),smoothstep(260,1500,length)).toVar()
      const facing=dot(ray,sun).saturate().toVar()
      const lobe=facing.pow(4).mul(.42).add(facing.pow(26).mul(1.15)).add(.6).toVar()
      const open=mix(float(.35),float(1),facing).toVar()
      const count=float(this.steps)
      Loop({start:0,end:this.steps,type:'int',condition:'<'},({i})=>{
        const s=float(i).add(noise).div(count)
        const t=start.add(length.mul(s.pow(power))).toVar()
        const stride=length.mul(power).mul(s.max(.004).pow(power.sub(1))).div(count).min(90)
        const p=this.eye.add(ray.mul(t)).toVar()
        const d=this.density(p,true).mul(smoothstep(3,34,t)).toVar()
        If(d.greaterThan(.004),()=>{
          const shadow=float(0).toVar()
          Loop({start:0,end:this.taps,type:'int',condition:'<'},({i})=>{
            const n=float(i),reach=n.mul(n).mul(9).add(n.mul(7)).add(8)
            shadow.addAssign(this.density(p.add(sun.mul(reach)),false).mul(n.mul(11).add(11)))
          })
          const height=p.y.sub(deck.floor).div(deck.roof.sub(deck.floor)).saturate()
          // Zwei Abklingraten ersetzen das mehrfach gestreute Licht im Inneren.
          const through=shadow.mul(-.062).exp().mul(.72).add(shadow.mul(-.013).exp().mul(.28))
          const powder=mix(float(1),d.mul(-5.5).exp().oneMinus(),open.oneMinus().mul(.75))
          const bolt=air.flash.mul(p.sub(air.strike).length().mul(-.011).exp()).mul(2.6)
          const glow=vec3(air.lit).mul(through).mul(powder).mul(lobe)
            .add(vec3(air.glow).mul(through).mul(facing.pow(9)).mul(.5))
            .add(vec3(air.shade).mul(height.mul(.42).add(.4)).add(vec3(air.horizon).mul(height.oneMinus().mul(.07))))
            .add(vec3(.72,.7,1).mul(bolt))
          const pass=d.mul(stride).mul(-.058).exp()
          const part=clear.mul(pass.oneMinus()).toVar()
          colour.addAssign(glow.mul(part))
          seen.addAssign(t.mul(part))
          clear.mulAssign(pass)
          If(clear.lessThan(.015),()=>{Break()})
        })
      })
    })
    const solid=clear.oneMinus().toVar()
    const mean=seen.div(solid.max(.001))
    const veil=mean.sub(90).max(0).div(-1150).exp().oneMinus()
    const keep=smoothstep(1500,2500,mean).oneMinus()
    return vec4(mix(colour,farAir(ray).mul(solid),veil).mul(keep),solid.mul(keep))
  })

  private average=Fn(()=>{
    const at=uv(),raw=texture(this.raw.texture)
    const current=raw.sample(at).toVar(),low=current.toVar(),high=current.toVar()
    for(const [x,y] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,1],[-1,1],[1,-1]]) {
      const near=raw.sample(at.add(this.texel.mul(vec2(x,y))))
      low.assign(low.min(near))
      high.assign(high.max(near))
    }
    const ray=this.look(at).normalize(),range=this.span(ray)
    const point=this.eye.add(ray.mul(range.x.add(range.y.sub(range.x).max(0).mul(.3).min(70))))
    const clip=this.before.mul(vec4(point,1)).toVar()
    const old=clip.xy.div(clip.w).mul(vec2(.5,-.5)).add(.5).toVar()
    const valid=clip.w.greaterThan(0).and(old.x.greaterThan(0)).and(old.x.lessThan(1)).and(old.y.greaterThan(0)).and(old.y.lessThan(1))
    const history=texture(this.past.texture).sample(old).clamp(low,high)
    return mix(current,history,valid.select(this.keep,float(0)))
  })

  override updateBefore(frame:T.NodeFrame) {
    const renderer=frame.renderer as T.Renderer
    T.RendererUtils.resetRendererState(renderer,state)
    // Solange der Shader noch entsteht, bleibt der Himmel leer statt schwarz.
    renderer.setClearColor(0x000000,0)
    renderer.getDrawingBufferSize(size)
    const width=Math.max(1,Math.round(size.x*this.scale)),height=Math.max(1,Math.round(size.y*this.scale))
    const fresh=width!==this.raw.width || height!==this.raw.height || !this.count
    if(fresh) {
      for(const target of [this.raw,this.calm,this.past]) target.setSize(width,height)
      this.texel.value.set(1/width,1/height)
    }
    const {camera}=this
    this.eye.value.setFromMatrixPosition(camera.matrixWorld)
    this.world.value.copy(camera.matrixWorld)
    this.lens.value.copy(camera.projectionMatrixInverse)
    this.near.value=camera.near
    this.far.value=camera.far
    this.tick.value=this.count++%1024
    this.keep.value=fresh?0:.9
    quad.material=this.march
    renderer.setRenderTarget(this.raw)
    quad.render(renderer)
    quad.material=this.settle
    renderer.setRenderTarget(this.calm)
    quad.render(renderer)
    renderer.copyTextureToTexture(this.calm.texture,this.past.texture)
    this.before.value.copy(this.now.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    T.RendererUtils.restoreRendererState(renderer,state)
    return undefined
  }

  override setup(builder:T.NodeBuilder) {
    void builder
    // Jeder neue Bildaufbau fragt hier an; die Shader selbst ändern sich nie.
    if(!this.march.fragmentNode) {
      this.march.fragmentNode=this.gather()
      this.settle.fragmentNode=this.average()
      this.march.needsUpdate=this.settle.needsUpdate=true
    }
    return this.output
  }

  /** Wolkenbild in voller Auflösung: rgb vorab mit der Deckung malgenommen, a Deckung. */
  layer(careful=true,at:Vec2=uv()):Vec4 {
    const image=this.output
    if(!careful) return image.sample(at)
    const distance=this.away(at),place=at.div(this.texel).sub(.5),base=floor(place),part=place.sub(base)
    let sum:Vec4=vec4(0),total:Float=float(0)
    for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]]) {
      const spot=base.add(vec2(x+.5,y+.5)).mul(this.texel)
      const gap=this.away(spot).sub(distance).abs().div(distance)
      const weight=(x?part.x:part.x.oneMinus()).mul(y?part.y:part.y.oneMinus()).add(.002).div(gap.mul(24).add(.02))
      sum=sum.add(image.sample(spot).mul(weight))
      total=total.add(weight)
    }
    return sum.div(total)
  }
}

export const clouds=(depth:T.TextureNode,camera:T.PerspectiveCamera)=>new CloudPass(depth,camera)
export type Clouds=CloudPass
