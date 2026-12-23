import { angeln } from './angeln'
import { doerfer } from './doerfer'
import { drache } from './drache'
import { folgen } from './folgen'
import { foto } from './foto'
import { geheimnisse } from './geheimnisse'
import { laden } from './laden'
import { luft } from './luft'
import { perlen } from './perlen'
import { rennen } from './rennen'
import { revanche } from './revanche'
import { sammelbuch } from './sammelbuch'
import { schmiede } from './schmiede'
import { streuner } from './streuner'
import { zeit } from './zeit'
import { zuhause } from './zuhause'
import { plugs, type Extra, type Realm } from './plugs'

/** Alles neben der Handlung. Die Reihenfolge entscheidet, wessen Angebot auf E zuerst gilt. */
const parts:Record<string,(realm:Realm)=>Extra>={perlen,rennen,geheimnisse,zeit,foto,laden,drache,schmiede,streuner,angeln,doerfer,folgen,zuhause,luft,revanche,sammelbuch}

export function extras(realm:Realm,guard:(name:string,run:()=>void)=>void) {
  for(const [name,make] of Object.entries(parts)) guard(name,()=>{plugs.extras.set(name,make(realm))})
  return (dt:number,t:number,real:number)=>{
    for(const [name,e] of plugs.extras) if(e.update) guard(name,()=>e.update!(dt,t,real))
  }
}
