import { play } from '../src/loading/play'
import tips from '../src/loading/tips'

// Vorspiel allein.  ?spiel=turm &ort=schnee &zeit=6 (Standbild) &stand=.5 &saat=3
const q=new URLSearchParams(location.search),canvas=document.querySelector('canvas')!,paper=new OffscreenCanvas(2,2)
canvas.width=innerWidth;canvas.height=innerHeight
const ctx=canvas.getContext('2d')!
function make(game?:string,place?:string,seed=Number(q.get('saat')??Date.now())) {
  const show=play(paper,{seed,last:'',tips,still:false,game,place})
  show.resize(innerWidth,innerHeight)
  return show
}
const print=()=>{ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(paper,0,0)}
/** Standbild: Spiel bis `time` vorrechnen. */
function still(game:string|undefined,place:string|undefined,time:number,progress:number,seed=3,after=0) {
  const show=make(game,place,seed)
  show.progress(progress)
  for(let i=0;i<time*60;i++) show.frame(1/60)
  if(after) {show.progress(1);let n=0;while(!show.ending && n++<900) show.frame(1/60);for(let i=0;i<after*60;i++) show.frame(1/60)}
  print()
}
Object.assign(window,{still})
if(q.has('zeit')) still(q.get('spiel')??undefined,q.get('ort')??undefined,Number(q.get('zeit')),Number(q.get('stand')??.5))
else {
  const show=make(q.get('spiel')??undefined,q.get('ort')??undefined)
  let last=performance.now(),k=0
  const loop=(now:number)=>{k+=(now-last)/30000;show.progress(k);show.frame((now-last)/1000);last=now;print();if(!show.over) requestAnimationFrame(loop)}
  requestAnimationFrame(loop)
}
