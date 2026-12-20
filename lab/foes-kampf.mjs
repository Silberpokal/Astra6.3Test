// Kämpft im echten Spiel nacheinander gegen Lager mit jeder Art und macht Bilder.
// node lab/bewegung.mjs "http://localhost:5305/?debug" lab/foes-kampf.mjs <ordner>
// Umgebung: ARTEN=wolf,manta  MODUS=kampf|passiv  ZEIT=45
const wanted=(process.env.ARTEN??'fetzen,klinge,schuetze,pirscher,brocken,spucker,bohrer,wolf,manta,waechter,kroete,krebs,widder,mantis').split(',')
const limit=Number(process.env.ZEIT??22),passive=process.env.MODUS==='passiv',columns=4

export default async ({page,tile,sheet})=>{
  await page.evaluate(async()=>{
    const k=window.kazehana,{biome}=await import('/src/biomes.ts'),{on}=await import('/src/contracts.ts'),{field,territory}=k.enemies
    const camps=[]
    for(let u=-30;u<30;u++) for(let v=-30;v<30;v++){const c=territory.at(u,v);if(c) camps.push({x:c.x,z:c.z,group:c.group,b:biome(c.x,c.z),d:Math.hypot(c.x,c.z)})}
    camps.sort((a,b)=>a.d-b.d)
    const bot=window.bot={camps,downs:[],press:{},attackers:0,hits:0,dodges:0,parries:0,wait:0,walk:false}
    on('foe:down',e=>bot.downs.push(e.kind))
    const wound=k.battle.wound
    const key=(c,on)=>window.drive.key(c,on),tap=c=>{key(c,true);key(c,false)}
    const walk=on=>{if(on!==bot.walk){bot.walk=on;key('KeyW',on)}}
    let last=k.battle.state.life
    /** Ein Bild lang spielen: hinlaufen, schlagen, auf Ansagen reagieren. */
    bot.play=(fight=true)=>{
      const p=k.hero.position,alive=field.foes.filter(f=>f.alive)
      bot.attackers=Math.max(bot.attackers,alive.filter(f=>f.attacking).length)
      const life=k.battle.state.life
      if(life<last-.5) bot.hits++
      last=life
      if(life<35) {k.battle.state.life=100;last=100;bot.saved=(bot.saved??0)+1}
      const open=alive.filter(f=>!f.buried),near=open.filter(f=>f.home.x===bot.camp?.x),pool=near.length?near:alive.some(f=>f.home.x===bot.camp?.x)?alive.filter(f=>f.home.x===bot.camp.x):open.length?open:alive
      const f=pool.sort((a,b)=>a.position.distanceTo(p)-b.position.distanceTo(p))[0]
      if(!f){walk(false);return null}
      const d=Math.hypot(f.position.x-p.x,f.position.z-p.z)
      // Im Nahkampf etwas seitlich schauen, damit der Gegner nicht hinter Nami steht.
      k.hero.input.view.yaw=Math.atan2(f.position.x-p.x,p.z-f.position.z)+(d<4.5?.5:.12)
      if(!fight){walk(false);return f}
      walk(d>(f.buried?9:1.5+f.radius))
      const danger=alive.find(o=>o.act && o.mode==='windup' && !o.act.support && (o.act.windup-o.time)<.15 && Math.hypot(o.position.x-p.x,o.position.z-p.z)<o.act.area.reach+3)
      if((bot.wait-=1)>0) return f
      if(danger){tap(danger.act.unblockable || danger.act.sweep || danger.act.aim==='spot'?'KeyC':'KeyX');bot.wait=9;return f}
      if(d<2.4+f.radius && !f.buried){tap(f.broken?'KeyK':'KeyJ');bot.wait=f.broken?10:4}
      return f
    }
    bot.stop=()=>walk(false)
  })
  await page.addStyleTag({content:'.lil-gui,.tp-dfwv,.inspector,[class*=profiler]{display:none!important}'})
  const out=[]
  for(const id of wanted) {
    const camp=await page.evaluate(async id=>{
      const k=window.kazehana,{bot}=window,own=k.enemies.kinds.find(q=>q.id===id).biome;bot.guarded=0
      const c=bot.camps.find(c=>c.group.includes(id) && (own<0 || c.b===own) && !c.used)
      c.used=true;bot.camp=c
      Object.assign(bot,{downs:[],attackers:0,hits:0,saved:0})
      k.battle.state.life=100
      // Von der Seite anreisen, auf der das Gelände am flachsten ist.
      let best=99,side=0
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;let worst=0,y=k.enemies.field.floor(c.x,c.z)
        for(let r=2;r<=29;r+=1.5){const h=k.enemies.field.floor(c.x+Math.sin(a)*r,c.z+Math.cos(a)*r);worst=Math.max(worst,Math.abs(h-y));y=h}
        if(worst<best){best=worst;side=a}
      }
      k.hero.warp(c.x+Math.sin(side)*28,c.z+Math.cos(side)*28)
      await window.drive.run(2.5,30)
      k.hero.input.view.yaw=Math.atan2(c.x-k.hero.position.x,k.hero.position.z-c.z)
      await window.drive.run(.5,30)
      return {steil:+best.toFixed(1),x:c.x|0,z:c.z|0,b:c.b,group:c.group.join(),present:k.enemies.field.foes.length}
    },id)
    await tile(`${id} Biom ${camp.b}`)
    /** Bis zum Ereignis weiterspielen. */
    const until=(event,seconds)=>page.evaluate(async([id,event,seconds,passive])=>{
      const {bot}=window,{field}=window.kazehana.enemies
      const test={
        ausholen:()=>field.foes.some(f=>f.kind.id===id && f.mode==='windup' && f.k>.72),
        taumeln:()=>field.foes.some(f=>f.kind.id===id && f.mode==='stagger' && f.k>.12),
        tod:()=>field.foes.some(f=>f.kind.id===id && f.mode==='dead' && f.time>.55),
        leer:()=>!field.foes.some(f=>f.alive && f.home.x===bot.camp.x && f.home.z===bot.camp.z)
      }[event]
      return window.drive.run(seconds,30,()=>{bot.play(!passive);return !test() && field.foes.some(f=>f.kind.id===id && f.mode!=='off')})
    },[id,event,seconds,passive])
    const a=await until('ausholen',14)
    await tile(`ausholen ${a.toFixed(1)} s`)
    const b=passive?0:await until('tod',limit)
    await tile(passive?'':`tod ${b.toFixed(1)} s`)
    const c=passive?0:await until('leer',limit)
    await tile(`ende ${c.toFixed(1)} s`)
    out.push({id,...camp,ausholen:+a.toFixed(1),tod:+b.toFixed(1),ende:+c.toFixed(1),...await page.evaluate(()=>{const {bot}=window,{field}=window.kazehana.enemies;bot.stop();return {besiegt:bot.downs.join(),gleichzeitig:bot.attackers,treffer:bot.hits,gerettet:bot.saved,rest:field.foes.map(f=>f.kind.id+' '+f.mode).join()}})})
  }
  sheet('foes-kampf'+(process.env.NAME??''),columns,480)
  return out
}
