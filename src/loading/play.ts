// Das Vorspiel: Clawds und Momo spielen, während das Spiel entsteht. Reines 2D, damit es in einem eigenen Faden
// flüssig läuft, auch wenn der Aufbau der Welt den Hauptfaden sekundenlang festhält.
// Wie weit es ist, sieht man doppelt: Die Clawds legen unten Brett für Brett den Balken, und in gleichem Maß läuft
// Farbe in eine Tuschezeichnung.

type Ctx=OffscreenCanvasRenderingContext2D
type Surface=OffscreenCanvas
export type Setup={seed:number,/** Womit das letzte Mal begonnen wurde. */last:string,tips:string[],still:boolean,/** Nur für lab/vorspiel.html: Spiel und Ort festlegen. */game?:string,place?:string}
const {sin,cos,PI,min,max,abs,hypot,floor,exp}=Math,tau=PI*2
const clamp=(v:number,a=0,b=1)=>min(b,max(a,v)),mix=(a:number,b:number,k:number)=>a+(b-a)*k
const smooth=(v:number,a:number,b:number)=>{const k=clamp((v-a)/(b-a));return k*k*(3-2*k)}
const damp=(a:number,b:number,rate:number,dt:number)=>mix(b,a,exp(-rate*dt))
function dice(seed:number) {
  let a=seed>>>0
  return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}

// ---------- Orte: Himmel oben und unten, Sonne, drei Bergketten, Wiese, Blätter
type Place={sky:[string,string,string],sun:string,moon?:boolean,hills:[string,string,string],grass:[string,string],leaf:string[],tree:string,snow?:boolean}
const places:Record<string,Place>={
  bluete:{sky:['#5f9fc6','#f3c9c0','#ffe9c4'],sun:'#fff1c9',hills:['#a9b9d6','#8aa5c0','#6d9a94'],grass:['#8fb562','#5f8f4b'],leaf:['#ffc2d6','#ff9fbe','#fff0f4'],tree:'#ef9dbb'},
  abend:{sky:['#3f4f8c','#e8866e','#ffd58a'],sun:'#ffe3a0',hills:['#a4799c','#7d5f8e','#5b5a80'],grass:['#b98e4f','#7c6a42'],leaf:['#ffb35c','#ff8748','#ffd98a'],tree:'#d9603f'},
  nacht:{sky:['#0f1c3d','#28467a','#6f86b5'],sun:'#f4f2dc',moon:true,hills:['#4a628f','#35507c','#264364'],grass:['#3f6d6a','#234a50'],leaf:['#c8f7ff','#9fe4d8','#ffffff'],tree:'#6d7fc0'},
  schnee:{sky:['#7fa6d6','#cfdcf2','#fbe9ea'],sun:'#fffaf0',hills:['#c9d5ea','#aabdde','#8ea6cd'],grass:['#f0f5fc','#c3d2e8'],leaf:['#ffffff','#e8f3ff','#ffffff'],tree:'#dbe8f7',snow:true},
  herbst:{sky:['#7db2bd','#f4e0b0','#ffd9a0'],sun:'#fff4cf',hills:['#c9b18c','#b08d68','#8e7650'],grass:['#d3a648','#97793a'],leaf:['#ffd24e','#f0913a','#d9572f'],tree:'#eda536'},
  koralle:{sky:['#2f8f9f','#8fd6c8','#ffe0c2'],sun:'#fff0d8',hills:['#f0a59b','#d9807f','#b06a7c'],grass:['#e8c493','#bf8f72'],leaf:['#ff9f94','#ffd1c4','#8ff0dc'],tree:'#ff8d86'}
}

// ---------- Clawd
type Eyes='auf'|'froh'|'zu'|'herz'|'gross'|'fest'
class Clawd {
  x=0;y=0;vx=0;vy=0;/** Wunschort und Tempo */to=0;pace=0;size:number;tone:number
  sq=0;sv=0;rot=0;spin=0;step=0;look=0;arm=0;wave=0;eyes:Eyes='auf';held=false;seed:number;rest=0;hidden=0
  constructor(readonly rng:()=>number) {this.seed=rng()*9;this.size=.82+.36*rng();this.tone=rng()}
  hop(v=22) {if(this.y<=.05 && !this.held) {this.vy=v;this.sv+=3.4}}
  go(x:number,pace=16) {this.to=x;this.pace=pace}
  get still(){return abs(this.to-this.x)<.8}
  update(dt:number,t:number) {
    if(!this.held) {
      const d=this.to-this.x,want=abs(d)<.5?0:Math.sign(d)*min(this.pace,abs(d)*4)
      this.vx=damp(this.vx,want,this.y>.05?1.5:9,dt)
      this.x+=this.vx*dt
      this.vy-=74*dt;this.y+=this.vy*dt
      if(this.y<=0) {if(this.vy<-9) this.sv-=min(9,-this.vy*.22);this.y=0;this.vy=0;this.rot=damp(this.rot,0,this.spin?30:14,dt);this.spin=0}
      else this.rot+=this.spin*dt
    }
    this.step+=abs(this.vx)*dt*.62
    if(this.y<.05 && abs(this.vx)>1) this.rest=.3
    this.rest-=dt
    this.look=damp(this.look,clamp(this.vx/9,-1,1),7,dt)
    this.sv+=(-190*this.sq-13*this.sv)*dt;this.sq+=this.sv*dt
    void t
  }
  draw(c:Ctx,x:number,ground:number,u:number,t:number,scale=1) {
    const q=u*1.46*this.size*scale,walk=clamp(abs(this.vx)/8),sq=clamp(this.sq,-.42,.42)+.018*sin(t*2.4+this.seed)
    c.save()
    c.translate(x,ground-this.y*u)
    if(this.y>.05 || this.held) {/* in der Luft kein Schatten unter den Füßen */}
    if(this.rot) {c.translate(0,-3*q);c.rotate(this.rot);c.translate(0,3*q)}
    c.rotate(clamp(this.vx*.006,-.12,.12))
    c.scale(1-sq*.6,1+sq)
    const skin=`hsl(${14+this.tone*3} ${60+this.tone*6}% ${58+this.tone*4}%)`,dark='#b4593d',box=(x0:number,y0:number,w:number,h:number,r:number)=>{c.beginPath();c.roundRect(x0*q,y0*q,w*q,h*q,r*q);c.fill()}
    const bob=walk*abs(sin(this.step*PI))*.28
    c.fillStyle=dark
    for(const [i,lx] of [-2.7,-1.2,1.2,2.7].entries()) {
      const up=this.y>.05||this.held?.25:walk*max(0,sin(this.step*tau*.5+i*PI*.75))*.6
      box(lx-.31,-1.3,.62,1.3-up,.12)
    }
    c.translate(0,-bob*q)
    for(const s of [-1,1]) {
      const raise=this.arm+(s>0?this.wave*(.8+.35*sin(t*13+this.seed)):0)
      c.save();c.translate(s*2.9*q,-2.9*q);c.rotate(-s*raise*1.2);c.fillStyle=dark
      c.beginPath();c.roundRect(s>0?-.2*q:-1.0*q,-.5*q,1.2*q,1*q,.16*q);c.fill();c.restore()
    }
    c.fillStyle=skin;box(-3,-5,6,4,.3)
    c.fillStyle='#ffffff26';box(-2.75,-4.95,5.5,.42,.2)
    c.fillStyle='#5a180c26';box(-3,-1.75,6,.75,.3)
    const gx=this.look*.62,blink=(t*.31+this.seed)%1>.965
    c.fillStyle='#ff6f7c66'
    for(const s of [-1,1]) box(s*2.25+gx*.5-.36,-2.75,.72,.36,.15)
    c.fillStyle='#2a1009';c.strokeStyle='#2a1009';c.lineWidth=.3*q;c.lineCap='round';c.lineJoin='round'
    for(const s of [-1,1]) {
      const ex=s*1.6+gx,ey=-3.55
      if(this.eyes==='froh') {c.beginPath();c.moveTo((ex-.45)*q,(ey+.25)*q);c.lineTo(ex*q,(ey-.25)*q);c.lineTo((ex+.45)*q,(ey+.25)*q);c.stroke()}
      else if(this.eyes==='fest') {c.beginPath();c.moveTo((ex+s*.35)*q,(ey-.35)*q);c.lineTo((ex-s*.35)*q,ey*q);c.lineTo((ex+s*.35)*q,(ey+.35)*q);c.stroke()}
      else if(this.eyes==='herz') {c.fillStyle='#e0304c';heart(c,ex*q,ey*q,.62*q);c.fillStyle='#2a1009'}
      else if(this.eyes==='zu' || blink) box(ex-.42,ey-.02,.84,.2,.1)
      else {
        const h=this.eyes==='gross'?1.35:1.05
        box(ex-.28,ey-h/2,.56,h,.1);c.fillStyle='#fff';box(ex-.14,ey-h/2+.14,.2,.24,.05);c.fillStyle='#2a1009'
      }
    }
    c.restore()
  }
}
function heart(c:Ctx,x:number,y:number,r:number) {
  c.beginPath();c.moveTo(x,y+r);c.bezierCurveTo(x-r*1.7,y-r*.2,x-r*.8,y-r*1.3,x,y-r*.4);c.bezierCurveTo(x+r*.8,y-r*1.3,x+r*1.7,y-r*.2,x,y+r);c.fill()
}

