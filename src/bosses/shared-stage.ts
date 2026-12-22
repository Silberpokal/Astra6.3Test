// Schrift im Bosskampf: Balken und Namenskarte im Auftritt, kurze Sätze, Hinweis zum Überspringen.
const css=`
#duel{position:absolute;inset:0;pointer-events:none;z-index:4;font-family:Georgia,serif;color:#fff6e2}
#duel i{position:absolute;left:0;right:0;height:11%;background:#05070d;transition:transform .7s cubic-bezier(.3,0,.1,1)}
#duel i:first-child{top:0;transform:translateY(-101%)}
#duel i:nth-child(2){bottom:0;transform:translateY(101%)}
#duel.film i{transform:none}
#duel em{position:absolute;inset:0;background:#05070d;opacity:0;transition:opacity .55s}
#duel em.on{opacity:1;transition-duration:.18s}
#duel .card{position:absolute;left:8%;bottom:17%;opacity:0;transition:opacity .5s;text-shadow:0 2px 12px #000a,0 0 40px var(--tone)}
#duel .card.on{opacity:1}
#duel .card b{display:block;font:400 clamp(44px,8.4vw,132px)/.95 Georgia,serif;letter-spacing:.02em}
#duel .card.on b{animation:duel-name 3.4s cubic-bezier(.1,.8,.2,1) both}
#duel .card span{display:block;margin:.5em 0 0 .3em;font-size:clamp(16px,2vw,30px);color:var(--tone);filter:brightness(1.25)}
#duel .card span::before{content:"";display:inline-block;width:2.6em;height:1px;margin:0 .7em .3em 0;background:currentColor}
@keyframes duel-name{from{letter-spacing:.34em;opacity:0}30%{opacity:1}to{letter-spacing:.02em}}
#duel p{position:absolute;left:50%;bottom:21%;transform:translateX(-50%);margin:0;width:min(680px,88vw);text-align:center;
  font-size:clamp(17px,1.55vw,25px);line-height:1.35;opacity:0;transition:opacity .3s;text-shadow:0 1px 3px #000,0 0 14px #000c}
#duel p.on{opacity:1}
#duel p small{display:block;justify-content:center;font:600 12px system-ui;letter-spacing:.16em;margin-bottom:.35em;color:var(--tone);text-transform:none;filter:brightness(1.25)}
#duel p small::after{display:none}
#duel u{position:absolute;right:4%;bottom:4%;font:500 14px system-ui;text-decoration:none;opacity:0;transition:opacity .4s}
#duel.film u.on{opacity:.82}
@media(max-height:470px){#duel p{bottom:25%;font-size:15px}#duel .card{bottom:15%}}`

export function lettering() {
  const root=document.createElement('div')
  root.id='duel'
  root.hidden=true
  const style=document.createElement('style')
  style.textContent=css
  const make=(tag:string,name='')=>{
    const node=document.createElement(tag)
    node.className=name
    root.append(node)
    return node
  }
  make('i');make('i')
  const curtain=make('em')
  const card=make('div','card'),name=document.createElement('b'),title=document.createElement('span')
  card.append(name,title)
  const line=make('p'),hint=make('u')
  line.setAttribute('aria-live','polite')
  let speech=0,show=0
  return {
    open(full:string,color:number) {
      if(!root.isConnected) (document.querySelector('main')??document.body).append(style,root)
      const [first,second='']=full.split(', ')
      name.textContent=first
      title.textContent=second
      root.style.setProperty('--tone',`#${color.toString(16).padStart(6,'0')}`)
      root.hidden=false
    },
    film(on:boolean) {
      root.classList.toggle('film',on)
      hint.classList.remove('on')
      if(!on) card.classList.remove('on')
    },
    /** Schwarzblende, während der Boss im Hintergrund fertig wird. */
    curtain(on:boolean) {curtain.classList.toggle('on',on)},
    card() {card.classList.add('on');show=3.4},
    /** Erst anbieten, wenn der Auftritt schon läuft. */
    offer() {
      hint.textContent=matchMedia('(pointer:coarse)').matches?'Tippen zum Überspringen':'Leertaste  ·  Überspringen'
      hint.classList.add('on')
    },
    say(text:string,speaker:string) {
      const who=document.createElement('small')
      who.textContent=speaker
      line.replaceChildren(who,text)
      line.classList.add('on')
      speech=1.5+text.length*.052
    },
    close() {root.hidden=true;line.classList.remove('on');card.classList.remove('on');curtain.classList.remove('on');root.classList.remove('film')},
    /** dt in echten Sekunden: Zeitlupe hält keine Schrift auf. */
    update(dt:number) {
      if(speech>0 && (speech-=dt)<=0) line.classList.remove('on')
      if(show>0 && (show-=dt)<=0) card.classList.remove('on')
    }
  }
}
