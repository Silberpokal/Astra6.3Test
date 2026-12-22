// Kurzer Starttest: npm run build && npm test
// Startet den Bau, wartet auf das Titelbild, beginnt das Spiel, überspringt den Prolog und achtet auf Fehler.
// `npm test -- --webgl` prüft den zweiten Grafikweg. Mehr nicht: Gespielt wird von Hand.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const webgl=process.argv.includes('--webgl')
const server=await preview({preview:{port:4179,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL,args:['--enable-gpu','--enable-unsafe-webgpu','--mute-audio']})
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  await page.goto(`http://127.0.0.1:4179/?debug${webgl?'&webgl':''}`)
  await page.waitForFunction(()=>window.kazehana && !document.querySelector('#loading'),null,{timeout:120000})
  assert.equal(await page.evaluate(()=>window.kazehana.stage.mode),'title','Titelbild fehlt')
  await page.click('#begin')
  await page.waitForFunction(()=>window.kazehana.stage.mode==='cinematic',null,{timeout:20000})
  await page.waitForTimeout(1500)
  await page.keyboard.press('Tab')
  await page.waitForFunction(()=>window.kazehana.stage.mode==='free' && window.kazehana.story.state.scene===1,null,{timeout:30000})
  assert.deepEqual(errors,[],'Fehler in der Konsole')
  console.log('Start, Titelbild und Prolog laufen ohne Fehler.')
} finally {
  await browser.close()
  await server.close()
}
