// Prüft einen Boss im Labor. Startet und beendet seinen eigenen Server.
//   node lab/boss.mjs <nummer> <bild.png> [bogen|kampf]
// bogen: Übersicht aus Auftritt, Gestalt, Angriffen, Phasenwechsel, Ende.   kampf: nur Ablauf ohne Bild, schnell.
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'
import sharp from 'sharp'
const [index='0',out='/tmp/boss.png',what='bogen']=process.argv.slice(2),port=5500+Number(index)
const server=spawn('npx',['vite','--config','lab/boss.vite.ts','--port',String(port),'--strictPort','--host','127.0.0.1'],{stdio:'ignore',detached:true})
const pause=ms=>new Promise(r=>setTimeout(r,ms)),w=560,h=315,tiles=[]
let browser
try {
  await pause(2500)
  browser=await chromium.launch({executablePath:process.env.CHROME??'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio']})
  const page=await browser.newPage({viewport:{width:w,height:h}}),seen=new Map()
  const say=t=>{const k=t.slice(0,600);if(!seen.has(k)) console.log(k);seen.set(k,1)}
  page.on('pageerror',e=>say('FEHLER '+(e.stack??e.message)))
  page.on('console',m=>{if(m.type()==='error' || m.type()==='warning' && !/GL Driver|AudioContext/.test(m.text())) say(m.type()+' '+m.text())})
  await page.goto(`http://127.0.0.1:${port}/lab/bosse-a.html?boss=${index}&webgl`,{timeout:90000})
  await page.waitForFunction(()=>window.lab,null,{timeout:120000})
  const shot=async name=>{
    await page.evaluate(()=>{lab.draw()})
    const buffer=await page.screenshot({timeout:120000})
    const label=Buffer.from(`<svg width="${w}" height="26"><rect width="${w}" height="26" fill="#000a"/><text x="8" y="18" fill="#fff" font-size="15" font-family="sans-serif">${name}</text></svg>`)
    tiles.push(await sharp(buffer).composite([{input:label,left:0,top:0}]).toBuffer())
  }
  await page.evaluate(i=>lab.frame.begin(i),Number(index))
  await page.waitForFunction(()=>lab.stage.boss,null,{timeout:60000})
  if(what==='bogen') {
    // Auftritt: alle 1,5 s ein Bild
    for(let i=0;i<14;i++) {
      const act=await page.evaluate(()=>{lab.run(i0());return lab.frame.act;function i0(){return 1.5}})
      if(act!=='intro') break
      await shot(`Auftritt ${((i+1)*1.5).toFixed(1)} s`)
    }
  }
  await page.evaluate(()=>{for(let i=0;i<60 && lab.frame.act==='intro';i++) lab.run(.5);lab.guard('dodge')})
  if(what==='bogen') for(const [name,x,z,y] of [['vorn',3,24,4],['Seite',24,4,5],['nah',8,11,3]]) {
    await page.evaluate(([x,z,y])=>{const b=lab.frame.boss.position,p=lab.site;lab.own(true);lab.eye.set(b.x+x,lab.y+y,b.z+z);lab.look.set(b.x,lab.y+4.5,b.z)},[x,z,y])
    await shot(`Gestalt ${name}`)
  }
  // Kampf: Nami umkreist den Boss, schlägt zu, und jeder neue Angriff wird einmal beim Ansagen und einmal beim Einschlag gezeigt.
  const report={angriffe:{},phasen:[],sekunden:0,brüche:0}
  for(let step=0;step<(what==='bogen'?1400:2400);step++) {
    const r=await page.evaluate(({step})=>{
      const b=lab.frame.boss,s=lab.stage
      if(!b) return {act:lab.frame.act,done:true}
      const a=step*.021,d=10+6*Math.sin(step*.013)
      lab.position.set(b.position.x+Math.sin(a)*d,lab.y,b.position.z+Math.cos(a)*d)
      const cx=lab.position.x-lab.site.x,cz=lab.position.z-lab.site.z,cr=Math.hypot(cx,cz)
      if(cr>25){lab.position.x=lab.site.x+cx/cr*25;lab.position.z=lab.site.z+cz/cr*25}
      if(lab.frame.act==='fight' && step%4===0) lab.hit(9,7,b.broken)
      lab.run(.15)
      return {act:lab.frame.act,cast:s.boss?.cast??'',charge:s.boss?.charge??0,phase:s.boss?.phase,hp:s.boss?.hp,broken:b.broken,finite:[b.position.x,b.position.y,b.position.z].every(Number.isFinite)}
    },{step})
    report.sekunden+=.15
    if(r.finite===false) {say('FEHLER: Position ist keine Zahl');break}
    if(r.phase && !report.phasen.includes(r.phase)) {report.phasen.push(r.phase);if(what==='bogen' && r.phase>1) {await page.evaluate(()=>{lab.own(false);lab.run(.8)});await shot(`Phase ${r.phase}`)}}
    if(r.cast && r.act==='fight') {
      const n=report.angriffe[r.cast]=(report.angriffe[r.cast]??0)+1
      if(n===1 && what==='bogen') {
        await page.evaluate(()=>{const b=lab.frame.boss.position,q=lab.position,dx=q.x-b.x,dz=q.z-b.z,l=Math.hypot(dx,dz)||1
          lab.own(true);lab.eye.set(q.x+dx/l*9+dz/l*5,lab.y+7,q.z+dz/l*9-dx/l*5);lab.look.set(b.x,lab.y+3.5,b.z)
          for(let i=0;i<40 && (lab.stage.boss?.charge??1)<.85 && lab.stage.boss?.cast;i++) lab.run(.05)})
        await shot(`${r.cast} · Ansage`)
        await page.evaluate(()=>lab.run(.4))
        await shot(`${r.cast} · danach`)
      }
    }
    if(r.act==='outro') {
      report.ende=true
      if(what==='bogen') {await page.evaluate(()=>{lab.own(false);lab.run(1.5)});await shot('Ende 1,5 s');await page.evaluate(()=>lab.run(2.5));await shot('Ende 4 s')}
      await page.evaluate(()=>{for(let i=0;i<60 && lab.frame.act==='outro';i++) lab.run(.5)})
      break
    }
    if(r.done) break
  }
  report.sekunden=Math.round(report.sekunden)
  report.schluss=await page.evaluate(()=>({act:lab.frame.act,mode:lab.stage.mode,objekte:lab.scene.children.length}))
  console.log(JSON.stringify(report,null,1))
  if(tiles.length) {
    const cols=4
    await sharp({create:{width:w*cols,height:h*Math.ceil(tiles.length/cols),channels:3,background:'#111'}})
      .composite(tiles.map((input,i)=>({input,left:i%cols*w,top:Math.floor(i/cols)*h}))).jpeg({quality:82}).toFile(out.replace(/\.png$/,'.jpg'))
    console.log('Bogen:',out.replace(/\.png$/,'.jpg'),tiles.length,'Bilder')
  }
} finally {
  await browser?.close()
  try {process.kill(-server.pid)} catch {}
}
