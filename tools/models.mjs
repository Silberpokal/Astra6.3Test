import { mkdir } from 'node:fs/promises'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { MeshoptEncoder } from 'meshoptimizer'
import { Color, Vector3 } from 'three'

const doc = new Document()
const scene = doc.createScene('Gefährten')
const buffer = doc.createBuffer()
const material = doc.createMaterial().setDoubleSided(true).setMetallicFactor(0).setRoughnessFactor(.85)
const parts = new Map()
const tau = 2 * Math.PI
function joint(parent, name, x = 0, y = 0, z = 0) {
  const node = doc.createNode(name).setTranslation([x, y, z])
  parent.addChild(node)
  parts.set(node, { pos: [], col: [], indices: [] })
  return node
}
function grid(node, color, u, v, sample) {
  const { pos, col, indices } = parts.get(node)
  const rgb = new Color(color).toArray()
  for (let j = 0; j <= v; j++) {
    for (let i = 0; i <= u; i++) {
      const a = pos.length / 3
      pos.push(...sample(i / u, j / v))
      col.push(...rgb, 1)
      if (i < u && j < v) indices.push(a, a + u + 1, a + 1, a + 1, a + u + 1, a + u + 2)
    }
  }
}
function oval(node, color, x, y, z, w, h, d, tilt = 0, n = 12) {
  grid(node, color, n, Math.floor(n * .66), (u, v) => {
    const r = Math.sin(v * Math.PI)
    const dx = w * r * Math.cos(u * tau), dy = -h * Math.cos(v * Math.PI)
    return [x + dx * Math.cos(tilt) - dy * Math.sin(tilt), y + dy * Math.cos(tilt) + dx * Math.sin(tilt), z + d * r * Math.sin(u * tau)]
  })
}
function form(node, color, rings, n = 24) {
  grid(node, color, n, rings.length - 1, (u, v) => {
    const [y, w, d = w, z = 0, wave = 0] = rings[Math.round(v * (rings.length - 1))]
    return [w * Math.cos(u * tau), y + Math.sin(u * tau * 6) * wave, z + d * Math.sin(u * tau)]
  })
}
function stroke(node, color, ...points) {
  const vs = points.map(p => new Vector3(...p))
  grid(node, color, 8, points.length - 1, (u, v) => {
    const j = Math.round(v * (points.length - 1))
    const dir = vs[Math.min(vs.length - 1, j + 1)].clone().sub(vs[Math.max(0, j - 1)]).normalize()
    const axis = new Vector3(Math.abs(dir.x) > .95 ? 0 : 1, Math.abs(dir.x) > .95 ? 1 : 0, 0)
    return axis.cross(dir).normalize().applyAxisAngle(dir, -u * tau).multiplyScalar(points[j][3]).add(vs[j]).toArray()
  })
}
const ink = 0x22213b, hair = 0x2c1d30, gold = 0xffbf52, rice = 0xffeac2, red = 0xea2531
const sea = 0x10445b, blue = 0x1e8590, skin = 0xffbd8b, leather = 0x643044
const nami = joint(scene, 'Nami')
const coat = joint(nami, 'Coat', 0, .78)
form(coat, ink, [[-.26,.32,.235,0,.026],[.14,.18,.127],[.49,.226,.15],[.58,.1,.1]])
form(coat, blue, [[-.203,.315,.24,0,.02],[.1,.182,.14]])
form(coat, red, [[.02,.211,.168],[.14,.195,.153]])
form(coat, gold, [[.095,.205,.166],[.115,.204,.164]])
form(coat, sea, [[.18,.344,.246,.06,.023],[.46,.288,.192],[.59,.14,.15]])
form(coat, gold, [[.175,.349,.252,.06,.023],[.201,.347,.25,.057,.023]])
form(coat, red, [[.47,.264,.215],[.565,.246,.202],[.636,.18,.16]])
oval(coat, 0xad1329, -.057,.54,.202,.108,.08,.076)
for (let i = 0; i < 5; i++) {
  const a = i * tau / 5
  oval(coat, gold, -.059 * Math.sin(a), .338 + .059 * Math.cos(a), .257 - .016 * Math.cos(a), .023,.049,.016,a,8)
}
oval(coat, rice, 0,.338,.267,.02,.02,.018)
const head = joint(coat, 'Head', 0,.73,-.018)
oval(head, skin, 0,0,-.034,.205,.216,.199,0,20)
oval(head, hair, 0,.05,.036,.236,.238,.216,0,24)
oval(head, hair, 0,-.07,.13,.17,.17,.12,0,16)
// Strähnen vom Scheitel über Stirn und Schläfen
for (const [x, y, z, w] of [[-.17,.045,-.2,.034],[-.105,.07,-.232,.04],[-.035,.085,-.243,.036],[.04,.06,-.245,.042],[.11,.075,-.23,.038],[.172,.04,-.198,.034]])
  stroke(head, hair, [x*.25,.27,-.06,w*.8],[x*.72,.215,-.185,w*1.15],[x,y+.06,z,w*.8],[x*1.08,y-.01,z+.004,.003])
