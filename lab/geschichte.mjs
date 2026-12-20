// Fährt eine Seite mit einer kleinen Schrittliste ab und speichert Bilder.
// node lab/geschichte.mjs <schritte.json> <ausgabeordner>
// Schritte: {"url":…,"size":[b,h],"touch":true} {"run":"js"} {"wait":ms} {"until":"js"} {"key":"e"} {"shot":"name"}
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
const [file,out]=process.argv.slice(2)
const steps=JSON.parse(await readFile(file,'utf8'))
let browser
for(const channel of ['msedge','chrome']) try {browser=await chromium.launch({channel,args:['--enable-gpu','--autoplay-policy=no-user-gesture-required']});break} catch(e) {console.error(channel,e.message.split('\n')[0])}
if(!browser) process.exit(1)
let page,context
const seen=new Map()
const note=text=>{const n=(seen.get(text)??0)+1;seen.set(text,n);if(n===1) console.log(text)}
try {
  for(const s of steps) {
    if(s.url) {
      const [width,height]=s.size??[1280,760]
      await context?.close()
      context=await browser.newContext({viewport:{width,height},hasTouch:!!s.touch,isMobile:!!s.touch,deviceScaleFactor:s.touch?2:1})
      page=await context.newPage()
      page.setDefaultTimeout(s.timeout??60000)
      page.on('pageerror',e=>note(`FEHLER ${e.message}\n${(e.stack??'').split('\n').slice(1,4).join('\n')}`))
      page.on('console',m=>{if(['error','warning'].includes(m.type())) note(`${m.type()} ${m.text().slice(0,400)}`)})
      await page.goto(s.url)
      await page.waitForFunction(()=>!document.querySelector('#loading') || /fehlgeschlagen/.test(document.querySelector('#loading').textContent),null,{timeout:180000})
    }
    if(s.reload) {
      await page.reload()
      await page.waitForFunction(()=>!document.querySelector('#loading') || /fehlgeschlagen/.test(document.querySelector('#loading').textContent),null,{timeout:180000})
    }
    if(s.run) {const r=await page.evaluate(s.run);if(r!==undefined && r!==null) console.log('»',JSON.stringify(r))}
    if(s.key) for(const k of [s.key].flat()) await page.keyboard.press(k)
    if(s.tap) await page.locator(s.tap).first().tap()
    if(s.click) await page.locator(s.click).first().click()
    if(s.until) await page.waitForFunction(s.until,null,{timeout:s.timeout??60000}).catch(async e=>{
      console.log('NICHT ERREICHT',s.until,e.message.split('\n')[0]);await page.screenshot({path:`${out}/fehlt.png`})})
    if(s.wait) await page.waitForTimeout(s.wait)
    if(s.shot) await page.screenshot({path:`${out}/${s.shot}.png`})
  }
} finally {
  for(const [text,n] of seen) if(n>1) console.log(`${n}×`,text.split('\n')[0].slice(0,160))
  await browser.close()
}
