import * as T from 'three/webgpu'
import { mixture } from './biomes'
import { clamp, noise, smooth } from './geometry'

/* Stimmung je Biom. Alles hier sind Zahlen, die sich mischen lassen: An Biomgrenzen, in Szenen und
   bei Bossen entsteht jeder Zwischenwert von selbst. Index 0–9 wie in contracts.ts, 10 ist der Blütenpass. */

const tones=['zenith','dome','horizon','glow','sun','sky','soil','mist','lit','shade','flake','dusk','dawn'] as const
const scales=['power','height','turn','fill','haze','depth','cover','heap','floor','roof','night','aurora','peaks',
  'rain','motes','fall','size','ember','storm','eclipse','vivid','crisp'] as const
type Tone=typeof tones[number]
type Scale=typeof scales[number]
/**
 * zenith/dome/horizon: Himmel oben, mittig, unten. glow: Hof um die Sonne. sun: Farbe des direkten Lichts.
 * sky/soil: Licht von oben und vom Boden. mist: Dunst im Schatten. lit/shade: Wolke im Licht und im Schatten.
 * flake: Farbe der Schwebteilchen. dusk/dawn: Farbstich der Tiefen und der Lichter in der Endabstimmung.
 */
export type Climate=Record<Tone,number>&Record<Scale,number>

