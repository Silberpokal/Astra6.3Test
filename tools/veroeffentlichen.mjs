// Prüft den aktuellen Stand, schreibt ihn als Commit auf GitHub und wartet, bis GitHub Pages ihn zeigt.
//   npm run veroeffentlichen -- "Kurz, was neu spielbar ist"
//   npm run veroeffentlichen -- --probe        zeigt nur, was sich ändern würde
// Braucht kein Git, nur die angemeldete GitHub CLI (`gh auth login`). Geprüft wird eine Kopie des Stands. So stört es
// nicht, wenn andere Chats gleichzeitig weiterschreiben, und es geht genau das hoch, was geprüft wurde.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repo='Silberpokal/Astra6.3Test',branch='main'
const root=fileURLToPath(new URL('..',import.meta.url)),args=process.argv.slice(2)
const probe=args.includes('--probe'),message=args.filter(a=>a!=='--probe').join(' ').trim()
const skipped=/^(node_modules|dist|\.git|\.playwright|\.claude|\.vscode|\.idea)$|^\.env|^\.DS_Store$|^\.veroeffentlicht$|\.log$/
const secrets=[/\bgh[pousr]_[A-Za-z0-9]{20,}/,/\bgithub_pat_\w{20,}/,/\bsk-[\w-]{20,}/,/[\w.+-]+@(gmail|googlemail|outlook|hotmail|icloud|gmx|web|proton\w*|bluewin)\.\w{2,}/i,
  /[A-Z]:[\\/]+Users[\\/]+\w/,/-----BEGIN [A-Z ]*PRIVATE KEY/]

function run(command,options,input) {
  return new Promise((done,fail)=>{
    const child=spawn(command[0],command.slice(1),{windowsHide:true,...options})
    let out='',err=''
    child.stdout.on('data',d=>{out+=d})
    child.stderr.on('data',d=>{err+=d})
    child.on('error',fail)
    child.on('close',code=>done({code,out,err}))
    child.stdin.end(input??'')
  })
}
async function api(method,route,body) {
  const {code,out,err}=await run(['gh','api','-X',method,route,...(body?['--input','-']:[])],{},body?JSON.stringify(body):undefined)
  if(code!==0) throw new Error(`GitHub ${method} ${route}: ${(err || out).trim().slice(0,400)}`)
  return out.trim()?JSON.parse(out):null
}
/** Lesen ohne Anmeldung, nur für `--probe`. */
async function peek(route) {
  const answer=await fetch(`https://api.github.com/${route}`,{headers:{'User-Agent':'pages-publisher'}})
  if(!answer.ok) throw new Error(`GitHub ${route}: ${answer.status}`)
  return answer.json()
}
/** Commit, auf dem dieser Ordner beruht. Liegt auf GitHub ein anderer, hat dort jemand weitergearbeitet. */
const mark=path.join(root,'.veroeffentlicht')
const known=()=>fs.readFileSync(fs.existsSync(mark)?mark:path.join(root,'.git','refs','heads',branch),'utf8').trim()
const pause=ms=>new Promise(done=>setTimeout(done,ms))

function collect() {
  const files=new Map()
  const walk=folder=>{
    for(const entry of fs.readdirSync(path.join(root,folder),{withFileTypes:true})) {
      if(skipped.test(entry.name) || entry.isSymbolicLink()) continue
      const place=folder?`${folder}/${entry.name}`:entry.name
      if(entry.isDirectory()) walk(place)
      else if(entry.isFile()) files.set(place,plain(fs.readFileSync(path.join(root,place))))
    }
  }
  walk('')
  return files
}
/** Text immer mit LF, damit Windows-Zeilenenden nicht als Änderung zählen. */
const plain=data=>data.includes(0)?data:Buffer.from(data.toString('latin1').replace(/\r\n/g,'\n'),'latin1')
const digest=data=>createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex')

/** Kopie anlegen, darin Typprüfung und Bau. */
async function check(files) {
  const copy=fs.mkdtempSync(path.join(os.tmpdir(),'kazehana-')),link=path.join(copy,'node_modules')
  try {
    for(const [place,data] of files) {
      const target=path.join(copy,place)
      fs.mkdirSync(path.dirname(target),{recursive:true})
      fs.writeFileSync(target,data)
    }
    fs.symlinkSync(path.join(root,'node_modules'),link,'junction')
    const tool=(name,...rest)=>run([process.execPath,path.join(root,'node_modules',...name),...rest],{cwd:copy})
    const [types,build]=await Promise.all([tool(['typescript','bin','tsc'],'--noEmit'),tool(['vite','bin','vite.js'],'build','--logLevel','error')])
    if(types.code!==0) throw new Error(`Typprüfung fehlgeschlagen, nichts veröffentlicht:\n${types.out.slice(0,1500)}`)
    if(build.code!==0) throw new Error(`Bau fehlgeschlagen, nichts veröffentlicht:\n${(build.err || build.out).slice(0,1500)}`)
  } finally {
    // Erst die Verknüpfung lösen, damit beim Aufräumen nie die echten Pakete angefasst werden.
    if(fs.lstatSync(link,{throwIfNoEntry:false})) fs.unlinkSync(link)
    fs.rmSync(copy,{recursive:true,force:true})
  }
}

