// Zeichnet Geländekarten ohne Browser: node lab/gelaende-karte.mjs <zielordner> [x z breite meterProPixel name]
import { createServer } from 'vite'
import sharp from 'sharp'
globalThis.self??=globalThis
const [dir,...rest]=process.argv.slice(2)
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false,watch:null},appType:'custom',logLevel:'error',optimizeDeps:{noDiscovery:true}})
let t=performance.now()
const B=await server.ssrLoadModule('/src/biomes.ts')
console.log('Modul ms',Math.round(performance.now()-t))
const base=[[60,130,70],[150,62,48],[226,206,170],[190,220,240],[150,105,180],[205,170,70],[70,105,88],[220,120,115],[120,120,180],[90,48,120]]
async function map(cx,cz,width,step,name) {
  const n=Math.round(width/step),px=Buffer.alloc(n*n*3)
  const h=new Float32Array((n+1)*(n+1))
  t=performance.now()
  let lo=1e9,hi=-1e9
  for(let j=0;j<=n;j++) for(let i=0;i<=n;i++){
    const y=h[j*(n+1)+i]=B.wildHeight(cx+(i-n/2)*step,cz+(j-n/2)*step)
    lo=Math.min(lo,y);hi=Math.max(hi,y)
  }
  const ms=performance.now()-t
  let steep=0
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){
    const x=cx+(i-n/2)*step,z=cz+(j-n/2)*step,k=j*(n+1)+i
    const dx=(h[k+1]-h[k])/step,dz=(h[k+n+1]-h[k])/step
    const light=(-dx*.6-dz*.6+.8)/Math.hypot(dx,dz,1)
    const s=Math.max(.12,Math.min(1.5,.35+light))*(.72+Math.min(.5,h[k]/240))
    if(Math.hypot(dx,dz)>1.2) steep++
    const c=[0,0,0],w=B.mixture(x,z)
    for(let b=0;b<10;b++) for(let q=0;q<3;q++) c[q]+=w[b]*base[b][q]
    const road=B.route(x,z).d<Math.max(3,step*.8)
    for(let q=0;q<3;q++) px[(j*n+i)*3+q]=Math.min(255,road?[255,240,200][q]:c[q]*s)
  }
  await sharp(px,{raw:{width:n,height:n,channels:3}}).png().toFile(`${dir}/${name}.png`)
  console.log(name,'Höhe',lo.toFixed(1),hi.toFixed(1),'steil %',(steep/n/n*100).toFixed(1),'µs je Höhe',(ms*1000/(n+1)**2).toFixed(2))
}
if(rest.length) await map(+rest[0],+rest[1],+rest[2],+rest[3],rest[4])
else {
  await map(0,-700,6400,8,'welt')
  const R=(await server.ssrLoadModule('/src/contracts.ts')).regions
  // Je Biom ein Ausschnitt neben der Arena, in dem die Landform rein ist.
  const tiles=[]
  for(const [b,r] of R.entries()){await map(r.x,r.z,900,2.25,`biom-${b}`);tiles.push(`${dir}/biom-${b}.png`)}
  await sharp({create:{width:2000,height:800,channels:3,background:'#000'}})
    .composite(tiles.map((input,i)=>({input,left:i%5*400,top:Math.floor(i/5)*400}))).png().toFile(`${dir}/biome.png`)
}
await server.close()
