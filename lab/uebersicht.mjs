// Ein Bild je Biom auf einem Bogen. Nur für die Projektleitung, einmal je Etappe.
// node lab/uebersicht.mjs <url mit ?debug&alles> <bogen.jpg>
import { chromium } from 'playwright'
import { regions } from '../src/contracts.ts'
const [url,image]=process.argv.slice(2)
let browser
for(const channel of ['msedge','chrome']) try {browser=await chromium.launch({channel,args:['--enable-gpu']});break} catch(e) {console.error(channel,e.message.split('\n')[0])}
if(!browser) process.exit(1)
try {
  const page=await browser.newPage({viewport:{width:960,height:540}}),seen=new Map(),tiles=[]
  const note=text=>{const t=text.replace(/\s+/g,' ').slice(0,190);seen.set(t,(seen.get(t)??0)+1)}
  page.on('pageerror',e=>note(`FEHLER ${e.message}`))
  page.on('console',m=>{if(['error','warning'].includes(m.type()) && !/powerPreference|AudioContext/.test(m.text())) note(`${m.type()} ${m.text()}`)})
  await page.goto(url)
  await page.waitForFunction(()=>!document.querySelector('#loading') || /fehlgeschlagen/.test(document.querySelector('#loading').textContent),null,{timeout:90000})
  await page.addStyleTag({content:'.lil-gui,#hud,#place,output{display:none!important}'})
  for(const {name,x,z} of regions) {
    const start=Date.now()
    const height=await page.evaluate(([x,z])=>{const {hero}=window.kazehana;hero.warp(x+105,z+120);hero.input.view.yaw=-.72;return hero.position.y},[x,z])
    const full=await page.waitForFunction(()=>window.kazehana.stream.pending===0,null,{timeout:45000}).then(()=>true,()=>false)
    await page.evaluate(async()=>{for(let i=0;i<40;i++) await new Promise(requestAnimationFrame)})
    tiles.push({name,data:(await page.screenshot({type:'jpeg',quality:82})).toString('base64')})
    console.log(`${name}: Höhe ${height.toFixed(0)} m, ${full?'geladen':'NICHT fertig geladen'} nach ${((Date.now()-start)/1000).toFixed(1)} s`)
  }
  for(const [text,n] of seen) console.log(`${n}x ${text}`)
  const sheet=await browser.newPage({viewport:{width:1600,height:2250}})
  await sheet.setContent(`<style>body{margin:0;display:grid;grid-template-columns:1fr 1fr;background:#111;font:600 22px sans-serif;color:#fff}figure{margin:0;position:relative}img{width:100%;display:block}figcaption{position:absolute;left:10px;top:8px;text-shadow:0 0 6px #000,0 0 3px #000}</style>${tiles.map(t=>`<figure><img src="data:image/jpeg;base64,${t.data}"><figcaption>${t.name}</figcaption></figure>`).join('')}`)
  await sheet.screenshot({path:image,type:'jpeg',quality:85,fullPage:true})
} finally {await browser.close()}
