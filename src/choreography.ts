import type { Combat } from './combat'
import { smooth, tau } from './geometry'

export const seals=[0xff6750,0x53f4e7,0xffaf32,0xff94ec]
export const windBlue=0x66cdff

// Der Handwechsel und die Lichtspur teilen sich die Kontaktmarke. Vor und
// nach ihr ist unterschiedlich viel Zeit, besonders beim schweren Satz.
export function gesture(fight:Combat['state'],style:number) {
  const {move,progress:k,combo}=fight
  const light=move==='light',heavy=move==='heavy',summon=move==='call'
  const finisher=heavy && fight.finisher
  const third=light && combo===3,back=light && combo===2
  const side=back?-1:1
  const hand=style===1 || style===2?1:side
  const strike=light || heavy
  const contact=heavy?.61:.4
  const lead=contact-(heavy?.22:.18)
  const wind=strike || summon?smooth(k,0,lead)*(1-smooth(k,lead,contact)):0
  const drive=strike || summon?smooth(k,lead,contact)*(1-smooth(k,contact+.054,1)):0
  const follow=strike?smooth(k,contact,contact+.16)*(1-smooth(k,contact+.16,1)):0
  const sweep=strike?smooth(k,lead,contact+.16):0
  const echo=strike?smooth(k,lead,contact)*(1-smooth(k,contact+.06,contact+.31)):0
  const arc=strike?wind+drive:0
  const call=summon?wind+drive:0
  const roll=move==='roll'?k:0
  const tuck=Math.sin(Math.PI*roll)
  const twist=strike?side*((drive-wind)*(third?.91:heavy?.5:style===0?.48:.73)+.36*follow):-.29*call
  const turn=finisher?tau*smooth(k,.045,contact):0
  const leap=finisher?.56*Math.sin(Math.PI*smooth(k,.1,contact)):third?.23*drive:0
  return {light,heavy,finisher,third,back,side,hand,strike,summon,contact,wind,drive,follow,
    sweep,echo,arc,call,roll,tuck,twist,turn,leap}
}

export type Gesture=ReturnType<typeof gesture>
