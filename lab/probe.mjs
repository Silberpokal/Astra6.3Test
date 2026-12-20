// Lädt eine Seite im vorhandenen Edge oder Chrome und speichert ein Bild.
// node lab/probe.mjs <url> <bild.png> [javascript, das vor dem Bild läuft]
import { chromium } from 'playwright'
const [url,image,script]=process.argv.slice(2)
let browser
for(const channel of ['msedge','chrome']) try {browser=await chromium.launch({channel,args:['--enable-gpu']});break} catch(e) {console.error(channel,e.message.split('\n')[0])}
if(!browser) process.exit(1)
try {
  const page=await browser.newPage({viewport:{width:1280,height:760}})
  page.on('pageerror',e=>console.log('FEHLER',e.message))
  page.on('console',m=>{if(['error','warning'].includes(m.type())) console.log(m.type(),m.text())})
  await page.goto(url)
  await page.waitForFunction(()=>!document.querySelector('#loading') || /fehlgeschlagen/.test(document.querySelector('#loading').textContent),null,{timeout:90000})
  if(script) console.log('Ergebnis',JSON.stringify(await page.evaluate(script)))
  await page.waitForTimeout(1500)
  await page.screenshot({path:image})
} finally {await browser.close()}