const basis:Climate={
  zenith:0x2a66ad,dome:0x62b4dc,horizon:0xf4d3b0,glow:0xffa860,sun:0xffd9a0,sky:0xa9d2ff,soil:0xe2a184,mist:0x86b2cc,
  lit:0xfff0dc,shade:0x8a9cc4,flake:0xfff2c4,dusk:0xeef4ff,dawn:0xfffaf0,
  power:5.3,height:13.5,turn:-16.7,fill:1.6,haze:1,depth:34,cover:.46,heap:.85,floor:138,roof:222,night:0,aurora:0,peaks:1,
  rain:0,motes:0,fall:.25,size:.03,ember:0,storm:0,eclipse:0,vivid:1,crisp:1
}
const climates:Climate[]=[
  // Smaragdwald: grüngoldenes Vormittagslicht, feuchter Dunst zwischen den Stämmen.
  {...basis,zenith:0x1d5c8c,dome:0x55aab8,horizon:0xd9ecb6,glow:0xfff0a0,sun:0xfff0b4,sky:0xa6dcd6,soil:0x8fae5c,mist:0x7fb79c,
    lit:0xfffbe4,shade:0x7f9fb4,flake:0xf4ffa6,dusk:0xe8fff4,power:5,height:31,turn:-24,fill:1.75,haze:1.25,depth:26,cover:.44,
    heap:.7,peaks:.55,motes:.5,fall:.1,size:.026,ember:.55},
  // Aschengrat: rauchige Glut, die Sonne als rote Scheibe, Asche und Funken.
  {...basis,zenith:0x2c2a3c,dome:0x7c525a,horizon:0xe89c6e,glow:0xff7038,sun:0xffc48c,sky:0xa9aed2,soil:0xb8684a,mist:0x8e7874,
    lit:0xf2b490,shade:0x4e4454,flake:0x9a8f8c,dusk:0xeeecff,dawn:0xfff6ea,power:5.2,height:24,turn:-16,fill:2,haze:1.2,depth:44,
    cover:.56,heap:.6,floor:150,roof:226,peaks:.35,motes:1,fall:.62,size:.032,ember:.16,vivid:.98,crisp:1.02},
  // Salzmeer: hoher, blendend klarer Mittag über weißen Pfannen.
  {...basis,zenith:0x1257ae,dome:0x46aee6,horizon:0xdff2ee,glow:0xfff3cf,sun:0xfff4dc,sky:0xa8dcff,soil:0xf2dfb8,mist:0x9fd4e2,
    lit:0xffffff,shade:0x96b8dc,flake:0xffffff,dusk:0xeaf6ff,power:5.6,height:43,turn:-28,fill:1.6,haze:.72,depth:20,cover:.26,
    heap:1,floor:152,roof:232,peaks:.2,motes:.16,fall:.04,size:.018,ember:.3,crisp:1.04},
  // Reifgebirge: rosa Horizont über blauem Schatten, Schneetreiben in Schüben.
  {...basis,zenith:0x274b94,dome:0x7fa6de,horizon:0xffd0cc,glow:0xffc0a4,sun:0xffdcc6,sky:0xa3c2ff,soil:0xa9b4dc,mist:0x9ab6e0,
    lit:0xfff1ee,shade:0x7c92c8,flake:0xffffff,dusk:0xe6eeff,dawn:0xfffaf8,power:4.3,height:19,turn:-19,fill:1.8,haze:1.1,depth:54,
    cover:.5,heap:.75,floor:168,roof:246,night:.12,aurora:.28,peaks:1,motes:1,fall:1.15,size:.034},
  // Sternensteppe: klare Nacht, Milchstraße, Mondlicht und Polarlicht.
  {...basis,zenith:0x0a0e2e,dome:0x2a3170,horizon:0xa674a6,glow:0xd8d0f0,sun:0xf4ecd6,sky:0x9aa6ea,soil:0x8a6688,mist:0x626294,
    lit:0xd6d0f4,shade:0x34366a,flake:0xffc4f2,dusk:0xeeecff,dawn:0xfffaf4,power:3.4,height:34,turn:-22,fill:1.85,haze:.75,depth:30,
    cover:.3,heap:.7,floor:146,roof:220,night:1,aurora:.85,peaks:.7,motes:.35,fall:-.08,size:.024,ember:1},
  // Sonnenweiden: später Nachmittag, hohe Haufenwolken, Blütenstaub im Gegenlicht.
  {...basis,zenith:0x2f7fc6,dome:0x7cc6dc,horizon:0xffdc92,glow:0xffb64a,sun:0xffd07a,sky:0xbcdcf2,soil:0xeaa84c,mist:0xc2c08c,
    lit:0xfff2cf,shade:0xa09cb8,flake:0xffe89a,dusk:0xf2f0ff,dawn:0xfff8e4,power:5.7,height:20,turn:-17,fill:1.6,haze:.9,depth:26,
    cover:.4,heap:1,floor:140,roof:238,peaks:.6,motes:.6,fall:.05,size:.024,ember:.4},
  // Nebelmoor: tiefe Wolkendecke, Regen in Schüben, Nebel über den Tümpeln.
  {...basis,zenith:0x4c646c,dome:0x7a988e,horizon:0xb6cba4,glow:0xd8ecb4,sun:0xdcecc0,sky:0xa4c6bc,soil:0x6f8656,mist:0x86a894,
    lit:0xd4e0cc,shade:0x64787c,flake:0xb8ffcf,dusk:0xe2fff2,dawn:0xfafff0,power:2.6,height:29,turn:-21,fill:1.95,haze:1.9,depth:13,
    cover:.82,heap:.25,floor:118,roof:196,peaks:0,rain:.75,motes:.25,fall:-.06,size:.03,ember:.9,vivid:.96,crisp:1.02},
  // Korallenschlucht: warme Felswände unter türkisem Himmel.
  {...basis,zenith:0x14789e,dome:0x62cfcc,horizon:0xffc4a2,glow:0xffa070,sun:0xffdab0,sky:0xa4e4e6,soil:0xf28a72,mist:0xd09c96,
    lit:0xfff0e2,shade:0xa08cb0,flake:0xffd0b4,dusk:0xf0ecff,dawn:0xfff8f0,power:5.4,height:33,turn:-25,fill:1.65,haze:.85,depth:24,
    cover:.34,heap:.9,floor:142,roof:226,peaks:.3,motes:.22,fall:.06,size:.022,ember:.2,vivid:1.02},
  // Donnerhochland: getürmte Gewitterfront, violettes Licht, Regen und Blitze.
  {...basis,zenith:0x2a3050,dome:0x56648e,horizon:0xd8cacc,glow:0xffe2b4,sun:0xffe2b6,sky:0xa8b4e2,soil:0x85808e,mist:0x8188a4,
    lit:0xe4dcea,shade:0x474c6c,flake:0xc9c4ff,dusk:0xecefff,dawn:0xfffaf0,power:4.1,height:31,turn:-21,fill:1.9,haze:1,depth:46,
    cover:.72,heap:1,floor:150,roof:264,peaks:.25,rain:.5,motes:0,storm:1,vivid:.98,crisp:1.03},
  // Schattenblüte: verdunkelte Sonne mit rotviolettem Kranz, aufsteigende Schattenblätter.
  {...basis,zenith:0x18112e,dome:0x4c3472,horizon:0xd2728e,glow:0xff6a9a,sun:0xffd0bc,sky:0x88b2be,soil:0x7a4a70,mist:0x776686,
    lit:0xe8aecc,shade:0x3c2c52,flake:0xd85cff,dusk:0xe8f2f6,dawn:0xfff6f0,power:4.4,height:29,turn:-18,fill:2,haze:1,depth:36,
    cover:.5,heap:.8,floor:148,roof:228,night:.5,aurora:0,peaks:.45,motes:.55,fall:-.22,size:.036,ember:.45,eclipse:1,vivid:.96,crisp:1.03},
  // Blütenpass: Bergmorgen mit warmem Gegenlicht.
  basis
]

