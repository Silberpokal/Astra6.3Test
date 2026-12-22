import { mkdir } from 'node:fs/promises'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { MeshoptEncoder } from 'meshoptimizer'
import { Color, Vector3 } from 'three'

// Schreibt public/companions.glb: Nami als ein Netz mit Skelett. Meter, Füße bei y = 0, Blick nach −z, +x ist rechts.
// Momo entsteht beim Start in src/momo.ts, hier bleibt nur sein Platz.

const tau = 2 * Math.PI, { sin, cos, abs, min, max } = Math
const mix = (a, b, t) => a + (b - a) * t
const smooth = (x, a, b) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const blend = (a, b, t) => new Color(a).lerp(new Color(b), min(1, max(0, t)))
/** Weiche Kurve durch Stützpunkte beliebiger Länge, zum Beispiel x, y, z, Radius. */
function curve(points, n) {
  const m = points.length - 1
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = i / n * m, k = min(m - 1, Math.floor(s)), t = s - k, g = j => points[min(m, max(0, j))]
    return points[0].map((_, c) => {
      const a = g(k - 1)[c], b = g(k)[c], d = g(k + 1)[c], e = g(k + 2)[c]
      return .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t)
    })
  })
}

// ---------------------------------------------------------------- Gelenke
const names = [], parents = [], rest = []
function bone(name, parent, at) { names.push(name); parents.push(parent); rest.push(at) }
const C = .78, H = [0, 1.51, -.018], inHead = (x, y, z) => [x, H[1] + y, H[2] + z]
bone('Hips', 'Nami', [0, C, 0]); bone('Coat', 'Nami', [0, C, 0]); bone('Head', 'Coat', H); bone('Hat', 'Head', H)
const eyesAt = inHead(0, -.016, -.217)
bone('Eyes', 'Head', eyesAt); bone('Iris', 'Eyes', eyesAt); bone('Joy', 'Head', eyesAt)
bone('Lip', 'Head', inHead(0, -.102, -.213)); bone('Gape', 'Head', inHead(0, -.106, -.207))
for (const s of [-1, 1]) {
  bone(`Smile${s}`, 'Head', inHead(s * .032, -.091, -.212)); bone(`Brow${s}`, 'Head', inHead(s * .095, .052, -.205)); bone(`Lock${s}`, 'Head', inHead(s * .212, -.04, -.135))
  bone(`Sleeve${s}`, 'Coat', [s * .223, 1.204, 0]); bone(`Fore${s}`, 'Coat', [s * .223, 1.204, 0])
  bone(`Leg${s}`, 'Nami', [s * .12, .757, 0]); bone(`Knee${s}`, `Leg${s}`, [s * .12, .393, 0]); bone(`Foot${s}`, `Knee${s}`, [s * .12, .1, 0])
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const a = (30 + 60 * i) * Math.PI / 180, w = [.21, .262][j], d = [.16, .2][j]
    bone(`Skirt${s}_${i}_${j}`, j ? `Skirt${s}_${i}_0` : 'Hips', [s * sin(a) * w, [.81, .67][j], -cos(a) * d])
  }
}
for (let i = 0; i < 4; i++) bone(`Pony${i}`, i ? `Pony${i - 1}` : 'Head', inHead(0, -.03 - .165 * i, .235))
// Umhang: leicht vom Rücken abgestellt, damit er auf dem Überwurf liegt.
const fall = (u, v, out = 0) => {
  const a = (u - .5) * (2.5 - .5 * v), r = .2 + .13 * v
  const x = sin(a) * (r + out) * 1.12, y = -.74 * v - .05 * cos(a * 2) * v, z = cos(a) * (r + out) * .62 - .06 + .016 * sin(u * 26) * v
  return [x, 1.335 + y * .987 + z * .159, .13 - y * .159 + z * .987]
}
for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) bone(`Cape${i}_${j}`, j ? `Cape${i}_${j - 1}` : 'Coat', fall([.14, .5, .86][i], j / 3))
const silkLength = s => s === 1 ? 1.2 : 1.55, silkAt = (s, v) => [-.058 + s * (.02 + .16 * v), 1.32 - .66 * silkLength(s) * v, .24 + .75 * silkLength(s) * v]
for (const s of [-1, 1]) for (let j = 0; j < 6; j++) bone(`Silk${s}_${j}`, j ? `Silk${s}_${j - 1}` : 'Coat', silkAt(s, j / 6))

