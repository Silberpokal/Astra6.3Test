// Bilder aus dem Kampflabor oder dem Spiel.
// node lab/combat.mjs <url> <schritte.mjs> <bildordner> [breite] [höhe]
// Schritte: export default [{run:()=>…, with:…, shot:'name', profile:['datei.ts']}]; der Code läuft in der Seite. Alle Bilder kommen zusätzlich als `bogen.png`.
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import sharp from 'sharp'
const [url,file,folder,w=960,h=640,columns=4]=process.argv.slice(2)
const {default:steps}=await import(pathToFileURL(resolve(file)))
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--enable-unsafe-webgpu']})
const seen=new Map(),shots=[]
const say=(...a)=>{const s=a.join(' ').slice(0,900),n=(seen.get(s)??0)+1;seen.set(s,n);if(n===1) console.log(s)}
/** Rechenzeit je Datei in ms, mit allem, was sie aufruft: gezählt wird die innerste der genannten Dateien im Aufrufstapel. */
async function profile(page,files) {
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.setSamplingInterval',{interval:400})
  await cdp.send('Profiler.start')
  return async()=>{
    const {profile:{nodes,samples,timeDeltas}}=await cdp.send('Profiler.stop')
    const owner=new Map(),parent=new Map(),name=new Map(),sum={}
    for(const n of nodes) {name.set(n.id,n);for(const c of n.children??[]) parent.set(c,n.id)}
    for(const n of nodes) {
      let id=n.id,found=/^\((idle|program|garbage collector)\)$/.test(n.callFrame.functionName)?n.callFrame.functionName:''
      while(!found && id!==undefined) {const url=name.get(id).callFrame.url;found=files.find(f=>url.includes('/'+f))??'';id=parent.get(id)}
      owner.set(n.id,found || 'übrig')
    }
    samples.forEach((id,i)=>{const k=owner.get(id);sum[k]=(sum[k]??0)+timeDeltas[i]/1000})
    return Object.fromEntries(Object.entries(sum).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,Math.round(v)]))
  }
}
try {
  const page=await browser.newPage({viewport:{width:+w,height:+h}})
  page.setDefaultTimeout(120000)
  page.on('pageerror',e=>say('FEHLER',e.message,e.stack?.split('\n').slice(1,5).join(' | ')))
  page.on('console',m=>{if(['error','warning'].includes(m.type())) say(m.type(),m.text())})
  await page.goto(url)
  await page.waitForFunction(()=>!document.querySelector('#loading') || /fehlgeschlagen/.test(document.querySelector('#loading').textContent))
  for(const step of steps) {
    if(step.run) {
      const stop=step.profile?await profile(page,step.profile):null
      const r=await page.evaluate(step.run,step.with)
      if(stop) console.log('Profil',JSON.stringify(await stop()))
      if(r!==undefined && r!==null) console.log(step.shot??'→',JSON.stringify(r))
    }
    if(step.press) await page.keyboard.press(step.press)
    if(step.down) await page.keyboard.down(step.down)
    if(step.up) await page.keyboard.up(step.up)
    if(step.until) await page.waitForFunction(step.until,null,{timeout:step.limit??30000}).catch(()=>console.log('Zeit abgelaufen:',String(step.until)))
    if(step.shot) {
      const path=join(folder,`${step.shot}.png`)
      await page.screenshot({path})
      shots.push(path)
    }
  }
  if(shots.length>1) {
    const cols=+columns,cw=Math.round(1900/cols),ch=Math.round(cw*h/w)
    const tiles=await Promise.all(shots.map(p=>sharp(p).resize(cw,ch).toBuffer()))
    await sharp({create:{width:cw*cols,height:ch*Math.ceil(shots.length/cols),channels:3,background:'#111'}})
      .composite(tiles.map((input,i)=>({input,left:i%cols*cw,top:Math.floor(i/cols)*ch}))).png().toFile(join(folder,'bogen.png'))
  }
} catch(e) {console.log('ABBRUCH',e.message)}
finally {
  await browser.close()
  for(const [s,n] of seen) if(n>1) console.log(`${n}×`,s.slice(0,140))
}
