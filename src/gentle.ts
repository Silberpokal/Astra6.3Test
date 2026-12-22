import type * as T from 'three/webgpu'
import { ViewportSharedTextureNode } from 'three/webgpu'

/*
 * Kein Stehenbleiben beim ersten Anblick. Normalerweise baut WebGPU jeden neuen Shader in dem Bild, in dem er zum
 * ersten Mal gebraucht wird, und hält es so lange an. In einer Arena kommen über zwanzig auf einmal. Hier entstehen
 * sie im Hintergrund: Ein Körper erscheint erst, wenn seiner fertig ist. Außerdem beginnt je Bild nur so viel Neues,
 * wie in wenige Millisekunden passt.
 */
type Job={object:T.Object3D,material:T.Material}
type Create=(job:Job,promises:Promise<unknown>[]|null)=>void
type Draw=(this:unknown,object:T.Object3D,material:T.Material,...rest:unknown[])=>void
type Inside={backend:{createRenderPipeline:Create},_renderObjectDirect:Draw,_handleObjectFunction:Draw,_currentRenderContext:object}

/** Millisekunden je Bild für Neues. Während des Ladens viel, danach höchstens ein Teil der Bildzeit. */
let budget=120
const open=new Set<Promise<unknown>>()
let begun=0,held=0,spent=0

export const shaders={
  /** Shader, die gerade noch entstehen. */
  get pending(){return open.size},
  /** Ist alles Sichtbare gebaut? `held` zählt, was das letzte Bild zurückgestellt hat. */
  get ready(){return open.size===0 && held===0},
  /** Fortlaufende Zahl begonnener Shader; ändert sie sich nicht mehr, ist nichts Neues dazugekommen. */
  get begun(){return begun},
  /** Vor jedem Bild. `gap`: Dauer des letzten Bilds in Sekunden. */
  frame(gap:number,loading=false) {
    held=0;spent=0
    budget=loading?120:Math.min(45,Math.max(7,gap*300))
  }
}

/*
 * Three hält für `viewportSharedTexture` (Durchsicht im Wasser) eine einzige Bildkopie für alle Durchgänge. Sieht man
 * den Dorfsee und einen Waldsee zugleich, zeichnet der See mitten im Hauptbild sein kleineres Spiegelbild. Die Kopie
 * wird dabei umgebaut, obwohl das Hauptbild sie noch braucht: „Destroyed texture used in a submit“, und das Bild steht,
 * solange Wasser im Blick ist. Deshalb bekommt jedes Ziel seine eigene Kopie.
 */
type Reference=T.RenderTarget|T.CanvasTarget
type Behind={value:T.Texture,defaultFramebuffer:T.Texture,getTextureForReference(at?:Reference|null):T.Texture,
  updateReference(frame:{renderer:T.WebGPURenderer}):T.Texture}
function separate() {
  const copies=new WeakMap<Reference,T.Texture>(),node=ViewportSharedTextureNode.prototype as unknown as Behind
  node.getTextureForReference=function(at=null) {
    if(!at) return this.defaultFramebuffer
    let copy=copies.get(at)
    if(!copy) copies.set(at,copy=this.defaultFramebuffer.clone())
    return copy
  }
  node.updateReference=function({renderer}) {
    return this.value=this.getTextureForReference(renderer.getRenderTarget() ?? renderer.getCanvasTarget())
  }
}

export function gentle(renderer:T.WebGPURenderer) {
  separate()
  const inside=renderer as unknown as Inside,{backend}=inside
  const create=backend.createRenderPipeline.bind(backend)
  backend.createRenderPipeline=(job,promises)=>{
    begun++
    if(promises) {create(job,promises);return}
    const list:Promise<unknown>[]=[]
    create(job,list)
    for(const one of list) {
      open.add(one)
      void one.catch(error=>console.error('Shader',error)).finally(()=>open.delete(one))
    }
  }
  const draw=inside._renderObjectDirect,known=new WeakMap<object,WeakSet<object>>()
  inside._renderObjectDirect=inside._handleObjectFunction=function(object,material,...rest) {
    const context=inside._currentRenderContext
    let seen=known.get(context)
    if(!seen) known.set(context,seen=new WeakSet())
    // Bildschirmfüllende Durchgänge gehören zusammen und werden nie zurückgestellt.
    if(seen.has(object) || (object as {isQuadMesh?:boolean}).isQuadMesh) {draw.call(this,object,material,...rest);return}
    if(spent>budget) {held++;return}
    const start=performance.now()
    draw.call(this,object,material,...rest)
    spent+=performance.now()-start
    seen.add(object)
  }
}