// ---------- Momo
const bones=13
class Momo {
  x=0;y=30;vx=0;vy=0;tx=0;ty=30;speed=3.2;dir=1;flap=0;sleep=0;mouth=0;eyes:'auf'|'froh'|'zu'='auf';roll=0;big=1
  chain=Array.from({length:bones},(_,i)=>({x:-i*2,y:30}))
  put(x:number,y:number) {this.x=this.tx=x;this.y=this.ty=y;this.chain.forEach((p,i)=>{p.x=x-i*2*this.dir;p.y=y})}
  go(x:number,y:number,speed=3.2) {this.tx=x;this.ty=y;this.speed=speed}
  update(dt:number,t:number) {
    const k=this.speed
    this.vx+=((this.tx-this.x)*k*k*.5-this.vx*k*1.25)*dt;this.vy+=((this.ty-this.y)*k*k*.5-this.vy*k*1.25)*dt
    this.x+=this.vx*dt;this.y+=this.vy*dt
    if(abs(this.vx)>2.4) this.dir=Math.sign(this.vx)
    this.flap+=dt*(7+min(7,hypot(this.vx,this.vy)*.16)+max(0,this.vy)*.2)*(1-this.sleep)
    // Jedes Glied folgt dem vorigen. Schlafend rollt sich der Körper zur Schnecke.
    let px=this.x,py=this.y+(1-this.sleep)*.8*sin(this.flap)
    this.chain.forEach((p,i)=>{
      const gap=i?1.72:0
      if(this.sleep>.02) {
        const a=-.4+i*.44,r=5.4-i*.2,cx=this.x-this.dir*5,wx=cx+cos(a)*r*this.dir,wy=2.4+sin(a)*r*.3+max(0,2.2-i*.18)*.5
        const s=1-exp(-dt*5*this.sleep)
        p.x+=(wx-p.x)*s;p.y+=(wy-p.y)*s
      } else {
        const lag=.5*sin(t*4.2-i*.62)*(i/bones)*1.4
        let dx=p.x-px-this.dir*dt*7,dy=p.y-py+lag*dt*9
        const l=hypot(dx,dy)||1
        dx/=l;dy/=l
        p.x=px+dx*gap;p.y=py+dy*gap
      }
      px=p.x;py=p.y
    })
  }
  draw(c:Ctx,sx:(x:number)=>number,sy:(y:number)=>number,u:number,t:number) {
    const s=u*this.big,at=(i:number)=>({x:sx(this.chain[i].x),y:sy(this.chain[i].y)}),thick=(i:number)=>mix(2.35,.45,(i/(bones-1))**.8)*s
    const d=this.dir,awake=1-this.sleep,lift=sin(this.flap)
    const wing=(back:boolean)=>{
      if(this.sleep>.6 && back) return
      const p=at(3),a=(this.sleep>.5?-.25:-.35+.85*lift)*(back?.9:1),len=(this.sleep>.5?6:10.5)*s
      c.save();c.translate(p.x+(back?d*1.1*s:0),p.y-1.1*s);c.scale(d,1);c.rotate(a-(back?.22:0))
      const g=c.createLinearGradient(0,0,-len,-len*.5)
      g.addColorStop(0,back?'#0f6d78':'#1fa893');g.addColorStop(.7,back?'#3fae9f':'#86f4cf');g.addColorStop(1,'#ffc3bd')
      c.fillStyle=g;c.beginPath();c.moveTo(1*s,0)
      c.quadraticCurveTo(-len*.15,-len*.75,-len*.62,-len*.98)
      c.quadraticCurveTo(-len*.62,-len*.66,-len*.98,-len*.52);c.quadraticCurveTo(-len*.74,-len*.36,-len*.86,-len*.06)
      c.quadraticCurveTo(-len*.5,-len*.14,-len*.3,len*.14);c.closePath();c.fill()
      c.strokeStyle=back?'#0b5560':'#137f7c';c.lineWidth=.34*s;c.lineCap='round'
      for(const [x,y] of [[-.62,-.98],[-.98,-.52],[-.86,-.06]]) {c.beginPath();c.moveTo(0,-.4*s);c.quadraticCurveTo(-len*.2,-len*.42,x*len,y*len);c.stroke()}
      c.restore()
    }
    wing(true)
    // Schweifquaste
    const end=at(bones-1),pre=at(bones-3),a=Math.atan2(end.y-pre.y,end.x-pre.x)
    c.fillStyle='#f3fff9'
    for(let i=-2;i<=2;i++) {const b=a+i*.36+.1*sin(t*5+i);c.beginPath();c.ellipse(end.x+cos(b)*1.9*s,end.y+sin(b)*1.9*s,2.1*s,.72*s,b,0,tau);c.fill()}
    for(let i=bones-1;i>=0;i--) {const p=at(i);c.fillStyle='#14857f';c.beginPath();c.arc(p.x,p.y+.12*s,thick(i)+.16*s,0,tau);c.fill()}
    for(let i=bones-1;i>=0;i--) {const p=at(i),r=thick(i);c.fillStyle=i%2?'#2bb59c':'#27ad97';c.beginPath();c.arc(p.x,p.y,r,0,tau);c.fill()
      if(i>1 && i<8) {c.fillStyle='#ffeec2';c.beginPath();c.ellipse(p.x,p.y+r*.52,r*.82,r*.46,0,0,tau);c.fill()}}
    c.fillStyle='#f3fff9'
    for(let i=2;i<bones-2;i+=1) {const p=at(i),r=thick(i);c.beginPath();c.ellipse(p.x-d*.3*s,p.y-r*1.02,.95*s*(1-i*.04),.5*s,-d*.55,0,tau);c.fill()}
    // Pfoten
    c.strokeStyle='#14857f';c.lineWidth=1.15*s;c.lineCap='round'
    if(awake>.5) for(const i of [3,7]) {const p=at(i),sw=.8*sin(this.flap*.5+i);c.beginPath();c.moveTo(p.x,p.y+thick(i)*.7);c.lineTo(p.x-d*(.8+sw)*s,p.y+thick(i)+1.5*s);c.stroke()}
    wing(false)
    // Kopf
    const h=at(0),nod=this.sleep*.35+clamp(-this.vy*.012,-.35,.35)
    c.save();c.translate(h.x+d*1.7*s,h.y-(1.5-1.1*this.sleep)*s);c.scale(d,1);c.rotate(nod+this.roll)
    c.fillStyle='#f3fff9'
    for(let i=0;i<5;i++) {c.beginPath();c.ellipse((-2.3-i*.18)*s,(-1.7+i*.95)*s,1.5*s,.62*s,.5-i*.22,0,tau);c.fill()}
    c.strokeStyle='#ffbe4a';c.lineWidth=.62*s
    for(const o of [0,1.1]) {c.beginPath();c.moveTo((-.9+o)*s,-2.3*s);c.quadraticCurveTo((-1.4+o)*s,-4*s,(-2.7+o)*s,-4.5*s);c.stroke()}
    c.fillStyle='#27ad97';c.beginPath();c.ellipse(0,0,2.95*s,2.65*s,0,0,tau);c.fill()
    c.beginPath();c.ellipse(2.5*s,.75*s,1.85*s,1.4*s,.08,0,tau);c.fill()
    c.fillStyle='#ffeec2';c.beginPath();c.ellipse(2.2*s,(1.55+.5*this.mouth)*s,1.75*s,(.72+.3*this.mouth)*s,.06,0,tau);c.fill()
    if(this.mouth>.1) {c.fillStyle='#c2475a';c.beginPath();c.ellipse(2.7*s,1.25*s,1.1*s,.62*this.mouth*s,.06,0,tau);c.fill()}
    c.fillStyle='#ff9fae';c.beginPath();c.ellipse(.7*s,1.15*s,.75*s,.45*s,0,0,tau);c.fill()
    c.fillStyle='#86f4cf';c.beginPath();c.ellipse(-1.9*s,-.9*s,1.75*s,.8*s,.75+.12*sin(t*3),0,tau);c.fill()
    c.fillStyle='#ffb7b9';c.beginPath();c.ellipse(-1.9*s,-.85*s,1.15*s,.4*s,.75+.12*sin(t*3),0,tau);c.fill()
    c.fillStyle='#0c5a5e';c.beginPath();c.arc(3.8*s,.25*s,.2*s,0,tau);c.fill()
    const shut=this.eyes==='zu' || (t*.27)%1>.97
    c.strokeStyle='#141b33';c.lineWidth=.36*s
    if(this.eyes==='froh') {c.beginPath();c.arc(1*s,-.15*s,.85*s,PI*1.12,PI*1.88);c.stroke()}
    else if(shut) {c.beginPath();c.arc(1*s,-.75*s,.85*s,PI*.15,PI*.85);c.stroke()}
    else {
      c.fillStyle='#fff';c.beginPath();c.ellipse(1*s,-.45*s,1.05*s,1.2*s,0,0,tau);c.fill()
      c.fillStyle='#141b33';c.beginPath();c.ellipse(1.2*s,-.4*s,.78*s,1*s,0,0,tau);c.fill()
      c.fillStyle='#fff';c.beginPath();c.arc(1.45*s,-.8*s,.32*s,0,tau);c.fill();c.beginPath();c.arc(.95*s,-.02*s,.15*s,0,tau);c.fill()
    }
    c.restore()
  }
}

