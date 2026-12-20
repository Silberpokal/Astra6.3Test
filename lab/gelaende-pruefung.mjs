// Prüft Dörfer, Wasser und Begehbarkeit ohne Browser: node lab/gelaende-pruefung.mjs
import { createServer } from 'vite'
globalThis.self??=globalThis
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false,watch:null},appType:'custom',logLevel:'error',optimizeDeps:{noDiscovery:true}})
const B=await server.ssrLoadModule('/src/biomes.ts')
const {regions}=await server.ssrLoadModule('/src/contracts.ts'),{hamlets}=await server.ssrLoadModule('/src/hamlets.ts')
for(const h of hamlets){
  let lo=1e9,hi=-1e9,wrong=0,n=0
  for(let a=0;a<64;a++) for(let r=0;r<=120;r+=6){
    const x=h.x+Math.sin(a*Math.PI/32)*r,z=h.z+Math.cos(a*Math.PI/32)*r
    if(r<=h.radius-2){const y=B.wildHeight(x,z);lo=Math.min(lo,y);hi=Math.max(hi,y)}
    n++;if(B.biome(x,z)!==h.biome) wrong++
  }
  console.log(h.name.padEnd(13),'Höhe',lo.toFixed(2),'Unterschied',(hi-lo).toFixed(2),'falsches Biom %',(wrong/n*100).toFixed(1))
}
// Suchlauf auf 4-m-Gitter: von Ährenwind aus, nur Kanten unter der Kletterschwelle.
const size=4,left=-2760,top=-3700,w=1380,h=1480,limit=+(process.argv[2]??1)
const t=performance.now(),y=new Float32Array(w*h)
for(let j=0;j<h;j++) for(let i=0;i<w;i++) y[i+j*w]=B.wildHeight(left+i*size,top+j*size)
console.log('Raster s',((performance.now()-t)/1000).toFixed(1))
const id=(x,z)=>Math.round((x-left)/size)+Math.round((z-top)/size)*w
const seen=new Uint8Array(w*h),queue=new Int32Array(w*h)
let head=0,tail=0
const inside=k=>Math.abs(left+k%w*size)<188 && Math.abs(top+Math.floor(k/w)*size)<188
queue[tail++]=id(864,-368);seen[queue[0]]=1
while(head<tail){
  const k=queue[head++],i=k%w,j=Math.floor(k/w)
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const u=i+dx,v=j+dz,n=u+v*w
    if(u<0||v<0||u>=w||v>=h||seen[n]||inside(n)||Math.abs(y[n]-y[k])/size>limit) continue
    seen[n]=1;queue[tail++]=n
  }
}
const ok=(n,x,z)=>console.log(n.padEnd(18),seen[id(x,z)]?'erreichbar':'ABGESCHNITTEN')
for(const r of regions) ok(r.arena,r.x,r.z)
for(const p of hamlets) ok(p.name,p.x,p.z)
B.gates.forEach(([x,z],i)=>ok('Tor '+i,x,z))
const total=Array(10).fill(0),open=Array(10).fill(0),steep=Array(10).fill(0),wet=Array(10).fill(0)
for(let j=0;j<h-1;j+=2) for(let i=0;i<w-1;i+=2){
  const k=i+j*w,x=left+i*size,z=top+j*size,b=B.biome(x,z)
  total[b]++;open[b]+=seen[k];if(Math.hypot(y[k+1]-y[k],y[k+w]-y[k])/size>limit) steep[b]++
  if(B.waterAt(x,z)>y[k]) wet[b]++
}
for(let b=0;b<10;b++) console.log(regions[b].name.padEnd(17),'Fläche %',(total[b]/total.reduce((a,c)=>a+c)*100).toFixed(1),'erreichbar %',(open[b]/total[b]*100).toFixed(1),'steil %',(steep[b]/total[b]*100).toFixed(1),'Wasser %',(wet[b]/total[b]*100).toFixed(1))
await server.close()