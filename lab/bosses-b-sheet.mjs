// Kontaktbogen: node lab/bosses-b-sheet.mjs <ziel.png> <spalten> <breite> bild1.png bild2.png …
import sharp from 'sharp'
const [out,cols,width,...files]=process.argv.slice(2)
const w=Number(width),h=Math.round(w*9/16),n=Number(cols)
const tiles=await Promise.all(files.map(async(f,i)=>({input:await sharp(f).resize(w,h).toBuffer(),left:i%n*w,top:Math.floor(i/n)*h})))
await sharp({create:{width:w*n,height:h*Math.ceil(files.length/n),channels:3,background:'#000'}}).composite(tiles).png().toFile(out)