// ---------------------------------------------------------------- Formen
const pos = [], nor = [], col = [], joints = [], weights = [], idx = []
/** Werkstoffe, gelesen in src/nami.ts. */
const kind = { cloth: 0, skin: 1, hair: 2, eye: 3, silk: 4 }
/** Fläche aus zwei Parametern. `o.color(p,u,v)` und `o.bones(p,u,v)` dürfen feste Werte sein. */
function sheet(nu, nv, f, o) {
  const start = pos.length / 3, e = .004, a = new Vector3(), b = new Vector3(), n = new Vector3(), edge = x => o.loop ? x : min(1, max(0, x))
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, p = f(u, v), w = min(.97, max(.03, v)), near = o.pole ? w : v
    a.set(...f(edge(u + e), near)).sub(b.set(...f(edge(u - e), near)))
    n.set(...f(u, min(1, near + e))).sub(b.set(...f(u, max(0, near - e)))).cross(a).normalize()
    pos.push(...p); nor.push(n.x || 0, n.y || 0, n.z || 0)
    const c = o.color instanceof Function ? o.color(p, u, v) : new Color(o.color)
    col.push(c.r, c.g, c.b, (o.kind ?? 0) / 8)
    const list = (o.bones instanceof Function ? o.bones(p, u, v) : [[o.bones, 1]]).filter(x => x[1] > .004).sort((x, y) => y[1] - x[1]).slice(0, 4)
    const sum = list.reduce((x, y) => x + y[1], 0)
    for (let k = 0; k < 4; k++) {
      const at = list[k] ? names.indexOf(list[k][0]) : 0
      if (at < 0) throw new Error(`Gelenk fehlt: ${list[k][0]}`)
      joints.push(at); weights.push(list[k] ? list[k][1] / sum : 0)
    }
    if (i < nu && j < nv) { const q = start + j * (nu + 1) + i; idx.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2) }
  }
}
const oval = ([ox, oy, oz], color, x, y, z, w, h, d, bones, { tilt = 0, n = 20, ...o } = {}) => sheet(n, Math.round(n * .7), (u, v) => {
  const r = sin(v * Math.PI), dx = w * r * cos(u * tau), dy = -h * cos(v * Math.PI)
  return [ox + x + dx * cos(tilt) - dy * sin(tilt), oy + y + dy * cos(tilt) + dx * sin(tilt), oz + z + d * r * sin(u * tau)]
}, { color, bones, loop: true, pole: true, ...o })
/** Ringe [Höhe, Breite, Tiefe, z, Welle]; `soft` rundet zwischen ihnen. */
function form([ox, oy, oz], color, rings, bones, { n = 40, soft = 5, ...o } = {}) {
  const full = rings.map(([y, w, d = w, z = 0, wave = 0]) => [y, w, d, z, wave]), steps = soft ? curve(full, (full.length - 1) * soft) : full
  sheet(n, steps.length - 1, (u, v) => {
    const s = v * (steps.length - 1), k = min(steps.length - 2, Math.floor(s)), [y, w, d, z, wave] = steps[k].map((x, i) => mix(x, steps[k + 1][i], s - k))
    return [ox + w * cos(u * tau), oy + y + sin(u * tau * 6) * wave, oz + z + d * sin(u * tau)]
  }, { color, bones, loop: true, ...o })
}
/** Strähne oder Schnur durch Punkte [x, y, z, Radius]. */
function stroke([ox, oy, oz], color, points, bones, { sides = 10, n = (points.length - 1) * 5, ...o } = {}) {
  const line = curve(points, n), at = i => new Vector3(...line[min(n, max(0, i))]), frames = []
  let side = null
  for (let i = 0; i <= n; i++) {
    const dir = at(i + 1).sub(at(i - 1)).normalize()
    side ??= new Vector3(abs(dir.x) > .9 ? 0 : 1, abs(dir.x) > .9 ? 1 : 0, 0)
    side = side.clone().addScaledVector(dir, -side.dot(dir)).normalize()
    frames.push([at(i), side, dir.clone().cross(side), max(.0004, line[i][3])])
  }
  sheet(sides, n, (u, v) => {
    const s = v * n, k = min(n - 1, Math.floor(s)), t = s - k, [p, x, y, r] = frames[k], [p1, x1, y1, r1] = frames[k + 1]
    const q = p.clone().lerp(p1, t).addScaledVector(x.clone().lerp(x1, t), mix(r, r1, t) * cos(u * tau)).addScaledVector(y.clone().lerp(y1, t), mix(r, r1, t) * sin(u * tau))
    return [ox + q.x, oy + q.y, oz + q.z]
  }, { color, bones, loop: true, ...o })
}

