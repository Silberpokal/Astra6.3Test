// Jede Art im echten Spiel aus der Nähe, in ihrem Biom und dessen Licht.
// node lab/bewegung.mjs "http://localhost:5305/?debug" lab/foes-portrait.mjs <ordner>
export default async ({page,tile,sheet})=>{
  await page.addStyleTag({content:'.lil-gui,#hud,#objective,#place{display:none!important}'})
  const out=await page.evaluate(async()=>{
    const k=window.kazehana,{biome}=await import('/src/biomes.ts'),spots=[]
    for(const kind of k.enemies.kinds) {
      let best=null
      for(let u=-26;u<26;u++) for(let v=-26;v<26;v++){const c=k.enemies.territory.at(u,v);if(c?.group.includes(kind.id) && (kind.biome<0 || biome(c.x,c.z)===kind.biome) && (!best || Math.hypot(c.x,c.z)<Math.hypot(best.x,best.z))) best=c}
      spots.push({id:kind.id,x:best.x,z:best.z,b:biome(best.x,best.z)})
    }
    return window.spots=spots
  })
  for(const s of out) {
    await page.evaluate(async s=>{
      const k=window.kazehana,{stage,enemies}=k
      stage.mode='free';stage.shot=null
      enemies.clear()
      k.hero.warp(s.x,s.z+6.5);await window.drive.run(1.4,20)
      stage.mode='dialogue'
      const [f]=enemies.spawn(s.id,s.x,s.z)
      k.hero.face(0,true)
      await window.drive.run(1.6,30)
      if(f.buried) {f.bury(false);await window.drive.run(.8,30)}
      const p=f.position,h=f.height,w=Math.max(1.9,h*1.25),a=f.yaw+.6
      stage.shot={eye:p.clone().set(p.x+Math.sin(a)*w*1.75,p.y+h*.62+.25,p.z+Math.cos(a)*w*1.75),look:p.clone().setY(p.y+h*.5),fov:44,blend:0}
      // Nie unter den Hang rutschen.
      stage.shot.eye.y=Math.max(stage.shot.eye.y,enemies.field.surface(stage.shot.eye.x,stage.shot.eye.z)+.5)
      await window.drive.run(.4,30)
    },s)
    await tile(s.id+' · Biom '+s.b)
  }
  sheet('foes-portrait'+(process.env.NAME??''),4,480)
  return out.length
}
