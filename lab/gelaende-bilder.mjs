// Bilder aus dem Prüfstand: node lab/gelaende-bilder.mjs <zielordner> [webgl] [name:x,z,yaw,up,back,pitch ...]
import { chromium } from 'playwright'
import sharp from 'sharp'
const [dir,...rest]=process.argv.slice(2),webgl=rest[0]==='webgl'
if(webgl) rest.shift()
let browser
for(const channel of ['msedge','chrome']) try {browser=await chromium.launch({channel,args:['--enable-gpu']});break} catch(e) {console.error(channel,e.message.split('\n')[0])}
const seen=new Set()
const note=(a,b)=>{const k=a+b.slice(0,300);if(!seen.has(k)){seen.add(k);console.log(a,b.slice(0,900))}}
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>note('FEHLER',e.message))
  page.on('console',m=>{if(['error','warning'].includes(m.type())) note(m.type(),m.text())})
  page.on('response',r=>{if(r.status()>=400) note('HTTP',`${r.status()} ${r.url()}`)})
  await page.goto(`http://localhost:5301/lab/gelaende.html${webgl?'?webgl':''}`)
  await page.waitForFunction(()=>window.lab,null,{timeout:60000})
  console.log('Gelände ms',await page.evaluate(()=>lab.build),'WebGPU',await page.evaluate(()=>lab.gpu))
  const sheet=[]
  for(const shot of rest){
    const [name,args]=shot.split(':')
    console.log(name,JSON.stringify(await page.evaluate(a=>lab.view(...a),args.split(',').map(Number))))
    const image=await page.screenshot({path:`${dir}/${name}.png`})
    sheet.push(await sharp(image).resize(800,450).toBuffer())
  }
  const rows=Math.ceil(sheet.length/2)
  await sharp({create:{width:1600,height:rows*450,channels:3,background:'#000'}})
    .composite(sheet.map((input,i)=>({input,left:i%2*800,top:Math.floor(i/2)*450}))).jpeg({quality:88}).toFile(`${dir}/bogen.jpg`)
} finally {await browser.close()}