const ink = 0x22213b, hair = 0x2c1d30, lit = 0x3a2740, gold = 0xffbf52, rice = 0xffeac2, red = 0xea2531
const sea = 0x10445b, blue = 0x1e8590, skin = 0xffbd8b, leather = 0x643044
const coat = [0, C, 0], O = [0, 0, 0]

// ---------------------------------------------------------------- Rumpf
form(coat, ink, [[.02, .172, .12], [.14, .18, .127], [.49, .226, .15], [.58, .1, .1]], 'Coat')
// Der Rock hängt an sechs Bahnen rund um die Hüfte.
const skirtBones = p => {
  const a = Math.atan2(p[0], -p[2]) / (Math.PI / 3) - .5 + 6, k = Math.floor(a), t = a - k
  const held = 1 - smooth(.83 - p[1], 0, .07), low = smooth(.71 - p[1], 0, .08), out = [['Hips', held]]
  for (const [lane, w] of [[k % 6, 1 - t], [(k + 1) % 6, t]]) {
    const name = lane < 3 ? `Skirt1_${lane}` : `Skirt-1_${5 - lane}`
    out.push([`${name}_0`, (1 - held) * w * (1 - low)], [`${name}_1`, (1 - held) * w * low])
  }
  return out
}
const skirt = (color, from, to, w0, w1, d0, d1, wave, o = {}) => sheet(48, 10, (u, v) => {
  const w = mix(w0, w1, v), d = mix(d0, d1, v)
  return [w * cos(u * tau), C + mix(from, to, v) + sin(u * tau * 6) * wave * v * v, d * sin(u * tau)]
}, { color, bones: skirtBones, loop: true, ...o })
skirt(ink, .1, -.26, .172, .318, .132, .235, .026)
skirt(blue, .1, -.203, .182, .315, .14, .24, .02)
form(coat, red, [[.012, .2, .158], [.02, .211, .168], [.08, .206, .164], [.14, .195, .153], [.146, .186, .145]], 'Coat')
form(coat, gold, [[.092, .2, .16], [.097, .2085, .1685], [.113, .207, .167], [.118, .198, .158]], 'Coat', { soft: 3 })
form(coat, sea, [[.18, .344, .246, .06, .023], [.32, .322, .226, .036, .01], [.46, .288, .192], [.59, .14, .15]], 'Coat', { n: 48 })
form(coat, gold, [[.172, .347, .249, .06, .023], [.18, .351, .254, .06, .023], [.196, .349, .252, .058, .023], [.203, .345, .247, .056, .023]], 'Coat', { n: 48, soft: 2 })
form(coat, red, [[.455, .25, .2], [.47, .264, .215], [.52, .262, .215], [.565, .246, .202], [.61, .212, .182], [.636, .18, .16], [.63, .15, .135]], 'Coat')
oval(coat, 0xad1329, -.057, .54, .202, .108, .08, .076, 'Coat', { n: 24 })
for (let i = 0; i < 5; i++) { const a = i * tau / 5; oval(coat, gold, -.059 * sin(a), .338 + .059 * cos(a), .257 - .016 * cos(a), .023, .049, .016, 'Coat', { tilt: a, n: 14 }) }
oval(coat, rice, 0, .338, .267, .02, .02, .018, 'Coat', { n: 14 })
for (const s of [-1, 1]) oval(coat, gold, s * .17, .545, -.1, .03, .03, .02, 'Coat', { n: 16 })
oval(coat, leather, .218, .028, .129, .105, .124, .102, 'Coat', { n: 24 })
oval(coat, gold, .238, .044, .227, .025, .025, .017, 'Coat', { n: 14 })

