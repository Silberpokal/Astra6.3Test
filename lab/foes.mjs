// Aufnahmen des Prüfstands als Bogen.
// node lab/foes.mjs <ausgabe.jpg> [webgl] [hang] [groesse=640x480] [spalten=3] [bilder=datei.js]
// Die Datei enthält ein Feld [{name, js}]; `js` läuft im Browser (window.lab), danach entsteht ein Bild.
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'

const [out,...flags]=process.argv.slice(2)
const option=(key,fallback)=>flags.find(f=>f.startsWith(key+'='))?.slice(key.length+1)??fallback
const [width,height]=option('groesse','640x480').split('x').map(Number)
let browser
for(const channel of ['msedge','chrome']) try {browser=await chromium.launch({channel,args:['--enable-gpu','--force_high_performance_gpu']});break} catch(e) {console.error(channel,e.message.split('\n')[0])}
if(!browser) process.exit(1)
try {
  const page=await browser.newPage({viewport:{width,height}})
  const seen=new Set()
  const log=text=>{if(!seen.has(text) && seen.size<14) {seen.add(text);console.log(text.slice(0,1500))}}
  page.on('pageerror',e=>log('FEHLER '+e.message))
  page.on('console',m=>{if(['error','warning'].includes(m.type())) log(m.type()+' '+m.text())})
  await page.goto(`http://localhost:5305/lab/foes.html?${['webgl','hang'].filter(f=>flags.includes(f)).join('&')}`)
  await page.waitForFunction(()=>window.lab,null,{timeout:90000})
  console.log('Formen (ms, Dreiecke, Knochen):',JSON.stringify(await page.evaluate(()=>window.lab.build())))
  const shots=eval(await readFile(option('bilder',''),'utf8')),tiles=[]
  for(const {name,js} of shots){
    const result=await page.evaluate(`(async()=>{${js}})()`)
    if(result!==undefined) console.log(name,JSON.stringify(result))
    if(name.startsWith('-')) continue
    tiles.push(await page.screenshot({type:'jpeg',quality:92}))
  }
  if(!tiles.length) throw new Error('Keine Bilder')
  const columns=Math.min(tiles.length,Number(option('spalten','3'))),rows=Math.ceil(tiles.length/columns)
  await sharp({create:{width:width*columns,height:height*rows,channels:3,background:'#111'}})
    .composite(tiles.map((input,i)=>({input,left:i%columns*width,top:Math.floor(i/columns)*height}))).jpeg({quality:88}).toFile(out)
  console.log('gespeichert',out)
} finally {await browser.close()}
