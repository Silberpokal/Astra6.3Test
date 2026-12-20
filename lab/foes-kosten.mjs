// Rechenzeit der Kreaturen im echten Spiel mit zwölf kämpfenden Gegnern und beim Anlegen einer Art.
// node lab/bewegung.mjs "http://localhost:5305/?debug" lab/foes-kosten.mjs <ordner>
export default async ({page,tile,sheet})=>{
  const out=await page.evaluate(async()=>{
    const k=window.kazehana,{enemies,hero}=k,{modelOf}=await import('/src/foes/pack.ts'),{kinds}=await import('/src/foes/index.ts'),clock=()=>performance.timeOrigin+Date.now(),r={}
    // `performance.now` steht im Prüfstand still, deshalb viele Aufrufe und Date.now.
    let a=clock()
    for(const kind of kinds) modelOf(kind)
    r['alle Formen bauen ms']=clock()-a
    hero.warp(30,240);await window.drive.run(1,20)
    enemies.clear();await window.drive.run(1,20)
    const cost=n=>{const s=clock();for(let i=0;i<n;i++) enemies.update(1/60,enemies.field.time+1/60);return +((clock()-s)/n).toFixed(3)}
    r['leer ms']=cost(400)
    const p=hero.position
    for(const [i,kind] of kinds.slice(0,12).entries()) enemies.spawn(kind.id,p.x+Math.sin(i)*9,p.z+Math.cos(i)*9)
    k.battle.state.life=1e6
    await window.drive.run(1.5,20)
    r['zwölf Gegner ms']=cost(400)
    r.gegner=enemies.field.foes.length
    k.battle.state.life=100
    return r
  })
  // Bildzeit ohne und mit Gruppe: echte Uhr, ohne Takt des Prüfstands.
  const frames=()=>page.evaluate(async()=>{const a=Date.now();await window.drive.run(3,30);return +((Date.now()-a)/90).toFixed(1)})
  await page.evaluate(()=>{window.kazehana.stage.mode='dialogue'})
  out['Bild mit Gruppe ms']=await frames()
  await tile('zwölf Gegner')
  await page.evaluate(async()=>{window.kazehana.enemies.clear();await window.drive.run(1,20)})
  out['Bild ohne Gruppe ms']=await frames()
  await tile('ohne')
  sheet('foes-kosten',2,640)
  return out
}