for (let i = 0; i < 9; i++) {
  const a = (i-4)*.36, x = Math.sin(a), z = Math.cos(a)
  stroke(head, i%2 ? 0x3a2740 : hair, [x*.09,.275,z*.07+.02,.04],[x*.225,.12,z*.2+.045,.052],[x*.235,-.08,z*.185+.05,.045],[x*.2,-.23-.02*(i%3),z*.15+.06,.004])
}
const hat = joint(head, 'Hat')
form(hat, 0x9b4827, [[.078,.01],[.088,.528],[.117,.52],[.301,.062]],48)
form(hat, 0xffc46b, [[.106,.537],[.142,.46],[.292,.135],[.326,.052]],48)
for (let i = 0; i < 40; i++) {
  const x = Math.cos(i * tau / 40), z = Math.sin(i * tau / 40)
  stroke(hat, 0xd58943, [x*.532,.11,z*.532,.006],[x*.05,.328,z*.05,.002])
}
for (const [y, r] of [[.17,.39],[.225,.265]]) form(hat, 0xe0a04e, [[y-.004,r+.006],[y+.004,r-.006]],48)
form(hat, red, [[.09,.54],[.112,.54],[.125,.511]],48)
form(hat, leather, [[.258,.222],[.295,.142]])
oval(hat, gold,0,.321,0,.078,.047,.078)
for (const s of [-1,1]) {
  stroke(hat, gold, [s*.22,.088,.104,.009],[s*.21,-.182,.11,.009])
  oval(hat, red,s*.21,-.184,.11,.025,.068,.024)
}
// Zopf in vier Gliedern mit roter Schleife
let pony = head
for (let i = 0; i < 4; i++) {
  pony = joint(pony, `Pony${i}`, 0, i ? -.165 : -.03, i ? 0 : .235)
  const r = [.075,.082,.068,.045][i]
  for (let k = 0; k < 5; k++) {
    const a = k*tau/5+i, x = Math.cos(a)*r*.45, z = Math.sin(a)*r*.45
    stroke(pony, k%2 ? 0x3a2740 : hair, [x*.6,.02,z*.6,r*.5],[x*1.2,-.09,z*1.2,r*.62],[x*.9,-.19,z*.9,i===3?.004:r*.5])
  }
  if (!i) {
    form(pony, red, [[-.035,.06],[-.005,.072],[.025,.056]],14)
    for (const s of [-1,1]) stroke(pony, red, [0,0,.05,.012],[s*.075,.04,.075,.03],[s*.12,.0,.07,.005])
  }
}
const eyes = joint(head,'Eyes',0,-.016,-.217)
stroke(head,0x962d3b,[-.032,-.091,-.212,.004],[0,-.102,-.213,.005],[.032,-.091,-.212,.004])
for (const s of [-1, 1]) {
  stroke(head, hair, [s*.19,.12,-.12,.05],[s*.212,-.05,-.135,.046],[s*.2,-.2,-.12,.03],[s*.185,-.29,-.105,.003])
  oval(eyes, ink, s*.087,0,.002,.031,.045,.015,0,14)
  oval(eyes, 0x2a7d86, s*.088,-.006,-.007,.022,.031,.012,0,12)
  oval(eyes, ink, s*.088,-.001,-.012,.012,.018,.009)
  oval(eyes, 0xffffff, s*.08,.016,-.019,.009,.011,.004)
  oval(eyes, 0xc9fff0, s*.096,-.018,-.017,.005,.006,.004)
  stroke(eyes, hair, [s*.05,.03,-.002,.004],[s*.086,.049,-.01,.007],[s*.125,.03,.008,.004],[s*.137,.037,.016,.001])
  stroke(head,hair,[s*.059,.049,-.218,.004],[s*.106,.056,-.198,.009],[s*.128,.043,-.186,.004])
  oval(head, 0xff866f, s*.128,-.064,-.18,.036,.012,.01)
  const arm = joint(coat, `Sleeve${s}`, s*.223,.424,0)
  form(arm, rice, [[-.36,.132,.138],[0,.096,.1],[.05,.04]],14)
  form(arm, red, [[-.384,.134,.139],[-.339,.137,.141]],14)
  form(arm, gold, [[-.319,.133,.14],[-.303,.132,.139]],14)
  stroke(arm,sea,[s*.113,-.169,0,.014],[s*.113,-.218,.052,.014],[s*.123,-.263,0,.014],[s*.113,-.218,-.052,.014],[s*.113,-.169,0,.014])
  oval(arm, leather,0,-.42,0,.071,.12,.073)
  oval(arm, skin,0,-.528,0,.065,.078,.059)
  const leg = joint(nami, `Leg${s}`,s*.12,.757)
  oval(leg, ink,0,-.214,0,.102,.281,.108)
  const knee = joint(leg, `Knee${s}`,0,-.364)
  form(knee, leather, [[-.338,.063],[-.091,.089],[-.04,.074]],12)
  for (let j = 0; j < 3; j++) {
    const y = -.103 - .065*j
    form(knee, j ? 0xaa5142 : gold, [[y,.092-j*.005],[y+.021,.093-j*.005]],12)
  }
  oval(knee, ink,0,-.32,-.044,.089,.078,.15)
  const ribbon = joint(coat, `Silk${s}`, -.058,.54,.24)
  const len = s === 1 ? 1.2 : 1.55
  grid(ribbon,red,4,26,(u,v)=>[(u-.5)*(.123-.04*v),-.1*v+.043*Math.sin(v*8)+.014*Math.sin(u*Math.PI),len*v])
  grid(ribbon,gold,4,1,(u,v)=>[(u-.5)*.09,-.09+.043*Math.sin(7.2)+.014*Math.sin(u*Math.PI),len*(.88+v*.035)])
}
// Kurzer Reiseumhang, außen Meerblau, Saum in Gold und Zinnober
const cape = joint(coat, 'Cape', 0,.555,.13)
const fall = (u, v, out = 0) => { const a = (u-.5)*(2.5-.5*v), r = .2+.13*v; return [Math.sin(a)*(r+out)*1.12, -.74*v-.05*Math.cos(a*2)*v, Math.cos(a)*(r+out)*.62-.06+.02*Math.sin(u*26)*v] }
grid(cape, sea, 28, 16, (u, v) => fall(u, v))
grid(cape, 0x1a6f7c, 28, 5, (u, v) => fall(u, .55+.27*v, .004))
grid(cape, gold, 28, 1, (u, v) => fall(u, .9+.035*v, .006))
grid(cape, red, 28, 1, (u, v) => fall(u, .945+.055*v, .006))
for (const s of [-1,1]) oval(coat, gold, s*.17,.545,-.1,.03,.03,.02)
oval(coat, leather,.218,.028,.129,.105,.124,.102)
oval(coat, gold,.238,.044,.227,.025,.025,.017)

// Momo hat ein Skelett und entsteht beim Start in src/momo.ts. Hier bleibt nur sein Platz.
joint(scene, 'Momo')

for (const [node,{pos,col,indices}] of parts) {
  if (!pos.length) continue
  const attr = (type, array) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(array)
  const primitive = doc.createPrimitive().setMaterial(material)
    .setAttribute('POSITION',attr('VEC3',new Float32Array(pos)))
    .setAttribute('COLOR_0',attr('VEC4',new Uint8Array(col.map(c=>Math.round(c*255)))).setNormalized(true))
    .setIndices(attr('SCALAR',new Uint16Array(indices)))
  node.setMesh(doc.createMesh().addPrimitive(primitive))
}
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({'meshopt.encoder':MeshoptEncoder})
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER})
await mkdir('public',{recursive:true})
await io.write('public/companions.glb',doc)
