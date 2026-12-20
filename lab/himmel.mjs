// Aufnahmen des Prüfstands als Bogen.
// node lab/himmel.mjs <ausgabe.jpg> <namen|alle> [webgl] [voll] [stufe=Hoch] [groesse=1280x720] [spalten=3] [handy] [js=...]
import { chromium } from 'playwright'
import sharp from 'sharp'

const [out,names,...flags]=process.argv.slice(2)
const option=(key,fallback)=>flags.find(f=>f.startsWith(key+'='))?.slice(key.length+1)??fallback
const sites=[[-460,-360],[980,-780],[1660,1250],[-2100,1740],[-1040,-3370],[1240,-1750],[-1150,-1050],[300,1750],[2350,-250],[-2350,-1100]]
const label=['smaragd','asche','salz','reif','stern','sonne','moor','koralle','donner','schatten']
// Höhe über Grund bei h, absolute Höhe bei y. yaw 0 blickt nach Norden zur Sonne.
const views={
  start:{x:0,h:2.6,z:46,yaw:0,pitch:.06},
  see:{x:13,h:2.2,z:19,yaw:.15,pitch:-.12},
  ufer:{x:22,h:1.8,z:16,yaw:-.5,pitch:-.3},
  startflug:{x:20,y:62,z:70,yaw:.1,pitch:-.1},
  anflug:{x:0,y:100,z:140,yaw:.2,pitch:.12},
  darin:{x:0,y:150,z:60,yaw:.2,pitch:0},
  darueber:{x:0,y:262,z:60,yaw:.2,pitch:-.1},
  darueber2:{x:0,y:262,z:60,yaw:2.6,pitch:-.13},
  oben:{x:0,h:2.6,z:46,yaw:.5,pitch:.5},
  sued:{x:0,h:2.6,z:30,yaw:3.1,pitch:.16}
}
for(const [i,[x,z]] of sites.entries()) {
  views[label[i]]={x:x+20,h:3,z:z+72,yaw:.12,pitch:.07}
  views[label[i]+'weit']={x:x+150,h:4,z:z+210,yaw:.6,pitch:.09}
  views[label[i]+'flug']={x:x+60,h:75,z:z+190,yaw:.3,pitch:-.12}
  views[label[i]+'oben']={x:x+60,y:262,z:z+190,yaw:.3,pitch:-.1}
}
const groups={
  heimat:['start','see','ufer','startflug','anflug','darin','darueber','oben','sued'],
  biome:label,biomeweit:label.map(n=>n+'weit'),biomeflug:label.map(n=>n+'flug'),biomeoben:label.map(n=>n+'oben')
}
const list=names.split(',').flatMap(n=>groups[n]??[n])
const [width,height]=option('groesse','1280x720').split('x').map(Number)
let browser
for(const channel of ['msedge','chrome']) try {browser=await chromium.launch({channel,args:['--enable-gpu','--force_high_performance_gpu']});break} catch(e) {console.error(channel,e.message.split('\n')[0])}
if(!browser) process.exit(1)
try {
  const phone=flags.includes('handy')
  const context=await browser.newContext({viewport:{width,height},hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?3:1})
  const page=await context.newPage()
  const seen=new Set()
  const log=text=>{if(!seen.has(text) && seen.size<24) {seen.add(text);console.log(text.slice(0,1800))}}
  page.on('pageerror',e=>log('FEHLER '+e.message))
  page.on('console',m=>{if(['error','warning'].includes(m.type())) log(m.type()+' '+m.text())})
  const query=['webgl','voll'].filter(f=>flags.includes(f)).join('&')
  await page.goto(`http://localhost:5312/lab/himmel.html?${query}`)
  await page.waitForFunction(()=>window.lab,null,{timeout:120000})
  const level=option('stufe','')
  if(level) await page.evaluate(name=>window.lab.pick(name),level)
  const js=option('js','')
  if(js) console.log(JSON.stringify(await page.evaluate(js)))
  const {floor}=await page.evaluate(async()=>({floor:!!await import('/src/terrain.ts')}))
  if(!floor) throw new Error('Gelände fehlt')
  const shots=[]
  for(const name of list) {
    const v=views[name]
    const profile=await page.evaluate(async v=>{
      const {ground}=await import('/src/terrain.ts')
      const y=v.y??Math.max(0,ground(v.x,v.z))+v.h
      return window.lab.view({x:v.x,y,z:v.z,yaw:v.yaw,pitch:v.pitch,fov:v.fov??52},v.frames??45)
    },v)
    const each=option('je','')
    if(each) console.log(name,JSON.stringify(await page.evaluate(each)))
    shots.push(await page.screenshot({type:'jpeg',quality:93}))
    if(flags.includes('fps')) console.log(name,profile,await page.evaluate(()=>window.lab.rate(1.5)))
  }
  const columns=Math.min(list.length,Number(option('spalten','3'))),scale=Number(option('breite',String(Math.round(1920/columns))))
  const tall=Math.round(scale*height/width)
  const tiles=await Promise.all(shots.map(s=>sharp(s).resize(scale,tall).toBuffer()))
  await sharp({create:{width:scale*columns,height:tall*Math.ceil(list.length/columns),channels:3,background:'#111'}})
    .composite(tiles.map((input,i)=>({input,left:i%columns*scale,top:Math.floor(i/columns)*tall}))).jpeg({quality:88}).toFile(out)
  console.log('gespeichert',out,list.join(' '))
} finally {await browser.close()}
