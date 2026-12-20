// Aufnahmen der Schauseite Tiere. Server: npx vite --config lab/fauna.vite.ts
// node lab/fauna.mjs <ausgabe.jpg> <Art|alle|parade|Biomnummer[,…]> [tun=gehen,grasen] [webgl] [fern] [breite=1500] [hoehe=420] [bilder=1]
import { chromium } from 'playwright'
import sharp from 'sharp'

const [out,names,...flags]=process.argv.slice(2)
const option=(key,fallback)=>flags.find(f=>f.startsWith(key+'='))?.slice(key.length+1)??fallback
const width=Number(option('breite','1500')),height=Number(option('hoehe','420')),shots=Number(option('bilder','1'))
let browser
for(const channel of ['msedge','chrome']) try {browser=await chromium.launch({channel,args:['--enable-gpu','--force_high_performance_gpu']});break} catch(e) {console.error(channel,e.message.split('\n')[0])}
if(!browser) process.exit(1)
try {
  const page=await browser.newPage({viewport:{width,height}})
  const seen=new Set()
  const log=text=>{if(!seen.has(text) && seen.size<14){seen.add(text);console.log(text.slice(0,1500))}}
  page.on('pageerror',e=>log('FEHLER '+e.message))
  page.on('console',m=>{if(['error','warning'].includes(m.type())) log(m.type()+' '+m.text())})
  await page.goto(`http://localhost:5304/lab/fauna.html${flags.includes('webgl')?'?webgl':''}`)
  await page.waitForFunction(()=>window.lab,null,{timeout:90000})
  await page.addStyleTag({content:'nav{display:none!important}'})
  const roster=await page.evaluate(()=>window.lab.roster)
  const list=names==='parade'?['parade']:names==='alle'?roster.map(k=>k.name):names.split(',').flatMap(n=>/^\d$/.test(n)?roster.filter(k=>k.biome===Number(n)).map(k=>k.name):[n])
  const acts=option('tun','gehen').split(','),tiles=[]
  for(const name of list) for(const act of acts){
    await page.evaluate(([name,act,far,near])=>name==='parade'?window.lab.parade(act):near?window.lab.close(name,act):window.lab.show(name,act,far),[name,act,flags.includes('fern'),flags.includes('nah')])
    await page.evaluate(()=>window.lab.run(2.2))
    for(let i=0;i<shots;i++){
      if(i) await page.evaluate(s=>window.lab.run(s),Number(option('abstand','.12')))
      const image=await page.screenshot({type:'png'})
      tiles.push(await sharp(image).composite([{input:Buffer.from(`<svg width="420" height="30"><text x="8" y="21" font-size="18" font-family="Segoe UI" fill="#102030">${name} · ${act}</text></svg>`),left:0,top:0}]).toBuffer())
    }
    if(act===acts[0] && name!=='parade') console.log(name,JSON.stringify(await page.evaluate(n=>window.lab.info(n),name)))
  }
  const columns=Number(option('spalten','1')),scale=Math.round(width/columns),tall=Math.round(height/columns)
  const small=columns>1?await Promise.all(tiles.map(t=>sharp(t).resize(scale,tall).toBuffer())):tiles
  await sharp({create:{width:scale*columns,height:tall*Math.ceil(small.length/columns),channels:3,background:'#222'}})
    .composite(small.map((input,i)=>({input,left:i%columns*scale,top:Math.floor(i/columns)*tall}))).jpeg({quality:90}).toFile(out)
  console.log(await page.evaluate(()=>window.lab.gpu)?'WebGPU':'WebGL 2','gespeichert',out)
} finally {await browser.close()}