async function watch(sha) {
  const until=Date.now()+12*60000
  for(;;) {
    const {workflow_runs:[job]}=await api('GET',`repos/${repo}/actions/runs?head_sha=${sha}&per_page=1`)
    if(job?.status==='completed') {
      if(job.conclusion!=='success') throw new Error(`Pipeline: ${job.conclusion}. Einzelheiten: ${job.html_url}`)
      return
    }
    if(Date.now()>until) throw new Error(`Pipeline nach 12 Minuten nicht fertig: ${job?.html_url ?? 'kein Lauf gefunden'}`)
    await pause(6000)
  }
}

const lock=path.join(root,'node_modules','.veroeffentlichen')
function enter() {
  const old=fs.statSync(lock,{throwIfNoEntry:false})
  if(old && Date.now()-old.mtimeMs>20*60000) fs.rmdirSync(lock)
  try {fs.mkdirSync(lock)} catch {throw new Error('Gerade veröffentlicht schon ein anderer Chat. Bitte danach erneut versuchen.')}
}

async function publish() {
  if(!probe && message.length<8) throw new Error('Bitte kurz beschreiben, was neu spielbar ist.')
  const get=probe?peek:route=>api('GET',route),files=collect()
  for(const [place,data] of files) {
    if(data.includes(0) || place==='tools/veroeffentlichen.mjs') continue
    const text=data.toString('utf8'),found=secrets.find(rule=>rule.test(text))
    if(found) throw new Error(`Private Angabe in ${place} (${found.source.slice(0,40)}). Nichts veröffentlicht.`)
  }
  const {object:{sha:parent}}=await get(`repos/${repo}/git/ref/heads/${branch}`)
  if(parent!==known()) throw new Error(`Auf GitHub liegt ein Stand, der nicht von hier kommt (${parent.slice(0,7)}). Nichts veröffentlicht, bitte der Projektleitung melden.`)
  const {tree:{sha:base}}=await get(`repos/${repo}/git/commits/${parent}`)
  const {tree,truncated}=await get(`repos/${repo}/git/trees/${base}?recursive=1`)
  if(truncated) throw new Error('Dateiliste auf GitHub ist unvollständig. Nichts veröffentlicht.')
  const remote=new Map(tree.filter(e=>e.type==='blob').map(e=>[e.path,e]))
  const changed=[...files].filter(([place,data])=>remote.get(place)?.sha!==digest(data)),gone=[...remote.keys()].filter(place=>!files.has(place))
  console.log(`${changed.length} Dateien neu oder geändert, ${gone.length} entfernt.`)
  if(gone.length) console.log(`Entfernt: ${gone.join(', ').slice(0,600)}`)
  if(gone.length>40) throw new Error('Ungewöhnlich viele Dateien fehlen. Nichts veröffentlicht.')
  if(!changed.length && !gone.length) {console.log('GitHub ist schon auf diesem Stand.');return}
  console.log('Prüfe Typen und Bau …')
  await check(files)
  if(probe) {console.log('Probe in Ordnung, nichts geschrieben.');return}

  const entries=gone.map(place=>({path:place,mode:remote.get(place).mode,type:'blob',sha:null})),queue=[...changed]
  await Promise.all(Array.from({length:6},async()=>{
    for(let next=queue.pop();next;next=queue.pop()) {
      const [place,data]=next,{sha}=await api('POST',`repos/${repo}/git/blobs`,{content:data.toString('base64'),encoding:'base64'})
      entries.push({path:place,mode:remote.get(place)?.mode??'100644',type:'blob',sha})
    }
  }))
  const {login,id}=await api('GET','user')
  const {sha:next}=await api('POST',`repos/${repo}/git/trees`,{base_tree:base,tree:entries})
  const {sha}=await api('POST',`repos/${repo}/git/commits`,{message,tree:next,parents:[parent],
    author:{name:login,email:`${id}+${login}@users.noreply.github.com`}})
  await api('PATCH',`repos/${repo}/git/refs/heads/${branch}`,{sha,force:false})
  fs.writeFileSync(mark,sha)
  console.log(`Auf GitHub: ${sha.slice(0,7)} „${message}“. Warte auf die Pipeline …`)
  await watch(sha)
  const {html_url:page}=await api('GET',`repos/${repo}/pages`),{status}=await fetch(page)
  if(status!==200) throw new Error(`Pipeline grün, aber ${page} antwortet mit ${status}.`)
  console.log(`Online: ${page}`)
}

let mine=false
try {
  enter()
  mine=true
  await publish()
} catch(e) {
  console.error(e.message)
  process.exitCode=1
} finally {if(mine) fs.rmdirSync(lock)}