// ---------------------------------------------------------------- Gesicht
/** Punkt auf dem Gesicht: Länge 0 vorn, Breite nach oben. Kinn etwas schmaler, Wangen etwas voller, ein Hauch von Nase. */
const face = (lon, lat, out = 1) => {
  const front = max(0, cos(lon)), low = smooth(-sin(lat), .3, 1), cheek = .007 * Math.exp(-(((lat + .36) / .24) ** 2) - ((abs(lon) - .72) / .34) ** 2)
  const nose = .011 * Math.exp(-(((lat + .2) / .06) ** 2) - (lon / .06) ** 2), r = out + cheek / .2
  return [H[0] + .205 * r * cos(lat) * sin(lon) * (1 - .13 * low * front), H[1] + .216 * r * sin(lat), H[2] - .034 - (.199 * r + nose) * cos(lat) * cos(lon)]
}
// Vorn dicht vernetzt, damit Nase und Wangen weich bleiben.
sheet(48, 32, (u, v) => { const x = u * 2 - 1; return face(Math.PI * (.45 * x + .55 * x ** 3), (v - .5) * Math.PI) }, { color: skin, kind: kind.skin, bones: 'Head', loop: false, pole: true })
for (const s of [-1, 1]) sheet(24, 6, (u, v) => face(s * .71 + .22 * v * cos(u * tau), -.31 + .1 * v * sin(u * tau), 1.007 - .003 * v), { color: (p, u, v) => blend(0xff8f78, skin, smooth(v, .1, 1)), kind: kind.skin, bones: 'Head', loop: true, pole: true })
// Mund: Winkel und Mitte bewegt src/nami.ts.
stroke(H, 0x962d3b, [[-.032, -.091, -.2135, .0022], [-.016, -.0985, -.2145, .0042], [0, -.1015, -.2145, .0047], [.016, -.0985, -.2145, .0042], [.032, -.091, -.2135, .0022]],
  p => { const t = smooth(abs(p[0]), .003, .029); return [['Lip', 1 - t], [p[0] < 0 ? 'Smile-1' : 'Smile1', t]] }, { sides: 8 })
oval(H, 0x6d1c2d, 0, -.106, -.2065, .0205, .0165, .009, 'Gape', { n: 20, kind: kind.skin })
oval(H, 0xf0787a, 0, -.1135, -.2115, .0125, .0072, .0055, 'Gape', { n: 14, kind: kind.skin })
for (const s of [-1, 1]) {
  const e = eyesAt, eye = { kind: kind.eye, n: 24 }
  oval(e, ink, s * .087, 0, .002, .0325, .0465, .015, 'Eyes', eye)
  sheet(24, 16, (u, v) => { const r = sin(v * Math.PI); return [e[0] + s * .0875 + .0245 * r * cos(u * tau), e[1] - .005 - .0345 * cos(v * Math.PI), e[2] - .0065 + .0125 * r * sin(u * tau)] },
    { color: p => blend(0x5cc9bd, 0x1d6470, smooth(p[1] - e[1], -.033, .02)), kind: kind.eye, bones: 'Iris', loop: true, pole: true })
  oval(e, ink, s * .0875, 0, -.0125, .0125, .0185, .009, 'Iris', eye)
  oval(e, 0xffffff, s * .0785, .017, -.0195, .0102, .0125, .004, 'Iris', eye)
  oval(e, 0xc9fff0, s * .0965, -.018, -.0175, .0058, .0068, .004, 'Iris', eye)
  stroke(e, hair, [[s * .05, .029, -.002, .003], [s * .066, .043, -.007, .0062], [s * .09, .0495, -.01, .0075], [s * .118, .037, .004, .0055], [s * .139, .039, .017, .0006]], 'Eyes')
  stroke(e, hair, [[s * .052, -.012, -.004, .002], [s * .067, .009, -.009, .0062], [s * .088, .018, -.0105, .0072], [s * .108, .009, -.005, .0062], [s * .122, -.012, .004, .002]], 'Joy')
  stroke(H, hair, [[s * .058, .0485, -.2185, .0028], [s * .082, .0575, -.2095, .0072], [s * .106, .0565, -.198, .0078], [s * .129, .043, -.186, .0025]], `Brow${s}`)
}

