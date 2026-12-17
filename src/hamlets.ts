// Freie Ankunft auf dem Dorfplatz. Keine Terrain-Imports: auch das Streaming nutzt diese Daten.
export const hamlets = [
  {x:864,z:-368,name:'Ährenwind',kind:'mill',color:0xffbf42},
  {x:1232,z:592,name:'Mondweberei',kind:'silk',color:0xff82ba},
  {x:-1520,z:896,name:'Reifklang',kind:'bell',color:0x8eeaff},
  {x:-384,z:-1552,name:'Teeblüte',kind:'tea',color:0xa9e667}
] as const

export function inHamlet(x:number,z:number):boolean {
  for(const site of hamlets){
    const dx=x-site.x,dz=z-site.z
    if(dx*dx+dz*dz<26*26) return true
  }
  return false
}
