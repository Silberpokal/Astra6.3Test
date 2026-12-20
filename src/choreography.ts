import type { Vector3 } from 'three/webgpu'
import { arms, type Motion, type Strike } from './arms'
import type { Combat } from './combat'
import { mix, smooth, tau } from './geometry'

export const seals=arms.map(arm=>arm.light)
export const windBlue=0x66cdff

/** Wohin die Spitze bei einem Stoß zeigt: Stürze treiben sie in den Boden, beim Griffstoß geht der Knauf voran. */
export function tip(st:Strike):'front'|'down'|'back' {
  return st.motion!=='thrust'?'front':st.form==='burst'?'down':st.name==='Griffstoß'?'back':'front'
}

/** Winkel der Klinge im Schlag: 0 zeigt nach vorn, negativ ist ausgeholt. u läuft 0..1 über den ganzen Schnitt. */
export function swingAngle(st:Strike,u:number) {
  if(st.form==='ring') return mix(-2.1,-2.1+tau*Math.min(1.08,Math.max(.8,st.spin)),u)
  const wide=st.motion==='slam'?1.55:st.motion==='rise'?1.7:st.motion==='draw'?2.15:Math.min(2.1,st.spread+.55)
  return mix(-wide,wide*(st.motion==='slam'?.42:.82),u)
}
/** Richtung der Klinge im Raum der Figur (−Z vorn, +X rechts, Y oben). */
export function swingAim(st:Strike,u:number,out:Vector3) {
  const a=swingAngle(st,u),c=Math.cos(a),n=Math.sin(a),flat=Math.cos(st.tilt)
  return out.set(-st.side*flat*n,-Math.sin(st.tilt)*n,-c)
}

// Der Handwechsel und die Lichtspur teilen sich die Kontaktmarke. Vor und
// nach ihr ist unterschiedlich viel Zeit, besonders beim schweren Satz.
export function gesture(fight:Combat['state'],style:number) {
  const {move,progress:k,combo,strike:st,skill}=fight
  const light=move==='light',air=move==='air',plunge=move==='plunge',summon=move==='call',cast=move==='skill'
  const heavy=move==='heavy' || plunge,strike=!!st && (light || heavy || air)
  const finisher=heavy && fight.finisher
  const motion:Motion|''=strike?st.motion:''
  const last=strike && st.more?st.more[st.more.length-1]:0
  const third=strike && !heavy && (motion==='rise' || motion==='slam'),back=strike && st.side<0
  const side=back?-1:1
  // Beidhändig führt die rechte Hand, die linke greift mit zu.
  const hand=strike?(st.hand || (style===0 || style===3?side:1)):1
  const both=strike && st.hand===0
  const contact=strike?st.contact:summon?.5:cast?.45:heavy?.61:.4
  const lead=Math.max(.04,contact-(heavy?.22:.18)),end=Math.max(contact,last)
  const wind=strike || summon || cast?smooth(k,0,lead)*(1-smooth(k,lead,contact)):0
  const drive=strike || summon || cast?smooth(k,lead,contact)*(1-smooth(k,end+.054,1)):0
  const follow=strike?smooth(k,contact,contact+.16)*(1-smooth(k,end+.16,1)):0
  const sweep=strike?smooth(k,lead,Math.max(contact+.16,end+.06)):0
  const echo=strike?smooth(k,lead,contact)*(1-smooth(k,end+.06,end+.31)):0
  const arc=strike?wind+drive:0
  const call=summon?wind+drive:0
  const roll=move==='roll'?k:0
  const tuck=Math.sin(Math.PI*roll)
  // 0..1: Klinge quer vor dem Körper. Beim gehaltenen Block bleibt sie stehen.
  const parry=move==='parry'?smooth(k,0,.08)*(fight.guard?1:1-smooth(k,.55,1)):0
  const twist=strike?side*((drive-wind)*(third?.91:heavy?.5:style===0?.48:.73)+.36*follow):-.29*call
  const spin=strike?st.spin:0
  const turn=spin?side*tau*spin*smooth(k,.045,last?Math.min(1,last+.14):Math.min(1,contact+.16)):0
  const leap=strike?st.leap*Math.sin(Math.PI*smooth(k,.08,Math.min(1,end+.06)))+(third && !st.leap?.18*drive:0):0
  /** Aufladung 0..1; die Haltung bleibt solange in der Ausholbewegung stehen. */
  const load=fight.load,guard=fight.guard
  return {light,heavy,finisher,third,back,side,hand,strike,summon,contact,wind,drive,follow,
    sweep,echo,arc,call,roll,tuck,twist,turn,leap,
    air,plunge,cast,parry,guard,load,motion,both,st,spin,skill,execution:fight.execution,progress:k}
}

export type Gesture=ReturnType<typeof gesture>