// ---------------------------------------------------------------- Haar
const strand = (p, u, v) => blend(hair, lit, .25 + .75 * v), silky = { kind: kind.hair }
oval(H, hair, 0, .05, .036, .236, .238, .216, 'Head', { n: 40, ...silky })
oval(H, hair, 0, -.07, .13, .17, .17, .12, 'Head', { n: 28, ...silky })
for (const [x, y, z, w] of [[-.17, .045, -.2, .034], [-.105, .07, -.232, .04], [-.035, .085, -.243, .036], [.04, .06, -.245, .042], [.11, .075, -.23, .038], [.172, .04, -.198, .034]])
  stroke(H, strand, [[x * .25, .27, -.06, w * .8], [x * .72, .215, -.185, w * 1.15], [x, y + .06, z, w * .8], [x * 1.08, y - .01, z + .004, .002]], 'Head', { sides: 10, n: 14, ...silky })
for (let i = 0; i < 9; i++) {
  const a = (i - 4) * .36, x = sin(a), z = cos(a)
  stroke(H, i % 2 ? lit : hair, [[x * .09, .275, z * .07 + .02, .04], [x * .225, .12, z * .2 + .045, .052], [x * .235, -.08, z * .185 + .05, .045], [x * .2, -.23 - .02 * (i % 3), z * .15 + .06, .003]], 'Head', { sides: 10, n: 14, ...silky })
}
for (const s of [-1, 1]) stroke(H, strand, [[s * .19, .12, -.12, .05], [s * .212, -.05, -.135, .046], [s * .204, -.19, -.122, .031], [s * .186, -.29, -.107, .002]],
  p => { const t = smooth(H[1] - p[1], .0, .16); return [['Head', 1 - t], [`Lock${s}`, t]] }, { sides: 10, n: 16, ...silky })
// Zopf: durchgehende Strähnen statt vier Glieder
const tail = p => {
  const g = min(3.999, max(0, (H[1] - .03 - p[1]) / .165)), j = Math.floor(g), t = smooth(g - j, .55, 1) * .5, back = j ? smooth(1 - g + j, .55, 1) * .5 : 0
  return [[`Pony${j}`, 1 - (j < 3 ? t : 0) - back], ...(j < 3 ? [[`Pony${j + 1}`, t]] : []), ...(j ? [[`Pony${j - 1}`, back]] : [])]
}
const girth = [[0, .05, .036], [.09, .078, .05], [.2, .08, .05], [.36, .076, .05], [.5, .064, .045], [.61, .042, .031], [.69, .016, .003]]
for (let k = 0; k < 6; k++) stroke(H, k === 5 ? hair : (p, u, v) => blend(k % 2 ? lit : hair, lit, v * .6),
  girth.map(([d, r, w], j) => { const a = k * tau / 5 + d * 3.2, m = k === 5 ? 0 : .62; return [cos(a) * r * m, -.01 - d * (k === 5 ? .92 : 1 - .05 * (k % 3)), .235 + sin(a) * r * m, k === 5 ? w * 1.15 : w * .92] }), tail, { sides: 9, n: 22, ...silky })
const bow = [0, H[1] - .03, H[2] + .235]
form(bow, red, [[-.035, .06], [-.005, .072], [.025, .056]], 'Pony0', { n: 24 })
for (const s of [-1, 1]) stroke(bow, red, [[0, 0, .05, .012], [s * .04, .032, .066, .021], [s * .08, .036, .076, .028], [s * .122, 0, .07, .004]], 'Pony0')

// ---------------------------------------------------------------- Hut
form(H, 0x9b4827, [[.078, .01], [.088, .528], [.117, .52], [.301, .062]], 'Hat', { n: 48, soft: 0 })
form(H, 0xffc46b, [[.106, .537], [.142, .46], [.21, .31], [.292, .135], [.326, .052]], 'Hat', { n: 48 })
for (let i = 0; i < 40; i++) {
  const x = cos(i * tau / 40), z = sin(i * tau / 40)
  stroke(H, 0xd58943, [[x * .532, .11, z * .532, .006], [x * .46, .1435, z * .46, .0055], [x * .31, .2115, z * .31, .0045], [x * .135, .2935, z * .135, .003], [x * .05, .328, z * .05, .002]], 'Hat', { sides: 4, n: 8 })
}
for (const [y, r] of [[.17, .402], [.225, .283]]) form(H, 0xe0a04e, [[y - .006, r + .008], [y + .003, r + .004], [y + .006, r - .012]], 'Hat', { n: 48, soft: 2 })
form(H, red, [[.09, .532], [.092, .541], [.112, .543], [.124, .52], [.125, .508]], 'Hat', { n: 48, soft: 3 })
form(H, leather, [[.256, .236], [.27, .228], [.306, .142], [.309, .13]], 'Hat', { n: 48, soft: 2 })
oval(H, gold, 0, .321, 0, .078, .047, .078, 'Hat', { n: 24 })
for (const s of [-1, 1]) {
  stroke(H, gold, [[s * .22, .088, .104, .009], [s * .21, -.182, .11, .009]], 'Hat')
  oval(H, red, s * .21, -.184, .11, .025, .068, .024, 'Hat', { n: 16 })
}

