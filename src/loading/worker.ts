import { play, type Play, type Setup } from './play'

// Eigener Faden für das Vorspiel. Nachrichten: siehe `Note` in index.ts.
type Note={canvas:OffscreenCanvas,setup:Setup,width:number,height:number,rate:number}|{size:[number,number]}|{progress:number}|{poke:[number,number]}
const host=self as unknown as {postMessage(data:unknown):void,onmessage:((e:MessageEvent<Note>)=>void)|null,requestAnimationFrame?:(run:(now:number)=>void)=>number}
let show:Play|null=null,last=0,rate=60
const next=(run:(now:number)=>void)=>{if(host.requestAnimationFrame && rate>=30) host.requestAnimationFrame(run);else setTimeout(()=>run(performance.now()),1000/rate)}
function loop(now:number) {
  if(!show) return
  // Nur rund sechzig Bilder je Sekunde, auch auf schnelleren Schirmen: Die Rechenzeit braucht das Spiel.
  if(now-last>12) {
    show.frame((now-last)/1000)
    last=now
    if(show.over) {show=null;host.postMessage('over');return}
  }
  next(loop)
}
host.onmessage=({data})=>{
  if('canvas' in data) {
    show=play(data.canvas,data.setup)
    rate=data.rate
    show.resize(data.width,data.height)
    host.postMessage(show.first)
    last=performance.now()
    next(loop)
  } else if('size' in data) show?.resize(...data.size)
  else if('progress' in data) show?.progress(data.progress)
  else show?.poke(...data.poke)
}
