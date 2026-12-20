// Bilder einzelner Bauwerke: node lab/bauwerke.mjs <Zielordner> <aufnahmen.json> [webgl] [hang=.2]
// aufnahmen.json: [{"name":"windhaus","seed":1,"shots":[[[x,y,z],[x,y,z],52]]}]
import { createServer } from 'vite'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { readFileSync } from 'node:fs'
const [target,file,...flags]=process.argv.slice(2)
const jobs=JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const server=await createServer({server:{port:5303,strictPort:true,hmr:false,watch:null},logLevel:'error',
  cacheDir:'node_modules/.vite-bauwerke'})
await server.listen()
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu']})
try{
  const page=await browser.newPage({viewport:{width:1120,height:660}})
  page.on('pageerror',e=>console.log('FEHLER',e.message))
  page.on('console',m=>{if(['error','warning'].includes(m.type())) console.log(m.type(),m.text().slice(0,600))})
  await page.goto('http://localhost:5303/lab/bauwerke.html?'+flags.join('&'))
  await page.waitForFunction(()=>document.body.dataset.ready,null,{timeout:60000})
  console.log(await page.evaluate(()=>lab.backend()))
  const sheets=[]
  for(const {name,seed=1,shots} of jobs){
    try{
      const ms=await page.evaluate(([n,s])=>lab.show(n,s),[name,seed])
      for(const [eye,look,fov] of shots){
        await page.evaluate(([e,l,f])=>{lab.look(e,l,f);return lab.frames(5)},[eye,look,fov??52])
        sheets.push({name,png:await page.screenshot()})
      }
      const s=await page.evaluate(()=>lab.stats)
      console.log(name,seed,`${ms} ms Aufbau`,s.triangles,'Dreiecke mit Schatten',s.calls,'Aufrufe')
    }catch(e){console.log('FEHLER',name,e.message.split('\n').slice(0,5).join(' '))}
  }
  // Mehrere Bilder auf einen Bogen.
  const per=Number(process.env.PRO??4),cols=per===1?1:2,w=per===1?1120:840,h=Math.round(w*660/1120)
  for(let i=0;i<sheets.length;i+=per){
    const part=sheets.slice(i,i+per),rows=Math.ceil(part.length/cols)
    const layers=await Promise.all(part.map(async({png},k)=>({input:await sharp(png).resize(w,h).toBuffer(),left:(k%cols)*w,top:Math.floor(k/cols)*h})))
    const out=`${target}/bogen-${process.env.MARKE??''}${i/per}.png`
    await sharp({create:{width:w*cols,height:h*rows,channels:3,background:'#000'}}).composite(layers).png().toFile(out)
    console.log(out,part.map(p=>p.name).join(' | '))
  }
}finally{
  await browser.close()
  await server.close()
}
