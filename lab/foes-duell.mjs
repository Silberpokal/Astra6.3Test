// Einzelne Regeln im echten Kampf: Treffer, Parade, Rolle, Geschosse, Todesstoß, Schild, Heilung, Abtauchen.
// node lab/bewegung.mjs "http://localhost:5305/?debug" lab/foes-duell.mjs <ordner>
export default async ({page,tile,sheet})=>{
  await page.addStyleTag({content:'.lil-gui{display:none!important}'})
  const out={}
  await page.evaluate(()=>{
    const k=window.kazehana,{enemies,hero,battle}=k,{field}=enemies
    const key=c=>{window.drive.key(c,true);window.drive.key(c,false)}
    /** Gegner allein vor Nami auf ebenem Grund, Angriff erzwingen, zum passenden Zeitpunkt eine Taste. */
    window.duel=async(id,strike,press,{gap=2.4,lead=.1,seconds=3,side=false}={})=>{
      hero.warp(0,40);k.stage.mode='free'
      enemies.clear();await window.drive.run(1.2,30)
      const p=hero.position
      battle.state.life=100
      const [f]=enemies.spawn(id,p.x,p.z-gap);f.kind.evade&&(f.cooldowns.set('weg',99))
      hero.input.view.yaw=0;hero.face(0,true)
      await window.drive.run(1.1,60,()=>{f.cool=9;f.position.set(p.x,f.position.y,p.z-gap)})
      f.poise=f.kind.poise
      const s=f.kind.strikes.find(s=>s.id===strike),life=battle.state.life,poise=f.poise,hp=f.hp
      if(strike==='durchbruch'){f.bury(true);await window.drive.run(.8,60,()=>{f.cool=9})}
      f.begin(s)
      const r={modes:[]};let done=false
      await window.drive.run(seconds,60,()=>{
        if(r.modes.at(-1)!==f.mode) r.modes.push(f.mode)
        const left=f.mode==='windup'?s.windup-f.time+s.hold*(s.contact??.3):f.mode==='strike'?(s.contact??.3)*s.hold-f.time:9
        const shot=field.shots.list[0],near=shot?shot.p.distanceTo(p)/Math.max(1,shot.v.length()):9
        // Die Richtung muss schon gehalten sein, wenn die Rolle beginnt.
        if(side && left<lead+.12) window.drive.key('KeyD',true)
        if(press && !done && (s.damage?left<lead:near<lead+.05)){done=true;key(press)}
      })
      window.drive.key('KeyD',false)
      return {...r,modes:r.modes.join(' '),leben:+(battle.state.life-life).toFixed(1),haltung:Math.round(f.poise-poise),gegner:Math.round(f.hp-hp),tot:!f.alive}
    }
  })
  const ask=async(name,...a)=>{out[name]=await page.evaluate(a=>window.duel(...a),a)}
  await ask('Schnitt ohne Abwehr','klinge','schnitt',null)
  await ask('Schnitt pariert','klinge','schnitt','KeyX')
  await ask('Sichel pariert (rot, muss treffen)','klinge','sichel','KeyX')
  await ask('Sichel gerollt','klinge','sichel','KeyC')
  await ask('Pfeil ohne Abwehr','schuetze','pfeil',null,{gap:9})
  await ask('Pfeil zurückgeworfen','schuetze','pfeil','KeyX',{gap:9,lead:.04})
  await ask('Ansturm zur Seite gerollt','widder','ansturm','KeyC',{gap:8,lead:.8,side:true})
  await ask('Glut daneben stehen','spucker','glut',null,{gap:9,seconds:3.5})
  await ask('Durchbruch','bohrer','durchbruch',null,{gap:6})
  await ask('Zunge zieht heran','kroete','zunge',null,{gap:4})
  out.regeln=await page.evaluate(async()=>{
    const k=window.kazehana,{enemies,hero,battle}=k,p=hero.position,r={}
    const blow=(f,o)=>f.hit({damage:20,poise:5,from:p,push:2,weapon:0,finisher:false,...o})
    const fresh=async(id,gap=2.2)=>{enemies.clear();await window.drive.run(1,30);hero.warp(0,40);const [f]=enemies.spawn(id,p.x,p.z-gap);await window.drive.run(1.3,30,()=>{f.cool=9;battle.state.life=100});return f}
    let f=await fresh('waechter'),hp=f.hp
    blow(f);r['Schild vorn']=Math.round(hp-f.hp)
    hp=f.hp;blow(f,{from:f.position.clone().add({x:-Math.sin(f.yaw)*2,y:0,z:-Math.cos(f.yaw)*2})});r['Schild hinten']=Math.round(hp-f.hp)
    f=await fresh('klinge')
    blow(f,{poise:200});r.gebrochen=f.broken
    hp=f.hp;hero.input.view.yaw=0;hero.face(0,true)
    window.drive.key('KeyK',true);window.drive.key('KeyK',false)
    await window.drive.run(1.4,60);r['Todesstoß']=[Math.round(hp-f.hp),f.mode]
    f=await fresh('bohrer',6);f.bury(true);hp=f.hp;blow(f)
    r['vergraben']={schaden:hp-f.hp,ziel:battle.targets.has(f)}
    f=await fresh('kroete',7)
    const [w]=enemies.spawn('wolf',p.x+3,p.z-8);await window.drive.run(1.2,30);w.hp=20
    await window.drive.run(6,30,()=>{w.cool=9;battle.state.life=100;return w.hp<=21})
    r['Kröte heilt Wolf']={leben:Math.round(w.hp),schutz:w.charm>0}
    await window.drive.run(.1,30)
    return r
  })
  await tile('Laternensegen')
  // Eine Gruppe, Bild für Bild: ist der Ablauf lesbar?
  await page.evaluate(async()=>{const k=window.kazehana,p=k.hero.position;k.enemies.clear();await window.drive.run(1,30);k.hero.warp(0,40);k.enemies.spawn('klinge',p.x,p.z-6,2);k.enemies.spawn('schuetze',p.x+3,p.z-10);k.hero.input.view.yaw=.2;k.hero.input.view.pitch=.3;await window.drive.run(1.6,30)})
  for(let i=0;i<11;i++) {
    await page.evaluate(async()=>{const k=window.kazehana,b=k.battle.state;await window.drive.run(.4,30,()=>{b.life=Math.max(b.life,60)})})
    await tile(`Gruppe ${(i*.4).toFixed(1)} s`)
  }
  sheet('foes-duell',3,640)
  return out
}