// ---------- Kleinkram in der Luft
type Bit={x:number,y:number,vx:number,vy:number,age:number,life:number,kind:'herz'|'note'|'zzz'|'staub'|'funke'|'ruf',size:number}

// ---------- Spiele. Koordinaten: x von −half bis half, y über der Wiese.
type Show={half:number,clawds:Clawd[],momo:Momo,rng:()=>number,bits:Bit[],props:{ball?:{x:number,y:number,vx:number,vy:number,by:number},rope?:[number,number,number],string?:Clawd,bush?:number[],rotor?:Set<Clawd>}
  puff(kind:Bit['kind'],x:number,y:number,n?:number):void}
type Game={time:number,start?(s:Show):void,run(s:Show,u:number,dt:number,t:number):void}
const spread=(s:Show,i:number,width=.7)=>(s.clawds.length<2?0:i/(s.clawds.length-1)*2-1)*s.half*width
const top=(c:Clawd)=>c.y+7.6*c.size
const games:Record<string,Game>={
  /** Momo reißt aus, alle hinterher. An den Rändern kehrt er über ihre Köpfe um. */
  fangen:{time:11,run(s,u,dt,t) {
    const w=s.half*.82,phase=u*.85,x=sin(phase)*w,ahead=Math.sign(cos(phase))
    s.momo.go(x,abs(cos(phase))<.42?21:8.5+2*sin(t*3),4.6);s.momo.eyes='froh'
    s.clawds.forEach((c,i)=>{c.go(x-ahead*(9+i*7),24+i);c.eyes=i%2?'froh':'gross';c.arm=.9;if(s.rng()<dt*.8) c.hop(20)
      if(c.y<.1 && abs(c.vx)>12 && s.rng()<dt*5) s.puff('staub',c.x,0)})
  }},
  /** Ein Ball aus Wolke geht im Kreis, Momo köpft ihn zurück. */
  ball:{time:12,start(s) {s.props.ball={x:0,y:24,vx:0,vy:0,by:0};s.clawds.forEach((c,i)=>c.go(spread(s,i,.62),20))},run(s,_u,dt) {
    const b=s.props.ball!
    b.vy-=34*dt;b.x+=b.vx*dt;b.y+=b.vy*dt
    const all=s.clawds,n=all.length+1
    s.momo.go(b.by===all.length?b.x-3*s.momo.dir:s.half*.1,19,4)
    const at=b.by===all.length?{x:s.momo.x,y:s.momo.y+3}:{x:all[b.by].x,y:top(all[b.by])+1.6}
    if(b.by<all.length) {const c=all[b.by];c.go(b.x,30);c.arm=1.4;c.eyes='gross';if(b.y<top(c)+7 && b.vy<0) c.hop(15)}
    if(b.vy<0 && b.y<at.y) {
      let next=floor(s.rng()*n);if(next===b.by) next=(next+1)%n
      const goal=next===all.length?s.momo.x:spread(s,next,.62),fly=1.35
      if(b.by<all.length) {all[b.by].sv-=5;all[b.by].eyes='froh'} else s.momo.eyes='froh'
      s.puff('funke',b.x,b.y,3)
      b.vx=(goal-b.x)/fly;b.vy=34*fly/2+(next===all.length?6:0);b.by=next
    }
    all.forEach((c,i)=>{if(i!==b.by) {c.go(spread(s,i,.62),12);c.arm=.2;c.look+=(clamp((b.x-c.x)/12,-1,1)-c.look)*min(1,dt*6)}})
  }},
  /** Ein Turm aus Clawds. Momo setzt sich obendrauf, und der Turm überlegt es sich anders. */
  turm:{time:13,run(s,u,dt,t) {
    const x=0
    let y=0
    s.clawds.forEach((c,i)=>{
      const mine=1+i*1.15
      if(u<mine) {c.held=false;c.go(x+(i%2?-1:1)*(12+i*4),18);c.eyes='auf'}
      else if(u<8.2) {
        c.held=true
        const k=smooth(u,mine,mine+.55),sway=sin(t*2.1)*i*.35*smooth(u,4,8)*1.6
        c.x=mix(c.x,x+sway,min(1,dt*12));c.y=mix(c.y,y,min(1,dt*12))+(1-k)*k*18*dt*8;c.arm=.35;c.eyes=u>6.6?'gross':i?'froh':'fest';c.vx=0
        y+=5.05*1.46*c.size*.98
      } else if(c.held) {
        c.held=false;c.vx=(i%2?1:-1)*(8+i*5);c.vy=8+i*3;c.spin=(i%2?1:-1)*(4+i);c.to=c.x+c.vx*1.1;c.pace=30;c.eyes='fest'
        if(i===s.clawds.length-1) s.puff('ruf',c.x,c.y+9)
      } else if(u>10) {c.eyes='froh';c.arm=1;if(s.rng()<dt*1.4) c.hop(15)}
    })
    s.momo.go(u<6.2?s.half*.5:u<8.2?x+2:x+9,u<6.2?26:u<8.2?y+4.4:20,u<6.2?2.6:3.4);s.momo.eyes=u>8.2?'auf':'froh'
  }},
  /** Mittagsschlaf. Einer kitzelt, einer schläft schon mit. */
  schlaf:{time:13,run(s,u,dt) {
    const wake=u>10.4,m=s.momo
    m.go(5,wake?22:3.6,wake?5:2.4);m.sleep=damp(m.sleep,!wake && u>1.6?1:0,3,dt);m.eyes=m.sleep>.4?'zu':wake?'auf':'auf'
    if(m.sleep>.8 && s.rng()<dt*.9) s.puff('zzz',m.x+4,8)
    s.clawds.forEach((c,i)=>{
      if(i===0) {c.go(m.x-15,8);c.eyes=u>3.4 && !wake?'zu':wake?'gross':'auf';if(c.eyes==='zu' && s.rng()<dt*.6) s.puff('zzz',c.x,8)}
      else if(u<9.4) {c.go(m.x+11+i*8-smooth(u,4,9)*(i===1?5:3),5);c.eyes='gross';c.arm=i===1 && u>7.6?1+.3*sin(u*16):0}
      if(wake && u<10.4+dt*1.5) {c.hop(26);c.eyes='gross';s.puff('ruf',c.x,9)}
      if(u>11.2) {c.eyes='froh';c.go(m.x+(i-1)*13,20)}
    })
    if(wake && u<10.4+dt*1.5) {m.mouth=1;s.puff('staub',m.x+6,3,6)}
    m.mouth=damp(m.mouth,0,2.4,dt)
  }},
  /** Einer darf reiten, die anderen winken und stehen Schlange. */
  ritt:{time:12,run(s,u,dt,t) {
    const m=s.momo,who=floor(u/6)%s.clawds.length,v=u%6
    m.eyes='froh'
    if(v<1.3) m.go(0,4.6,3.6)
    else {const a=(v-1.3)*1.55;m.go(sin(a)*s.half*.72,17+9*sin(a*1.7),4.4)}
    s.clawds.forEach((c,i)=>{
      if(i===who && v>.9 && v<5.5) {c.held=true;const p=m.chain[3];c.x+=(p.x-c.x)*min(1,dt*18);c.y+=(p.y+1.9-c.y)*min(1,dt*18);c.arm=1.5+.2*sin(t*9);c.eyes='froh';c.vx=m.vx*.3}
      else {if(c.held) {c.held=false;c.vy=6} c.go(spread(s,i,.42)-4,14);c.wave=1;c.arm=.1;c.eyes='auf';if(s.rng()<dt*.7) c.hop(13)}
    })
  }},
  /** Reihentanz im Takt. */
  tanz:{time:11,run(s,u,dt,t) {
    const beat=t*2.05,k=beat%1,bar=floor(beat)%8
    s.momo.go(sin(beat*.4)*s.half*.45,23+3*sin(beat*PI),3.4);s.momo.eyes='froh';s.momo.roll=.22*sin(beat*PI)
    s.clawds.forEach((c,i)=>{
      c.go(spread(s,i,.55)+(bar%4<2?-3:3),16);c.eyes='froh'
      c.arm=(bar+i)%2?1.5:.1
      if(k<dt*2.4 && u>1.4) {if(bar===7) {c.hop(26);c.spin=(i%2?1:-1)*9.2} else c.sv-=2.6}
      if(s.rng()<dt*.35) s.puff('note',c.x,10)
    })
  }},
  /** Momo tut so, als wäre er ein Papierdrachen. */
  drachen:{time:11,run(s,u,dt,t) {
    const c=s.clawds[0],w=s.half
    s.props.string=u>.8 && u<10?c:undefined
    c.go(sin(u*.6-1)*w*.5,17);c.arm=1.6;c.eyes=u>5?'froh':'gross'
    s.momo.go(c.x+w*.28+3*sin(t*1.3),31+3*sin(t*1.9),3);s.momo.eyes='froh'
    if(u>6.4 && u<8.6) {c.held=true;c.y=damp(c.y,11,2.6,dt);c.x+=(s.momo.x-9-c.x)*dt*1.6} else c.held=false
    s.clawds.slice(1).forEach((o,i)=>{o.go(c.x-13-i*9,18);o.eyes=u>6.4?'gross':'froh';o.arm=u>6.4?1.4:.2;if(s.rng()<dt*.6) o.hop(14)})
  }},
  /** Momo pustet, die Clawds segeln mit dem Bambusrotor davon. */
  pusten:{time:12,start(s) {s.props.rotor=new Set()},run(s,u,dt,t) {
    const m=s.momo,blow=u>2.2 && u<8.4
    m.go(-s.half*.72,8,3);if(abs(m.vx)<2.4 && u>1.4) m.dir=1
    m.mouth=damp(m.mouth,blow?1:0,6,dt);m.eyes=blow?'zu':'auf'
    if(blow && s.rng()<dt*16) {s.bits.push({x:m.x+7,y:8+s.rng()*4,vx:42+s.rng()*22,vy:s.rng()*7-1,age:0,life:1.1,kind:'staub',size:.8})}
    s.clawds.forEach((c,i)=>{
      const on=blow && u>2.6+i*.4
      if(on) {s.props.rotor!.add(c);c.held=true;c.x+=((-.1+i*.26)*s.half+5*sin(t*1.1+i*2)-c.x)*dt*1.6;c.y+=(14+i*3.4+3*sin(t*1.7+i)-c.y)*dt*1.7;c.arm=.9+.3*sin(t*7+i);c.eyes=i%2?'froh':'gross';c.rot=.16*sin(t*2+i)}
      else {if(c.held) {c.held=false;c.vy=0;c.rot=0} if(c.y<.1) s.props.rotor!.delete(c);c.go((-.25+i*.28)*s.half,12);c.arm=u>9?1.3:0;c.eyes=u>9?'froh':'auf'}
    })
  }},
  /** Verstecken: Momo zählt, die Büsche kichern. */
  verstecken:{time:13,start(s) {s.props.bush=[-.62,-.12,.34,.76].map(k=>k*s.half)},run(s,u,dt,t) {
    const bush=s.props.bush!,m=s.momo
    s.clawds.forEach((c,i)=>{
      const x=bush[(i*2+1)%bush.length]+(i>1?2.4:0),found=u>5.2+i*1.7
      c.hidden=!found && u>1.2 && abs(c.x-x)<2?1:0
      if(!found) {c.go(x,26);c.eyes=c.hidden && sin(t*2+i*2)>.4?'gross':'zu';if(c.hidden && sin(t*2+i*2)>.75 && s.rng()<dt*2) c.sv+=2.5}
      else if(u<5.2+i*1.7+dt*1.5) {c.hop(27);s.puff('ruf',c.x,10);c.eyes='gross'}
      else {c.eyes='froh';c.arm=1;c.go(m.x-10-i*7,16)}
    })
    const i=clamp(floor((u-3.4)/1.7),0,s.clawds.length-1)
    if(u<3.2) {m.go(-s.half*.3,9,3);m.eyes='zu'} else {m.go(bush[(i*2+1)%bush.length]-6,12+1.5*sin(t*4),3.2);m.eyes=u>5.2+i*1.7?'froh':'auf'}
  }},
  /** Seilspringen über Momos Leine. */
  seil:{time:12,run(s,u,dt) {
    const [a,b,...rest]=s.clawds,w=min(21,s.half*.6),turn=u*4.1
    a.go(-w,18);b.go(w,18);a.arm=b.arm=.7+.4*sin(turn);a.eyes=b.eyes='fest'
    s.props.rope=u>1.4 && u<11?[a.x,b.x,turn]:undefined
    const low=cos(turn)<-.35 && sin(turn)<0
    if(rest[0]) {const c=rest[0];c.go(-5,16);c.eyes='froh';c.arm=.9;if(u>1.8 && low) c.hop(17)}
    rest.slice(1).forEach((c,i)=>{c.go(5+i*7,16);c.eyes='gross';if(u>1.8 && low) c.hop(17)})
    s.momo.go(rest.length>1?0:7,u>1.8 && low?15:8.5+(rest.length>1?14:0),6);s.momo.eyes='froh';void dt
  }}
}
const names=Object.keys(games)

