// Prüft die Regeln der Lager und Überfälle im echten Spiel.
// node lab/bewegung.mjs "http://localhost:5305/?debug" lab/foes-regeln.mjs <ordner>
export default async ({page,tile,sheet})=>{
  const out={}
  const ask=(name,fn,arg)=>page.evaluate(fn,arg).then(v=>{out[name]=v})
  await page.addStyleTag({content:'.lil-gui{display:none!important}'})
  await page.evaluate(async()=>{
    const {on}=await import('/src/contracts.ts'),{biome}=await import('/src/biomes.ts')
    const k=window.kazehana
    window.downs=[]
    on('foe:down',e=>window.downs.push(e))
    window.alive=()=>k.enemies.field.foes.filter(f=>f.alive)
    window.modes=()=>window.alive().map(f=>f.kind.id+':'+f.mode).join(' ')
    window.next=(b,n=1)=>{const l=[];for(let u=-26;u<26;u++) for(let v=-26;v<26;v++){const c=k.enemies.territory.at(u,v);if(c && c.group.length>=n && biome(c.x,c.z)===b) l.push(c)};return l.sort((p,q)=>Math.hypot(p.x,p.z)-Math.hypot(q.x,q.z))[0]}
    window.blow=(f,damage=999)=>f.hit({damage,poise:30,from:k.hero.position,push:3,weapon:0,finisher:false})
  })
  // Start, Dorf und Windhaus bleiben leer.
  await ask('leer am Start',async()=>{const k=window.kazehana,r=[];for(const [x,z] of [[0,40],[36,60],[120,30]]){k.hero.warp(x,z);await window.drive.run(1.5,20);r.push(window.alive().length)}return r})
  await ask('leer im Dorf',async()=>{const {hamlets}=await import('/src/hamlets.ts'),k=window.kazehana,r=[];for(const h of hamlets.slice(0,3)){k.hero.warp(h.x,h.z);await window.drive.run(1.2,20);r.push(Math.min(99,...window.alive().map(f=>Math.hypot(f.home.x-h.x,f.home.z-h.z)-h.radius))|0)}return r})
  // Überfall der Geschichte: stehen im Dialog, greifen danach an, höchstens zwei zugleich.
  await ask('überfall im dialog',async()=>{
    const k=window.kazehana,c=window.next(0)
    k.hero.warp(c.x+170,c.z);await window.drive.run(1,20)
    k.enemies.clear();await window.drive.run(1,20)
    k.stage.mode='dialogue'
    const p=k.hero.position
    window.group=[...k.enemies.spawn('klinge',p.x,p.z-9,2),...k.enemies.spawn('fetzen',p.x+4,p.z-8,4)]
    k.hero.input.view.yaw=0
    await window.drive.run(4,30)
    return {staged:k.enemies.staged,modes:window.modes(),attacks:window.alive().some(f=>f.attacking),life:k.battle.state.life,nah:Math.min(...window.group.map(f=>f.position.distanceTo(p))).toFixed(1)}
  })
  await tile('Dialog: sie warten')
  await ask('danach frei',async()=>{
    const k=window.kazehana
    k.stage.mode='free'
    let most=0,attacks=0,before=new Set(),first=null,t=0
    await window.drive.run(14,30,()=>{
      t+=1/30
      k.battle.state.life=100
      const now=window.alive().filter(f=>f.attacking)
      most=Math.max(most,now.length)
      for(const f of now) if(!before.has(f)){attacks++;first??=t}
      before=new Set(now)
    })
    return {gleichzeitig:most,angriffe:attacks,'erster nach s':first?.toFixed(1)}
  })
  await tile('Überfall frei')
  await ask('siege',async()=>{
    const before=window.downs.length
    for(const f of window.group) window.blow(f)
    const done=window.group.every(f=>!f.alive)
    await window.drive.run(2.2,30)
    return {alle:done,meldungen:window.downs.slice(before).map(d=>d.kind).join(),ort:window.downs.at(-1),übrig:window.kazehana.enemies.field.foes.filter(f=>f.staged).length}
  })
  // Lager: still in Dialog, weg bei Boss, Szene und Training.
  for(const mode of ['dialogue','boss','cinematic','training']) await ask('lager in '+mode,async mode=>{
    const k=window.kazehana,c=window.next({dialogue:3,boss:5,cinematic:8,training:7}[mode],2)
    k.stage.mode='free'
    k.hero.warp(c.x+30,c.z);await window.drive.run(2,20)
    const vorher=window.modes()
    k.stage.mode=mode
    await window.drive.run(1.6,20)
    const r={vorher,nachher:window.modes()}
    k.stage.mode='free'
    return r
  },mode)
  // Besiegtes Lager bleibt lange leer, auch wenn Nami kurz weggeht; nach der Ruhezeit kommt es wieder.
  await ask('wiederkehr',async()=>{
    // Das Suchen räumt den Speicher der Lager auf: danach über die Zelle neu holen.
    const k=window.kazehana,{field,territory}=k.enemies,far=window.next(0,2),c=territory.at(Math.floor(far.x/84),Math.floor(far.z/84)),near=()=>window.alive().filter(f=>f.home.x===c.x && f.home.z===c.z).length,r={}
    k.hero.warp(c.x+30,c.z);await window.drive.run(2,20)
    r.da=near()
    for(const f of window.alive().filter(f=>f.home.x===c.x)) window.blow(f)
    await window.drive.run(2.5,20)
    r.besiegt=near();r.frist=Math.round(c.until-field.time)
    k.hero.warp(c.x+400,c.z);await window.drive.run(1.5,20)
    k.hero.warp(c.x+30,c.z);await window.drive.run(2,20)
    r['kurz weg']=near()
    k.hero.warp(c.x+400,c.z);await window.drive.run(1.5,20)
    c.until=field.time
    k.hero.warp(c.x+60,c.z);await window.drive.run(2,20)
    r['nach der Ruhezeit']=near()
    return r
  })
  // Höhere Biome sind stärker.
  await ask('stärke',async()=>{
    const k=window.kazehana,r={}
    for(const b of [0,5,9,4]){const c=window.next(b);k.enemies.clear();k.hero.warp(c.x+30,c.z);await window.drive.run(.4,20);const [f]=k.enemies.spawn('klinge',c.x+24,c.z);r[b]=[f.max,+f.might.toFixed(2)]}
    return r
  })
  await page.evaluate(async()=>{const k=window.kazehana,c=window.next(5,2);k.hero.warp(c.x+400,c.z);await window.drive.run(1,20);k.hero.warp(c.x+32,c.z);await window.drive.run(2,20)})
  await ask('niederlage',async()=>{
    const k=window.kazehana,{emit}=await import('/src/contracts.ts'),vorher=window.alive().length
    emit('player:down');await window.drive.run(1.5,20)
    return {vorher,nachher:window.alive().length}
  })
  await ask('grenze',async()=>{
    const k=window.kazehana;let most=0
    const c=window.next(5,2);k.hero.warp(c.x,c.z+40)
    await window.drive.run(6,20,()=>{most=Math.max(most,k.enemies.field.foes.length)})
    return most
  })
  sheet('foes-regeln',2,640)
  return out
}
