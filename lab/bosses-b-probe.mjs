// Mehrere Bilder in einem Seitenaufruf. Nur für den Chat bosse-b.
// node lab/bosses-b-probe.mjs <url> <schritte.json> <bildordner>
// Schritt: {"run":"javascript","wait":ms,"until":"javascript","shot":"name"}
import { readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
const [url,file,folder]=process.argv.slice(2)
const steps=JSON.parse(readFileSync(file,'utf8'))
mkdirSync(folder,{recursive:true})
let browser
for(const channel of ['msedge','chrome']) try {browser=await chromium.launch({channel,args:['--enable-gpu','--enable-unsafe-webgpu']});break} catch(e) {console.error(channel,e.message.split('\n')[0])}
if(!browser) process.exit(1)
const seen=new Map()
const say=(...a)=>{const s=a.join(' ').slice(0,900),n=(seen.get(s)??0)+1;seen.set(s,n);if(n===1) console.log(s)}
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>say('FEHLER',e.message,e.stack?.split('\n').slice(1,4).join(' | ')))
  page.on('console',m=>{if(['error','warning'].includes(m.type())) say(m.type(),m.text())})
  await page.goto(url)
  await page.waitForFunction(()=>!document.querySelector('#loading') || /fehlgeschlagen/.test(document.querySelector('#loading').textContent),null,{timeout:120000})
  for(const step of steps){
    if(step.run){
      const r=await page.evaluate(step.run)
      if(r!==undefined && r!==null) console.log('Ergebnis',JSON.stringify(r))
    }
    if(step.until) await page.waitForFunction(step.until,null,{timeout:step.limit??30000}).catch(()=>console.log('Zeit abgelaufen:',step.until))
    if(step.wait) await page.waitForTimeout(step.wait)
    if(step.shot) await page.screenshot({path:join(folder,`${step.shot}.png`)})
  }
} catch(e) {console.log('ABBRUCH',e.message)}
finally {
  await browser.close()
  for(const [s,n] of seen) if(n>1) console.log(`${n}×`,s.slice(0,120))
}