export function play(canvas:Surface,setup:Setup) {
  const c=canvas.getContext('2d')!,rng=dice(setup.seed)
  const order=[...names]
  for(let i=order.length-1;i>0;i--) {const j=floor(rng()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  if(setup.game) order.unshift(setup.game)
  // Nie zweimal hintereinander derselbe Anfang, weder Ort noch Spiel.
  const [lastPlace,lastGame]=setup.last.split(' ')
  if(order[0]===lastGame && !setup.game) order.push(order.shift()!)
  const spots=Object.keys(places).filter(n=>n!==lastPlace),spot=setup.place ?? spots[floor(rng()*spots.length)],place=places[spot]
  const momo=new Momo(),clawds=Array.from({length:3+floor(rng()*2)},()=>new Clawd(rng)),builder=new Clawd(rng)
  builder.size=.62
  const show:Show={half:60,clawds,momo,rng,bits:[],props:{},puff(kind,x,y,n=1) {
    for(let i=0;i<n && show.bits.length<90;i++) show.bits.push({x:x+(rng()-.5)*3,y:y+rng()*2,vx:(rng()-.5)*(kind==='staub'?12:5),vy:kind==='staub'?4+rng()*4:6+rng()*4,age:0,life:kind==='staub'?.6:1.6,kind,size:kind==='staub'?.7:1})
  }}
  let w=1,h=1,u=1,wide=100,colour:Surface|null=null,ink:Surface|null=null
  let real=0,shown=0,t=0,clock=0,turn=0,tip=floor(rng()*max(1,setup.tips.length)),tipAt=0,laid=0,strike=0
  let ending=-1,over=false
  const leaves=Array.from({length:34},()=>({x:rng(),y:rng(),s:.5+rng(),p:rng()*tau,c:floor(rng()*place.leaf.length)}))
  const clouds=Array.from({length:5},()=>({x:rng(),y:.08+rng()*.26,s:.6+rng()*.9,v:.004+rng()*.006}))
  const lawn=(x:number)=>(71.5+1.3*sin(x*.043+1)+.7*sin(x*.11))

  // ---------- Hintergrund: einmal in Farbe malen, einmal als Tusche auf Papier.
  function paint(seed:number) {
    const s=new OffscreenCanvas(w,h),g=s.getContext('2d')!,r=dice(seed)
    const sky=g.createLinearGradient(0,0,0,h*.72)
    place.sky.forEach((q,i)=>sky.addColorStop(i/2,q))
    g.fillStyle=sky;g.fillRect(0,0,w,h)
    if(place.moon) {g.fillStyle='#fff';for(let i=0;i<120;i++) {g.globalAlpha=.25+.7*r();const z=(.12+.22*r())*u;g.fillRect(r()*w,r()*h*.5,z,z)} g.globalAlpha=1}
    const sx=w*(.24+.52*r()),sy=h*(.2+.14*r()),halo=g.createRadialGradient(sx,sy,0,sx,sy,34*u)
    halo.addColorStop(0,place.sun);halo.addColorStop(.18,place.sun+'99');halo.addColorStop(1,place.sun+'00')
    g.fillStyle=halo;g.fillRect(0,0,w,h);g.fillStyle=place.sun;g.beginPath();g.arc(sx,sy,(place.moon?5.4:6.4)*u,0,tau);g.fill()
    place.hills.forEach((tone,i)=>{
      const base=(46+i*8.5)*u,tall=(30-i*7)*u,f=.9+i*.55,o=r()*99
      g.fillStyle=tone;g.beginPath();g.moveTo(0,h)
      for(let x=0;x<=w+8;x+=max(3,.8*u)) {
        const k=x/u*.021*f+o,peak=i?.5+.5*sin(k*1.7)*sin(k*.61+2):1-abs(((k*.55)%1+1)%1*2-1)**1.15
        const y=base-tall*peak-(2.2-.5*i)*u*(sin(k*7.1)+.6*sin(k*17.3))
        g.lineTo(x,y)
      }
      g.lineTo(w,h);g.fill()
      const mist=g.createLinearGradient(0,base-tall*.35,0,base+7*u)
      mist.addColorStop(0,place.sky[2]+'00');mist.addColorStop(1,place.sky[2]+'b0');g.fillStyle=mist;g.fillRect(0,base-tall*.35,w,tall*.35+7*u)
    })
    // Pagode und Tor in der Ferne
    const px=w*(sx<w/2?.76:.22),py=h*.625,red='#a5372b',roof='#2b4a63'
    for(let i=0;i<4;i++) {
      const y=py-i*5.1*u,b=(6.2-i*1.15)*u
      g.fillStyle='#f3dfbe';g.fillRect(px-b*.62,y-3.4*u,b*1.24,3.6*u);g.fillStyle=red;for(const k of [-.6,-.2,.2,.6]) g.fillRect(px+k*b-.22*u,y-3.4*u,.44*u,3.6*u)
      g.fillStyle=roof;g.beginPath();g.moveTo(px-b*1.32,y-3.1*u);g.quadraticCurveTo(px-b*.6,y-3.7*u,px-b*.42,y-5.4*u);g.lineTo(px+b*.42,y-5.4*u);g.quadraticCurveTo(px+b*.6,y-3.7*u,px+b*1.32,y-3.1*u);g.closePath();g.fill()
    }
    g.fillStyle='#e0b04c';g.fillRect(px-.25*u,py-25.5*u,.5*u,5*u)
    // Bäume
    for(let i=0;i<max(4,wide/16);i++) {
      const x=w*((i+r()*.8)/max(4,wide/16)),y=(66.5+r()*3)*u,z=(3.6+r()*4.4)*u
      if(abs(x-px)<8*u) continue
      g.strokeStyle='#5a3b34';g.lineWidth=.16*z;g.lineCap='round';g.beginPath();g.moveTo(x,y+2*u);g.quadraticCurveTo(x+(r()-.5)*z,y-z*.5,x+(r()-.5)*z*.6,y-z);g.stroke()
      for(let k=0;k<9;k++) {g.globalAlpha=.78;g.fillStyle=k%3===2?place.leaf[0]:place.tree;g.beginPath();g.ellipse(x+(r()-.5)*z*1.9,y-z*(.85+r()*.9),z*(.3+r()*.26),z*(.2+r()*.16),0,0,tau);g.fill()} g.globalAlpha=1
    }
    const meadow=g.createLinearGradient(0,68*u,0,h)
    meadow.addColorStop(0,place.grass[0]);meadow.addColorStop(.6,place.grass[1]);meadow.addColorStop(1,'#0a1722')
    g.fillStyle=meadow;g.beginPath();g.moveTo(0,h);for(let x=0;x<=w+8;x+=8) g.lineTo(x,(lawn(x/u-wide/2)-.6)*u);g.lineTo(w,h);g.fill()
    g.lineWidth=.22*u;g.strokeStyle=place.snow?'#ffffffaa':place.grass[0]
    for(let i=0;i<wide*3.2;i++) {const x=r()*w,y=(lawn(x/u-wide/2)+r()*9)*u,l=(.8+r()*1.3)*u;g.globalAlpha=.5;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+.2*u,y-l*.6,x+(r()-.3)*u,y-l);g.stroke()}
    g.globalAlpha=1
    return s
  }
  function resize(width:number,height:number) {
    w=canvas.width=max(2,floor(width));h=canvas.height=max(2,floor(height))
    // Hochkant zählt die Breite, damit alle Figuren Platz haben.
    u=h/100;wide=w/u
    show.half=wide/2-7
    const seed=setup.seed^0x51ab
    colour=paint(seed);ink=paint(seed)
    const g=ink.getContext('2d')!
    g.globalCompositeOperation='saturation';g.fillStyle='#808080';g.fillRect(0,0,w,h)
    g.globalCompositeOperation='multiply';g.fillStyle='#e9dcc2';g.fillRect(0,0,w,h)
    g.globalCompositeOperation='screen';g.fillStyle='#3b352c';g.fillRect(0,0,w,h)
    g.globalCompositeOperation='source-over'
  }
  const small=()=>clamp(wide/104,.6,1.18),X=(x:number)=>(x+wide/2)*u,Y=(y:number,x=0)=>(lawn(x)-y*small())*u
  let current=games[order[0]]
  function begin() {
    current=games[order[turn%order.length]]
    show.props={}
    for(const a of clawds) {a.held=false;a.arm=a.wave=a.hidden=0;a.eyes='auf'}
    momo.roll=momo.sleep=0;momo.eyes='auf'
    current.start?.(show)
    clock=0
  }
  let ready=false
  /** Wie viel Platz es wirklich gibt: auf schmalen Schirmen sind alle kleiner, also ist die Bühne in ihren Maßen weiter. */
  const stage=()=>{show.half=(wide/2-5)/small()}

  function lantern(x:number,y:number,on:number,s:number) {
    c.strokeStyle='#2b1a14';c.lineWidth=.22*u;c.beginPath();c.moveTo(x,y-1.6*s*u);c.lineTo(x,y-.9*s*u);c.stroke()
    if(on>.02) {const g=c.createRadialGradient(x,y,0,x,y,5*s*u);g.addColorStop(0,`rgba(255,196,92,${.55*on})`);g.addColorStop(1,'rgba(255,180,80,0)');c.fillStyle=g;c.fillRect(x-5*s*u,y-5*s*u,10*s*u,10*s*u)}
    c.fillStyle=on>.5?'#ffcf72':'#8c5a4a';c.beginPath();c.roundRect(x-.72*s*u,y-.95*s*u,1.44*s*u,1.9*s*u,.6*s*u);c.fill()
    c.fillStyle='#5a1f1a';c.fillRect(x-.5*s*u,y-1.12*s*u,1*s*u,.3*s*u);c.fillRect(x-.5*s*u,y+.82*s*u,1*s*u,.3*s*u)
  }
  /** Der Balken: fester Rahmen, Brett für Brett gefüllt. */
  function bar(dt:number) {
    const x0=w*(wide<80?.07:.14),x1=w-x0,y=86.4*u,tall=3.5*u,n=wide<80?20:40,cell=(x1-x0)/n,full=shown*n
    c.fillStyle='#07111acc';c.beginPath();c.roundRect(x0-.8*u,y-.8*u,x1-x0+1.6*u,tall+1.6*u,1*u);c.fill()
    c.strokeStyle='#ffdfa0';c.lineWidth=.28*u;c.stroke()
    for(let i=0;i<n;i++) {
      const k=clamp(full-i)
      if(k<=0) break
      // Das neueste Brett fällt an seinen Platz.
      const drop=(1-k)**2*7*u,x=x0+i*cell+.1*u,tone=[0xc9,0xd6,0xbd][i*7%3],shade=i*13%5
      c.globalAlpha=min(1,k*2.5);c.fillStyle=`rgb(${tone+shade*4},${134+shade*5},${72+shade*3})`
      c.beginPath();c.roundRect(x,y-drop,cell-.2*u,tall,.3*u);c.fill()
      c.fillStyle='#fff3';c.fillRect(x+.2*u,y-drop+.25*u,cell-.6*u,.35*u);c.fillStyle='#4a240f66';c.fillRect(x+.2*u,y-drop+tall*.62,cell-.6*u,.18*u)
      c.globalAlpha=1
    }
    for(let i=1;i<=10;i++) lantern(x0+(x1-x0)*i/10,y-3.1*u,smooth(shown,i/10-.012,i/10+.004),1)
    // Der Baumeister hämmert an der Spitze.
    const count=floor(full+.02)
    if(count>laid) {laid=count;builder.sv-=4;strike=1}
    strike=damp(strike,0,8,dt)
    const bx=clamp(x0+full*cell,x0+2*u,x1-2*u),walk=(bx/u-builder.x)
    builder.vx=clamp(walk*4,-14,14);builder.x+=walk*min(1,dt*7);builder.step+=abs(builder.vx)*dt*.5;builder.look=damp(builder.look,.8,5,dt)
    builder.arm=.5+.9*strike+.35*max(0,sin(t*9));builder.eyes=ending>=0?'froh':strike>.3?'fest':'auf'
    builder.sv+=(-190*builder.sq-13*builder.sv)*dt;builder.sq+=builder.sv*dt
    builder.draw(c,builder.x*u,y+.1*u,u,t)
    if(ending<0) {
      c.save();c.translate(builder.x*u+2.9*u,y-2.4*u);c.rotate(-.9+1.5*(1-abs(sin(t*4.5)))+strike);c.strokeStyle='#7a4a2a';c.lineWidth=.42*u;c.beginPath();c.moveTo(0,0);c.lineTo(0,-2.8*u);c.stroke()
      c.fillStyle='#8f99a6';c.beginPath();c.roundRect(-1.1*u,-3.6*u,2.2*u,1.2*u,.25*u);c.fill();c.restore()
    }
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#ffdfa0'
    const font=(z:number)=>`400 ${z.toFixed(1)}px "Hoefler Text","Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif`
    c.font=font((wide<80?3.1:3.3)*u);c.fillText(`${floor(shown*100+.001)} %`,w/2,93.2*u)
    if(setup.tips.length) {
      if(t-tipAt>7.5) {tipAt=t;tip=(tip+1)%setup.tips.length}
      const text=setup.tips[tip];let z=(wide<80?2.2:2.35)*u
      c.font=font(z);const len=c.measureText(text).width
      if(len>w*.92) {z*=w*.92/len;c.font=font(z)}
      c.globalAlpha=.82*smooth(t-tipAt,0,.6)*(1-smooth(t-tipAt,6.9,7.5));c.fillStyle='#e8eef0';c.fillText(text,w/2,97.1*u);c.globalAlpha=1
    }
  }
  function draw(dt:number) {
    const front=mix(-.06,1.08,shown)*w
    c.globalCompositeOperation='source-over';c.globalAlpha=1
    c.drawImage(ink!,0,0)
    // Farbe läuft wie auf nassem Papier ein: drei Säume, der vorderste am blassesten.
    for(const [ahead,alpha] of [[5,.3],[2.4,.45],[0,1]]) {
      c.save();c.globalAlpha=alpha;c.beginPath();c.moveTo(0,0)
      for(let y=0;y<=h+6*u;y+=2*u) {const k=y/u;c.lineTo(front+(ahead+3.2*sin(k*.13+t*.35)+1.7*sin(k*.37+2+ahead)+.8*sin(k*.9))*u,y)}
      c.lineTo(0,h);c.closePath();c.clip();c.drawImage(colour!,0,0);c.restore()
    }
    for(const q of clouds) {
      q.x+=q.v*dt;if(q.x>1.25) q.x=-.25
      c.fillStyle=place.moon?'#c9d8ff30':'#ffffff66'
      for(const [dx,dy,z] of [[-5,0,3.2],[0,-1.4,4.4],[5,.2,3],[9,.9,1.9]]) {c.beginPath();c.ellipse(q.x*w+dx*q.s*u,q.y*h+dy*q.s*u,z*1.6*q.s*u,z*.62*q.s*u,0,0,tau);c.fill()}
    }
    const p=show.props,s=small()
    for(const a of clawds) if(!a.hidden && a.y<14) {c.fillStyle='#10202a33';c.beginPath();c.ellipse(X(a.x*s),(lawn(a.x*s)+.2)*u,4.4*a.size*s*u*(1-a.y*.03),.8*s*u,0,0,tau);c.fill()}
    if(momo.y<30) {c.fillStyle='#10202a26';c.beginPath();c.ellipse(X(momo.chain[3].x*s),(lawn(momo.x*s)+.3)*u,7*s*u*(1-momo.y*.018),1*s*u,0,0,tau);c.fill()}
    const actor=(a:Clawd)=>a.draw(c,X(a.x*s),lawn(a.x*s)*u,u*s,t)
    for(const a of clawds) if(a.hidden) {c.save();c.translate(0,2.6*s*u*(1-max(0,sin(t*2+a.seed))));actor(a);c.restore()}
    if(p.bush) for(const b of p.bush) for(let i=0;i<7;i++) {
      c.fillStyle=i%2?place.grass[1]:place.tree;c.beginPath();c.ellipse(X((b+(i-3)*1.9)*s),(lawn(b*s)-(2+(i*5%3)*1.1)*s)*u,3.1*s*u,(3+(i%3)*.5)*s*u,0,0,tau);c.fill()}
    if(p.string) {const a=p.string,q=momo.chain[2];c.strokeStyle='#fff6';c.lineWidth=.25*u;c.beginPath();c.moveTo(X((a.x+4)*s),Y(a.y+5.4,a.x*s));c.quadraticCurveTo(X((a.x+q.x)/2*s),Y((a.y+q.y)/2-3),X(q.x*s),Y(q.y));c.stroke()}
    const rider=clawds.find(a=>a.held && abs(a.x-momo.chain[3].x)<3 && abs(a.y-momo.chain[3].y-1.9)<3)
    if(rider) actor(rider)
    momo.draw(c,x=>X(x*s),y=>Y(y),u*s,t)
    for(const a of clawds) if(a!==rider && !a.hidden) {
      if(p.rotor?.has(a)) {const x=X(a.x*s),y=Y(top(a)+.9,a.x*s);c.strokeStyle='#c99a55';c.lineWidth=.4*u*s;c.beginPath();c.moveTo(x,y+1.6*u*s);c.lineTo(x,y);c.stroke();c.fillStyle='#e8c27acc';c.beginPath();c.ellipse(x,y,(a.held?4.6*abs(cos(t*31))+1:4)*u*s,.5*u*s,0,0,tau);c.fill()}
      actor(a)
    }
    if(p.rope) {const [a,b,q]=p.rope,m=(a+b)/2,y=4+9.5*cos(q);c.strokeStyle='#c43a2f';c.lineWidth=.5*u*s;c.beginPath();c.moveTo(X((a+4)*s),Y(4.4));c.quadraticCurveTo(X(m*s),Y(4.4+(y-4)*2),X((b-4)*s),Y(4.4));c.stroke()}
    if(p.ball) {const b=p.ball,x=X(b.x*s),y=Y(b.y,b.x*s);c.fillStyle='#fff';for(let i=0;i<6;i++) {const a=i/6*tau+t*2;c.beginPath();c.arc(x+cos(a)*1.3*s*u,y+sin(a)*1.3*s*u,1.35*s*u,0,tau);c.fill()} c.fillStyle='#dff6ff';c.beginPath();c.arc(x,y,1.7*s*u,0,tau);c.fill()}
    for(const b of show.bits) {
      const k=b.age/b.life,x=X(b.x*s),y=Y(b.y),z=b.size*s*u
      c.globalAlpha=1-smooth(k,.6,1)
      if(b.kind==='staub') {c.fillStyle='#fffbeeb0';c.beginPath();c.arc(x,y,z*(.8+k*2),0,tau);c.fill()}
      else if(b.kind==='herz') {c.fillStyle='#ff4766';heart(c,x,y,1.3*z)}
      else if(b.kind==='funke') {c.fillStyle='#fff2b8';c.save();c.translate(x,y);c.rotate(b.age*5);c.fillRect(-.35*z,-1*z,.7*z,2*z);c.fillRect(-1*z,-.35*z,2*z,.7*z);c.restore()}
      else {c.fillStyle=b.kind==='note'?'#ffd873':b.kind==='ruf'?'#ffcf4a':'#e6f1ff';c.strokeStyle='#0a172288';c.lineWidth=.5*z;c.font=`700 ${(3.8*z).toFixed(1)}px system-ui,sans-serif`;c.textAlign='center';const q=b.kind==='note'?'♪':b.kind==='ruf'?'!':'z';c.strokeText(q,x,y);c.fillText(q,x,y)}
      c.globalAlpha=1
    }
    for(const l of leaves) {
      l.x+=(.028+.02*l.s)*dt;l.y+=(.018+.022*l.s)*dt+.0006*sin(t*2+l.p)
      if(l.x>1.05 || l.y>.86) {l.x=rng()*1.1-.15;l.y=-.05}
      c.fillStyle=place.leaf[l.c];c.save();c.translate(l.x*w,l.y*h);c.rotate(t*1.4*l.s+l.p);c.scale(1,.55+.4*sin(t*2.6+l.p));c.beginPath();c.ellipse(0,0,.95*l.s*u,.5*l.s*u,0,0,tau);c.fill();c.restore()
    }
    c.textAlign='center';c.textBaseline='middle';c.font=`400 ${(wide<80?6.4:7)*u}px "Hoefler Text","Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif`
    c.fillStyle='#0a172255';c.fillText('Kazehana',w/2+.25*u,9.35*u);c.fillStyle='#fff8e8';c.fillText('Kazehana',w/2,9*u)
    bar(dt)
  }
  /** Fertig: Momo fliegt auf den Betrachter zu, und die Blüte aus dem Schriftzug öffnet den Blick ins Spiel. */
  function open(k:number) {
    if(k<=0) return
    const x=mix(X(momo.x*small()),w/2,smooth(k,0,.7)),y=mix(Y(momo.y),h*.45,smooth(k,0,.7)),r=k**2.3*hypot(w,h)*1.7
    const flower=(z:number)=>{
      c.beginPath()
      for(let i=0;i<=100;i++) {const a=i/100*tau,q=z*(.6+.4*abs(sin(a*2.5))**.6),b=a+k*1.6;c.lineTo(x+cos(b)*q,y+sin(b)*q)}
      c.closePath()
    }
    c.save();c.fillStyle='#ffd0dfcc';flower(r+3*u);c.fill();c.fillStyle='#fff6ea';flower(r+1.2*u);c.fill()
    c.globalCompositeOperation='destination-out';c.fillStyle='#000';flower(r);c.fill();c.restore()
  }
  begin()
  return {
    first:`${spot} ${order[0]}`,
    resize,
    progress(k:number) {real=max(real,clamp(k))},
    /** Angetippt: Wer getroffen ist, freut sich. */
    poke(x:number,y:number) {
      const s=small()
      for(const a of clawds) if(abs(X(a.x*s)-x*w)<6*u*s && abs(Y(a.y+4,a.x*s)-y*h)<7*u*s) {a.hop(24);a.eyes='herz';show.puff('herz',a.x,a.y+9,3)}
      if(abs(X(momo.x*s)-x*w)<9*u*s && abs(Y(momo.y)-y*h)<9*u*s) {momo.eyes='froh';momo.vy+=16;show.puff('herz',momo.x+4,momo.y+6,4)}
    },
    get over(){return over},
    get ending(){return ending>=0},
    frame(dt:number) {
      if(!colour) return
      dt=min(.05,dt);t+=dt
      stage()
      if(!ready) {ready=true;clawds.forEach((a,i)=>{a.x=a.to=spread(show,i,.7);builder.x=wide*.14});momo.put(-show.half-14,24)}
      // Zügig aufholen, nie rückwärts.
      shown=min(real,shown+max((real-shown)*(1-exp(-dt*3.2)),real>shown?dt*.02:0))
      if(ending<0 && real>=1 && shown>.998) {
        shown=1;ending=0
        for(const a of clawds) {a.held=false;a.hidden=0;a.hop(26);a.eyes='froh';a.arm=1.5}
        show.props={};momo.sleep=0;momo.mouth=.6;momo.eyes='froh'
        clawds.forEach(a=>show.puff('herz',a.x,a.y+9,2))
      }
      if(ending<0) {
        clock+=dt
        if(clock>current.time) {turn++;begin()}
        current.run(show,clock,dt,t)
      } else {
        ending+=dt
        momo.go(0,24,4);momo.big=1+3.4*smooth(ending,.5,1.7)
        for(const a of clawds) {a.go(a.x,1);if(rng()<dt*2.6) a.hop(20)}
        if(ending>2.25) over=true
      }
      for(const a of clawds) a.update(dt,t)
      // Niemand steht im anderen.
      for(const a of clawds) for(const b of clawds) {
        const d=a.x-b.x,room=4.6*(a.size+b.size)
        if(a!==b && !a.held && !b.held && a.y<2 && b.y<2 && abs(d)<room) a.x+=(d||(.5-rng()))/abs(d||1)*(room-abs(d))*min(1,dt*5)
      }
      momo.update(dt,t)
      for(let i=show.bits.length-1;i>=0;i--) {const b=show.bits[i];b.age+=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.vy*=1-dt;if(b.age>b.life) show.bits.splice(i,1)}
      draw(dt)
      if(ending>=0) open(setup.still?smooth(ending,.4,1)*.99:clamp((ending-.75)/1.4))
    }
  }
}
export type Play=ReturnType<typeof play>
