// Alle Dörfer der Welt, eines je Biom. Keine Terrain-Imports: Gelände, Pflanzen und Story lesen diese Liste.
// `kind` bleibt auf den vier ursprünglichen Werten, `style` nennt die Bauweise, `biome` den Index in `regions`.
// Der Mittelpunkt ist freier Boden für die Ankunft, `radius` der ebene Baugrund.
export const hamlets = [
  {x:864,z:-368,name:'Ährenwind',kind:'mill',color:0xffbf42,style:'mill',biome:5,radius:38},
  {x:1232,z:592,name:'Mondweberei',kind:'silk',color:0xff82ba,style:'silk',biome:2,radius:38},
  {x:-1520,z:896,name:'Reifklang',kind:'bell',color:0x8eeaff,style:'bell',biome:3,radius:38},
  {x:-384,z:-1552,name:'Teeblüte',kind:'tea',color:0xa9e667,style:'tea',biome:0,radius:38},
  {x:1344,z:-912,name:'Funkenhall',kind:'bell',color:0xff7a32,style:'forge',biome:1,radius:40},
  {x:-704,z:-3168,name:'Siebenstern',kind:'bell',color:0xff9edb,style:'star',biome:4,radius:40},
  {x:-1024,z:-672,name:'Lichterschilf',kind:'tea',color:0x9df0c4,style:'reed',biome:6,radius:40},
  {x:640,z:1568,name:'Perlengrund',kind:'silk',color:0xff8f9f,style:'coral',biome:7,radius:40},
  {x:2080,z:64,name:'Sturmhorst',kind:'mill',color:0xa99bff,style:'storm',biome:8,radius:40},
  {x:-2080,z:-800,name:'Tausendlicht',kind:'silk',color:0xd870ff,style:'lantern',biome:9,radius:40}
] as const

export type Hamlet=typeof hamlets[number]
export type HamletStyle=Hamlet['style']

export function inHamlet(x:number,z:number):boolean {
  for(const site of hamlets){
    const dx=x-site.x,dz=z-site.z,r=site.radius
    if(dx*dx+dz*dz<r*r) return true
  }
  return false
}
