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
oval(head, hair, 0,.046,.036,.23,.235,.212,0,20)
oval(head, hair, 0,-.083,.183,.132,.139,.088)
form(head, 0x9b4827, [[.078,.01],[.088,.528],[.117,.52],[.301,.062]],40)
form(head, 0xffc46b, [[.106,.537],[.142,.46],[.292,.135],[.326,.052]],40)
for (let i = 0; i < 32; i++) {
  const x = Math.cos(i * tau / 32), z = Math.sin(i * tau / 32)
  stroke(head, 0xd58943, [x*.532,.11,z*.532,.006],[x*.05,.328,z*.05,.002])
}
form(head, red, [[.09,.54],[.112,.54],[.125,.511]],40)
form(head, leather, [[.258,.222],[.295,.142]])
oval(head, gold,0,.321,0,.078,.047,.078)
const eyes = joint(head,'Eyes',0,-.016,-.217)
stroke(head,0x962d3b,[-.032,-.091,-.212,.004],[0,-.102,-.213,.005],[.032,-.091,-.212,.004])
for (const s of [-1, 1]) {
  oval(head, hair, s*.184,-.086,-.114,.046,.18,.06,-s*.14)
  oval(eyes, ink, s*.087,0,0,.021,.035,.014)
  oval(eyes, rice, s*.084,.01,-.013,.008,.01,.008)
  stroke(head,hair,[s*.059,.049,-.218,.004],[s*.106,.056,-.198,.009],[s*.128,.043,-.186,.004])
  oval(head, 0xff866f, s*.128,-.064,-.18,.036,.012,.01)
  stroke(head, gold, [s*.22,.088,.104,.009],[s*.21,-.182,.11,.009])
  oval(head, red,s*.21,-.184,.11,.025,.068,.024)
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
  const len = s === 1 ? .9 : 1.16
  grid(ribbon,red,2,12,(u,v)=>[(u-.5)*(.123-.04*v),-.1*v+.043*Math.sin(v*8)+.014*Math.sin(u*Math.PI),len*v])
  grid(ribbon,gold,2,1,(u,v)=>[(u-.5)*.09,-.09+.043*Math.sin(7.2)+.014*Math.sin(u*Math.PI),len*(.88+v*.035)])
}
oval(coat, leather,.218,.028,.129,.105,.124,.102)
oval(coat, gold,.238,.044,.227,.025,.025,.017)

const jade = 0x27b5a3, deep = 0x127183, pearl = 0xffedab, mint = 0x89f5ca
const momo = joint(scene, 'Momo')
oval(momo, jade,0,0,0,.507,.474,.901,0,24)
oval(momo, pearl,0,-.196,-.029,.429,.323,.784,0,20)
oval(momo, leather,0,.37,.05,.403,.16,.445)
oval(momo, red,0,.415,.05,.409,.132,.408)
const face = joint(momo,'Muzzle',0,.285,-.797)
oval(face, jade,0,.129,0,.56,.493,.499,0,24)
oval(face, pearl,0,-.021,-.349,.399,.242,.335,0,20)
oval(face, mint,0,.052,-.417,.391,.186,.289,0,20)
const dragonEyes = joint(face,'DragonEyes',0,.238,-.386)
stroke(face,deep,[-.23,-.055,-.613,.009],[-.12,-.083,-.659,.009],[0,-.095,-.675,.009],[.12,-.083,-.659,.009],[.23,-.055,-.613,.009])
for (const s of [-1,1]) {
  oval(face, ink,s*.158,.128,-.664,.032,.025,.014)
  oval(dragonEyes, ink,s*.314,0,0,.104,.145,.06)
  oval(dragonEyes, 0xffffff,s*.334,.06,-.045,.035,.048,.022)
  oval(dragonEyes, 0x87fddd,s*.298,-.062,-.052,.024,.022,.014)
  oval(face, 0xf78c69,s*.427,.075,-.305,.078,.036,.047)
  stroke(face, gold,[s*.248,.453,0,.111],[s*.335,.73,.146,.073],[s*.291,.844,.233,.047],[s*.345,.925,.31,.001])
  stroke(face, gold,[s*.325,.696,.136,.057],[s*.47,.819,.142,.002])
  const ear = joint(face,`Ear${s}`,s*.42,.24,.126)
  oval(ear, deep,s*.129,.124,.01,.138,.354,.117,-s*.81)
  oval(ear, mint,s*.14,.145,.059,.103,.268,.106,-s*.81)
  for(let j=0;j<3;j++) oval(face,pearl,s*(.11+j*.072),.51-j*.053,-.308-j*.022,.028,.031,.025)
  for(let i=0;i<3;i++) oval(face,deep,s*(.502-i*.047),.048-i*.099,.036,.103,.062,.282,s*.32)
  for(const z of [-.43,.463]){
    const leg = joint(momo,`${z<0?'Fore':'Hind'}${s}`,s*.356,-.237,z)
    oval(leg, deep,0,0,0,.137,.244,.16,s*.45)
    oval(leg, mint,s*.074,-.177,0,.123,.121,.206)
    for (let j=-1;j<=1;j++) oval(leg,pearl,s*.074+j*.054,-.2,-.168,.026,.022,.049)
  }
  const wing = joint(momo,`Wing${s}`,s*.327,.145,-.172)
  const ribs = [[0,0,0],[.57,.24,-.263],[1.48,.36,-.33],[1.325,.231,.2],[1.05,.168,.594],[.664,.118,.781],[.132,.036,.692]]
  for (let i=1; i<ribs.length-1;i++) {
    const a = ribs[i], b = ribs[i+1]
    grid(wing,i===1 ? deep : mint,8,5,(u,v)=>{
      const f=v*(1-(i>1?.146:0)*Math.sin(u*Math.PI))
      return [s*f*(a[0]+(b[0]-a[0])*u), f*(a[1]+(b[1]-a[1])*u)+.078*Math.sin(Math.PI*v), f*(a[2]+(b[2]-a[2])*u)]
    })
    stroke(wing,i===1?gold:deep,[0,0,0,.055],[b[0]*s*.5,b[1]*.5+.078,b[2]*.5,.031],[b[0]*s,b[1],b[2],.009])
  }
}
let tail = momo
for (let j=0;j<8;j++) {
  tail = joint(tail,`Tail${j}`,0,0,j ? .199 : .609)
  const r = .27-j*.029
  oval(tail,j===6?gold:jade,0,0,.064,r,r,.233)
  oval(tail,gold,0,r,.06,r*.28,r*.543,r*.451)
}
for (let j=-1;j<=1;j++) oval(tail,mint,j*.103,0,.34,.076,.146,.253)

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
