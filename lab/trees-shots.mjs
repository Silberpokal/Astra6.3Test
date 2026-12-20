// Nimmt mehrere Ansichten der Pflanzenschau in einer einzigen Browsersitzung auf.
// node lab/trees-shots.mjs <Zielordner> <Aufträge> [webgl]
// Aufträge, durch Komma getrennt: <Biom>:<Ansicht>[:r][:<Art>]
//   Ansicht eye|near|far = Kontaktbogen aller Arten, wood|lod|row = ein Bild. r = Sonne im Rücken.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'
const [folder,jobs,mode]=process.argv.slice(2)
mkdirSync(folder,{recursive:true})
// Der Server darf gerade erst starten: auf seine erste Antwort warten.
for(let i=0;;i++) try {await fetch('http://localhost:5302/lab/trees.html');break} catch(e) {if(i>60) throw e;await new Promise(r=>setTimeout(r,250))}
let browser
for(const channel of ['msedge','chrome']) try {browser=await chromium.launch({channel,args:['--enable-gpu','--enable-unsafe-webgpu']});break} catch(e) {console.error(channel,e.message.split('\n')[0])}
if(!browser) process.exit(1)
try {
  const page=await browser.newPage({viewport:{width:480,height:480}})
  page.on('pageerror',e=>console.log('FEHLER',e.message))
  const seen=new Set()
  page.on('console',m=>{
    const text=m.text().slice(0,700)
    if(!['error','warning'].includes(m.type()) || seen.has(text) || seen.size>7 || /powerPreference|404/.test(text)) return
    seen.add(text)
    console.log(m.type(),text)
  })
  await page.goto(`http://localhost:5302/lab/trees.html?b=${jobs.split(':')[0]}${mode==='webgl'?'&webgl':''}`)
  await page.waitForFunction(()=>!document.querySelector('#loading') && window.show,null,{timeout:60000})
  console.log('Ausgabe',await page.evaluate(()=>window.backend))
  const frames=n=>page.evaluate(n=>new Promise(done=>{const step=()=>n-->0?requestAnimationFrame(step):done();step()}),n)
  const shot=async options=>{
    const list=await page.evaluate(v=>window.show(v),{only:-1,side:1,zoom:1,...options})
    await frames(5)
    return {list,image:await page.screenshot()}
  }
  for(const job of jobs.split(',')){
    const [b,view,...rest]=job.split(':'),side=rest.includes('r')?-1:1,only=rest.find(x=>/^\d+$/.test(x))
    const name=`${folder}/${job.replaceAll(':','-')}${mode==='webgl'?'-gl':''}.png`
    if(['wood','lod','row'].includes(view) || only) {
      await page.setViewportSize({width:1500,height:820})
      const {list,image}=await shot({b:+b,view:view==='row'?'eye':view,side,only:only?+only:-1})
      if(!only) console.log(b,list.join(' | '))
      await sharp(image).toFile(name)
      continue
    }
    await page.setViewportSize({width:480,height:480})
    const {list}=await shot({b:+b,view,side})
    console.log(b,list.join(' | '))
    const cells=[]
    for(let i=0;i<list.length;i++) cells.push({input:(await shot({b:+b,view,side,only:i})).image,left:i%4*484,top:Math.floor(i/4)*484})
    await sharp({create:{width:4*484,height:Math.ceil(list.length/4)*484,channels:3,background:'#111'}}).composite(cells).png().toFile(name)
  }
} finally {await browser.close()}