// ---------------------------------------------------------------- Arme und Beine
for (const s of [-1, 1]) {
  const at = [s * .223, 1.204, 0], leg = [s * .12, .757, 0], knee = [s * .12, .393, 0]
  const arm = p => { const t = smooth(1.204 - p[1], .11, .31); return [[`Sleeve${s}`, 1 - t], [`Fore${s}`, t]] }
  form(at, rice, [[-.36, .132, .138], [-.18, .117, .122], [0, .096, .1], [.036, .062, .066], [.056, .004, .004]], arm, { n: 32 })
  form(at, red, [[-.386, .13, .135], [-.38, .135, .14], [-.342, .138, .142], [-.336, .131, .137]], arm, { n: 32, soft: 2 })
  form(at, gold, [[-.32, .13, .137], [-.317, .134, .141], [-.305, .133, .14], [-.301, .128, .135]], arm, { n: 32, soft: 2 })
  const mark = [[s * .113, -.169, 0], [s * .115, -.2, .034], [s * .113, -.218, .052], [s * .118, -.242, .032], [s * .123, -.263, 0], [s * .118, -.242, -.032], [s * .113, -.218, -.052], [s * .115, -.2, -.034], [s * .113, -.169, 0]]
  stroke(at, sea, mark.map(p => [...p, .0135]), arm, { n: 32 })
  oval(at, leather, 0, -.42, 0, .071, .12, .073, arm, { n: 24 })
  oval(at, skin, 0, -.528, 0, .063, .078, .058, `Fore${s}`, { n: 24, kind: kind.skin })
  stroke(at, skin, [[-s * .02, -.475, -.045, .018], [-s * .03, -.51, -.058, .021], [-s * .036, -.55, -.058, .016], [-s * .036, -.566, -.055, .003]], `Fore${s}`, { kind: kind.skin })
  oval(leg, ink, 0, -.214, 0, .102, .281, .108, p => { const t = smooth(.757 - p[1], .3, .43); return [[`Leg${s}`, 1 - t], [`Knee${s}`, t]] }, { n: 26 })
  const boot = p => { const t = smooth(.393 - p[1], .21, .31); return [[`Knee${s}`, 1 - t], [`Foot${s}`, t]] }
  form(knee, leather, [[-.338, .063], [-.2, .078], [-.091, .089], [-.04, .074], [-.026, .05]], boot, { n: 28 })
  for (let j = 0; j < 3; j++) {
    const y = -.103 - .065 * j, r = .0935 - j * .0065
    form(knee, j ? 0xaa5142 : gold, [[y - .002, r - .006], [y + .003, r], [y + .018, r + .001], [y + .023, r - .005]], boot, { n: 28, soft: 2 })
  }
  oval(knee, ink, 0, -.32, -.044, .087, .076, .148, `Foot${s}`, { n: 26 })
}

