// Bilder aus dem Boss-Labor oder dem Spiel. Nur für den Chat bosse-a.
// node lab/bosse-a.mjs <url> <schritte.mjs> <bildordner> [breite] [höhe]
// Schritte: export default [{run:()=>…, until:()=>…, limit:ms, shot:'name'}], Code läuft in der Seite.
// Mehrere Bilder kommen zusätzlich als ein Bogen `bogen.png`.
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import sharp from 'sharp'
const [url,file,folder,w=1280,h=720]=process.argv.slice(2)
const {default:steps}=await import(pathToFileURL(resolve(file)))
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--enable-unsafe-webgpu']})
const seen=new Map(),shots=[]
const say=(...a)=>{const s=a.join(' ').slice(0,700),n=(seen.get(s)??0)+1;seen.set(s,n);if(n===1) console.log(s)}
try {
  const page=await browser.newPage({viewport:{width:+w,height:+h}})
  page.setDefaultTimeout(180000)
  page.on('pageerror',e=>say('FEHLER',e.message,e.stack?.split('\n').slice(1,5).join(' | ')))
  page.on('console',m=>{if(['error','warning'].includes(m.type())) say(m.type(),m.text())})
  await page.goto(url)
  await page.waitForFunction(()=>!document.querySelector('#loading') || /fehlgeschlagen/.test(document.querySelector('#loading').textContent),null,{timeout:180000})
  for(const step of steps) {
    if(step.run) {
      const r=await page.evaluate(step.run,step.with)
      if(r!==undefined && r!==null) console.log('→',JSON.stringify(r))
    }
    if(step.press) await page.keyboard.press(step.press)
    if(step.until) await page.waitForFunction(step.until,null,{timeout:step.limit??30000}).catch(()=>console.log('Zeit abgelaufen:',String(step.until)))
    if(step.shot) {
      const path=join(folder,`${step.shot}.png`)
      await page.screenshot({path})
      shots.push(path)
    }
  }
  if(shots.length>1) {
    const cols=shots.length>4?3:2,cw=Math.round(1800/cols),ch=Math.round(cw*h/w)
    const tiles=await Promise.all(shots.map(p=>sharp(p).resize(cw,ch).toBuffer()))
    await sharp({create:{width:cw*cols,height:ch*Math.ceil(shots.length/cols),channels:3,background:'#111'}})
      .composite(tiles.map((input,i)=>({input,left:i%cols*cw,top:Math.floor(i/cols)*ch}))).png().toFile(join(folder,'bogen.png'))
  }
} catch(e) {console.log('ABBRUCH',e.message)}
finally {
  await browser.close()
  for(const [s,n] of seen) if(n>1) console.log(`${n}×`,s.slice(0,140))
}