const width=tones.length*3+scales.length
const table=climates.map(entry=>{
  const row=new Float32Array(width),c=new T.Color()
  tones.forEach((name,i)=>{c.setHex(entry[name]).toArray(row,i*3)})
  scales.forEach((name,i)=>{row[tones.length*3+i]=entry[name]})
  return row
})

export function climate() {
  const weights=new Float32Array(11),goal=new Float32Array(11),row=new Float32Array(width)
  const colours=Object.fromEntries(tones.map(name=>[name,new T.Color()])) as Record<Tone,T.Color>
  const values=Object.fromEntries(scales.map(name=>[name,0])) as Record<Scale,number>
  let lastX=Infinity,lastZ=Infinity,fresh=true
  function probe(x:number,z:number,weight:number) {
    const home=1-smooth(Math.max(Math.abs(x),Math.abs(z)),168,300)
    goal[10]+=weight*home
    if(home<1) {
      const share=mixture(x,z)
      for(let b=0;b<10;b++) goal[b]+=weight*(1-home)*share[b]
    }
  }
  return {
    weights,colours,values,
    /** `lull` 0..1: wie stark es gerade regnet, schneit oder stürmt. */
    lull:0,
    update(x:number,z:number,t:number,dt:number) {
      const jump=Math.hypot(x-lastX,z-lastZ)
      if(jump>14) {
        fresh=jump>160
        lastX=x;lastZ=z
        goal.fill(0)
        probe(x,z,.4)
        for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]) probe(x+u*72,z+v*72,.15)
      }
      const follow=fresh?1:1-Math.exp(-dt*.75)
      fresh=false
      row.fill(0)
      for(let b=0;b<11;b++) {
        const w=weights[b]+=(goal[b]-weights[b])*follow
        if(w>.001) for(let i=0;i<width;i++) row[i]+=table[b][i]*w
      }
      tones.forEach((name,i)=>colours[name].fromArray(row,i*3))
      scales.forEach((name,i)=>{values[name]=row[tones.length*3+i]})
      // Wetter kommt in Schüben von einer bis drei Minuten; kein Biom regnet ununterbrochen.
      this.lull=smooth(noise(t/46+x/2600,z/2600+4.7),.3,.62)
      values.cover=clamp(values.cover+(noise(t/83+9.1,2.3)-.5)*.14+(values.rain+values.storm)*.05*this.lull,0,1)
    }
  }
}
export type Mood=ReturnType<typeof climate>
