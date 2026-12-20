// Fährt Nami im echten Spiel und macht Bilder.
// node lab/bewegung.mjs <url> <skript.mjs> [bildordner] [breite] [höhe] [touch]
// Das Skript exportiert default async ({page,context,shot,state,hold,run,key,tile,sheet}) => Ergebnis.
// Nach `await run(...)` steht die Spieluhr und läuft nur noch auf Befehl. So ist jede Bildrate exakt nachstellbar.
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
const [url,script,folder='.',width='1280',height='720',touch]=process.argv.slice(2)
let browser
for(const channel of ['msedge','chrome']) try {
  browser=await chromium.launch({channel,args:['--enable-gpu','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']})
  break
} catch(e) {console.error(channel,e.message.split('\n')[0])}
if(!browser) process.exit(1)
const seen=new Map()
const log=text=>{seen.set(text,(seen.get(text)??0)+1);if(seen.get(text)===1) console.log(text)}
try {
  const context=await browser.newContext({viewport:{width:+width,height:+height},hasTouch:!!touch,isMobile:!!touch,deviceScaleFactor:1})
  const page=await context.newPage()
  page.on('response',r=>{if(r.status()>=400) log(`HTTP ${r.status()} ${r.url()}`)})
  page.on('pageerror',e=>log(`FEHLER ${e.message}\n${(e.stack??'').split('\n').slice(1,4).join('\n')}`))
  page.on('console',m=>{if(['error','warning'].includes(m.type())) log(`${m.type()} ${m.text().slice(0,400)}`)})
  await page.addInitScript(()=>{
    const real=requestAnimationFrame.bind(window),now=performance.now.bind(performance)
    let time=0,queue=[],id=0
    const drive=window.drive={manual:false,
      next:()=>new Promise(real),/** Echte Zeit in ms. */wall:now,
      /** Ein Spielbild mit `ms` Abstand. */
      tick(ms) {time+=ms;const list=queue;queue=[];for(const [,f] of list) f(time)},
      /** Nur die Uhr weiterstellen, ohne Bild. */
      shift(ms) {time+=ms},
      async take() {
        if(drive.manual) return
        time=now();drive.manual=true
        // Das schon bestellte Bild noch abwarten, es stellt sich dann in die eigene Reihe.
        while(!queue.length) await drive.next()
      },
      async run(seconds,fps=60,each) {
        await drive.take()
        const n=Math.round(seconds*fps)
        for(let i=0;i<n;i++) {
          if(each?.(i/fps)===false) return i/fps
          drive.tick(1000/fps)
          if(i%3===2) await drive.next()
        }
        return seconds
      },
      key(code,on) {window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))}}
    performance.now=()=>drive.manual?time:now()
    window.requestAnimationFrame=f=>{if(!drive.manual) return real(f);queue.push([++id,f]);return -id}
  })
  // Scheitert schon das Laden, nicht bis zum Zeitablauf warten.
  const broken=new Promise((_,no)=>page.once('pageerror',e=>no(new Error('Laden abgebrochen: '+e.message))))
  broken.catch(()=>{})
  await page.goto(url)
  await Promise.race([broken,page.waitForFunction(()=>!document.querySelector('#loading') || /fehlgeschlagen/.test(document.querySelector('#loading').textContent),null,{timeout:150000})])
  const failed=await page.evaluate(()=>document.querySelector('#loading')?.textContent)
  if(failed) console.log('START',failed)
  const shot=name=>page.screenshot({path:`${folder}/${name}.png`})
  const state=()=>page.evaluate(()=>{const h=window.kazehana.hero;return {x:+h.position.x.toFixed(2),y:+h.position.y.toFixed(2),z:+h.position.z.toFixed(2),
    vy:+h.velocity.y.toFixed(2),v:+Math.hypot(h.velocity.x,h.velocity.z).toFixed(2),grounded:h.grounded,flying:h.flying,facing:+h.facing.toFixed(2)}})
  const hold=async(key,ms)=>{await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key)}
  const run=(seconds,fps=60)=>page.evaluate(([s,f])=>window.drive.run(s,f),[seconds,fps])
  const key=(code,on)=>page.evaluate(([c,o])=>window.drive.key(c,o),[code,on])
  let tiles=[]
  const sheets=[]
  /** Ausschnitt in die nächste Übersicht legen; ohne Ausschnitt das ganze Bild. */
  const tile=async(label,clip)=>{
    await page.evaluate(async()=>{await window.drive.next();await window.drive.next()})
    tiles.push({label,data:(await page.screenshot({type:'jpeg',quality:88,clip})).toString('base64')})
  }
  const sheet=(name,columns=4,tileWidth=320)=>{sheets.push({name,columns,tileWidth,tiles});tiles=[]}
  const {default:main}=await import(pathToFileURL(script).href)
  try {console.log(JSON.stringify(await main({page,context,shot,state,hold,run,key,tile,sheet}),null,1))}
  catch(e) {console.log('SKRIPT',e.stack)}
  if(tiles.length) sheet('rest')
  // Übersichten setzt eine leere Seite zusammen, wenn das Spiel schon zu ist.
  await page.close()
  if(sheets.length) {
    const paper=await context.newPage()
    for(const s of sheets) {
      await paper.setViewportSize({width:s.columns*s.tileWidth,height:400})
      await paper.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${s.columns},1fr);font:13px sans-serif">${s.tiles.map(t=>
        `<div style="position:relative"><img style="display:block;width:100%" src="data:image/jpeg;base64,${t.data}"><b style="position:absolute;left:3px;top:2px;color:#fff;background:#000a;padding:1px 4px">${t.label}</b></div>`).join('')}</body>`)
      await paper.screenshot({path:`${folder}/${s.name}.png`,fullPage:true})
    }
  }
} finally {await browser.close()}