// ---------------------------------------------------------------- Umhang und Schalbänder
const capeBones = (p, u, v) => {
  const g = min(2.999, v * 3), j = Math.floor(g), t = smooth(g - j, .5, 1) * .5, back = j ? smooth(1 - g + j, .5, 1) * .5 : 0, held = 1 - smooth(v, .0, .08), x = min(1.999, max(0, (u - .14) / .36)), k = Math.floor(x), out = [['Coat', held]]
  for (const [lane, w] of [[k, 1 - x + k], [min(2, k + 1), x - k]]) {
    if (j < 2) out.push([`Cape${lane}_${j + 1}`, (1 - held) * w * t])
    if (j) out.push([`Cape${lane}_${j - 1}`, (1 - held) * w * back])
    out.push([`Cape${lane}_${j}`, (1 - held) * w * (1 - (j < 2 ? t : 0) - back)])
  }
  return out
}
const drape = (color, a, b, nv, out) => sheet(40, nv, (u, v) => fall(u, mix(a, b, v), out), { color, kind: kind.silk, bones: (p, u, v) => capeBones(p, u, mix(a, b, v)) })
drape(sea, 0, 1, 24, 0)
drape(0x1a6f7c, .55, .82, 7, .005)
drape(gold, .9, .935, 2, .008)
drape(red, .945, 1, 2, .008)
for (const s of [-1, 1]) {
  const len = silkLength(s), bones = (p, u, v) => { const g = min(5.999, max(0, v * 6)), j = Math.floor(g), t = smooth(g - j, .5, 1) * .5, back = j ? smooth(1 - g + j, .5, 1) * .5 : 0
    return [[`Silk${s}_${j}`, 1 - (j < 5 ? t : 0) - back], ...(j < 5 ? [[`Silk${s}_${j + 1}`, t]] : []), ...(j ? [[`Silk${s}_${j - 1}`, back]] : [])] }
  const band = (u, v, wide, lift) => { const [x, y, z] = silkAt(s, v), h = .02 * sin(v * 8) + .014 * sin(u * Math.PI) + lift; return [x + (u - .5) * wide * (1 - .32 * v), y + .75 * h, z + .66 * h] }
  sheet(6, 40, (u, v) => band(u, v, .123, 0), { color: (p, u, v) => blend(0xc91a2a, red, smooth(v, 0, .3)), kind: kind.silk, bones })
  sheet(6, 2, (u, v) => band(u, mix(.88, .88 + .045 / len, v), .124, .003), { color: gold, kind: kind.silk, bones: (p, u, v) => bones(p, u, mix(.88, .88 + .045 / len, v)) })
}

// ---------------------------------------------------------------- Datei
// Jedes Dreieck zeigt in Richtung seiner Normalen; das Material dreht Rückseiten selbst um.
const a = new Vector3(), b = new Vector3(), c = new Vector3(), up = new Vector3()
for (let i = 0; i < idx.length; i += 3) {
  const [u, v, w] = idx.slice(i, i + 3)
  a.fromArray(pos, u * 3); b.fromArray(pos, v * 3).sub(a); c.fromArray(pos, w * 3).sub(a)
  b.cross(c); up.set(0, 0, 0)
  for (const k of [u, v, w]) up.add(c.fromArray(nor, k * 3))
  if (b.dot(up) < 0) { idx[i + 1] = w; idx[i + 2] = v }
}
const doc = new Document(), scene = doc.createScene('Gefährten'), buffer = doc.createBuffer()
const attr = (type, array) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(array)
const root = doc.createNode('Nami'), nodes = new Map([['Nami', { node: root, at: [0, 0, 0] }]]), skeleton = doc.createSkin('Nami').setSkeleton(root), inverse = []
scene.addChild(root)
names.forEach((name, i) => {
  const at = rest[i], parent = nodes.get(parents[i]), node = doc.createNode(name).setTranslation(at.map((v, k) => v - parent.at[k]))
  parent.node.addChild(node); nodes.set(name, { node, at }); skeleton.addJoint(node)
  inverse.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -at[0], -at[1], -at[2], 1)
})
skeleton.setInverseBindMatrices(attr('MAT4', new Float32Array(inverse)))
const primitive = doc.createPrimitive().setMaterial(doc.createMaterial('Nami').setDoubleSided(true))
  .setAttribute('POSITION', attr('VEC3', new Float32Array(pos)))
  .setAttribute('NORMAL', attr('VEC3', new Float32Array(nor)))
  .setAttribute('COLOR_0', attr('VEC4', new Uint8Array(col.map(x => Math.round(min(1, max(0, x)) * 255)))).setNormalized(true))
  .setAttribute('JOINTS_0', attr('VEC4', new Uint8Array(joints)))
  .setAttribute('WEIGHTS_0', attr('VEC4', new Float32Array(weights)))
  .setIndices(attr('SCALAR', pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx)))
root.addChild(doc.createNode('Gestalt').setMesh(doc.createMesh('Nami').addPrimitive(primitive)).setSkin(skeleton))
scene.addChild(doc.createNode('Momo'))
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
await mkdir('public', { recursive: true })
await io.write('public/companions.glb', doc)
console.log(`Nami: ${pos.length / 3} Punkte, ${idx.length / 3} Dreiecke, ${names.length} Gelenke`)
