// Karte des Blütenpasses aus terrain.ts samt Erreichbarkeit vom Dorfplatz: node lab/gelaende-pass.mjs <bild.png> [grenze]
import { createServer } from 'vite'
import sharp from 'sharp'
globalThis.self??=globalThis
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false,watch:null},appType:'custom',logLevel:'error',optimizeDeps:{noDiscovery:true}})
const G=await server.ssrLoadModule('/src/terrain.ts')
const R=260,n=2*R+1,limit=+(process.argv[3]??1),k2=2
const y=new Float32Array(n*n)
for(let j=0;j<n;j++) for(let i=0;i<n;i++) y[j*n+i]=G.floor(i-R,j-R)
const seen=new Uint8Array(n*n),q=new Int32Array(n*n);let a=0,b=0
q[b++]=(40+R)*n+R;seen[q[0]]=1
while(a<b){
  const k=q[a++],i=k%n,j=(k-i)/n
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const u=i+dx,v=j+dz,m=v*n+u
    if(u<0||v<0||u>=n||v>=n||seen[m]||Math.abs(y[m]-y[k])>limit||y[m]<=-.3) continue
    seen[m]=1;q[b++]=m
  }
}
const px=Buffer.alloc(n*n*3)
for(let j=0;j<n-1;j++) for(let i=0;i<n-1;i++){
  const k=j*n+i,dx=y[k+1]-y[k],dz=y[k+n]-y[k],x=i-R,z=j-R
  const l=Math.max(.1,Math.min(1.5,.35+(-dx*.6-dz*.6+.8)/Math.hypot(dx,dz,1)))*(.7+Math.min(.6,y[k]/160))
  let c=y[k]<=0?[40,110,160]:seen[k]?[120,180,100]:[180,100,90]
  if(G.trail(x,z)<1.2) c=[250,230,170]
  if(Math.max(Math.abs(x),Math.abs(z))===192) c=[255,255,0]
  if(G.cottages.some(([u,v])=>Math.abs(u-x)<4&&Math.abs(v-z)<4)) c=[255,40,40]
  for(let t=0;t<3;t++) px[k*3+t]=Math.min(255,c[t]*l)
}
await sharp(px,{raw:{width:n,height:n,channels:3}}).resize(n*k2,n*k2,{kernel:'nearest'}).png().toFile(process.argv[2])
for(const [name,x,z] of [['West',-200,28],['Ost',200,-28],['Süd',-8,200],['Nord',24,-200],['Windhaus',36,76],['Tor Windhaus',36,62]])
  console.log(name,y[(Math.round(z)+R)*n+Math.round(x)+R].toFixed(1),seen[(z+R)*n+x+R]?'erreichbar':'ABGESCHNITTEN')
let lo=1e9,hi=-1e9;for(let z=63;z<=89;z++) for(let x=23;x<=49;x++){const v=G.ground(x,z);lo=Math.min(lo,v);hi=Math.max(hi,v)}
console.log('Windhausplatz',lo.toFixed(2),hi.toFixed(2))
await server.close()