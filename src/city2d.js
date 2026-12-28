// The island as 2D pixel art: painted ground tiles, buildings with pixel walls that lean away from the camera, flat sprites on top.
import * as THREE from 'three'
import { map, edges, lane, centroid, Build, W, H, U, water, inPoly } from './world.js'
import * as Sp from './sprites.js'
import { addPost } from './world.js'
const PX = Sp.PX, C = 40, h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return s - Math.floor(s) }
let sd = 11; const sr = () => (sd = sd * 16807 % 2147483647) / 2147483647, sp = a => a[sr() * a.length | 0]
export const tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t }
const tile = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f(x, y); im.data.set([v[0], v[1], v[2], v[3] ?? 255], (y * w + x) * 4) }; g.putImageData(im, 0, 0); return c }
const sh = (c, k) => c.map(v => Math.max(0, Math.min(255, v * k))), hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))
const N = 96
const G = {
  grass: tile(N, N, (x, y) => { const v = h2(x, y), b = h2(x >> 3, y >> 3); return v > .94 ? [128, 150, 72] : v < .08 ? [66, 98, 50] : sh([88, 122, 58], .95 + b * .08) }),
  park: tile(N, N, (x, y) => { const v = h2(x, y), b = h2(x >> 3, y >> 3); return v > .95 ? [124, 164, 74] : v < .06 ? [60, 104, 48] : sh([78, 128, 58], .96 + b * .07) }),
  swamp: tile(N, N, (x, y) => { const v = h2(x, y), b = h2(x >> 3, y >> 2); return b > .8 ? [52, 74, 62] : v > .9 ? [96, 106, 58] : sh([66, 84, 50], .9 + b * .2) }),
  sand: tile(N, N, (x, y) => { const v = h2(x, y); return v > .95 ? [246, 226, 176] : v < .06 ? [196, 166, 116] : sh([226, 198, 146], .98 + Math.sin((x + Math.sin(y / 96 * 12.566) * 5) / 96 * 6.283 * 6) * .02) }),
  road: tile(N, N, (x, y) => { const v = h2(x, y), b = h2(x >> 4, y >> 4); return v > .95 ? [104, 102, 108] : v < .07 ? [58, 56, 64] : sh([78, 76, 84], .97 + b * .05) }),
  lot: tile(N, N, (x, y) => { const v = h2(x, y); return sh([96, 94, 98], v > .93 ? 1.18 : v < .08 ? .82 : 1) }),
  walk: tile(N, N, (x, y) => { const e = x % 24 === 0 || y % 24 === 0, t = h2(x / 24 | 0, y / 24 | 0); return e ? [138, 130, 118] : sh([178, 170, 154], .95 + t * .08 + (h2(x, y) - .5) * .05) }),
  yard: tile(N, N, (x, y) => (x % 48 === 0 || y % 48 === 0) ? [124, 118, 110] : sh([154, 146, 134], .97 + h2(x, y) * .06)),
  wood: tile(N, N, (x, y) => y % 6 === 0 ? [84, 56, 38] : sh([156, 112, 72], .88 + h2(x >> 4, y / 6 | 0) * .2 + (h2(x, y) - .5) * .08)),
  pool: tile(N, N, (x, y) => Math.sin(x / 96 * 50.26 + Math.sin(y / 96 * 25.13) * 2) + Math.sin(y / 96 * 37.7) > 1.3 ? [170, 230, 232] : [60, 176, 200])
}
let shadowCv
function paintChunk(i, j) {
  const S = C * PX, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), ox = i * C, oz = j * C
  const path = (g, o, dx = 0, dz = 0) => { o.forEach((q, k) => { const x = Math.round((q[0] + dx - ox) * PX), y = Math.round((q[1] + dz - oz) * PX); k ? g.lineTo(x, y) : g.moveTo(x, y) }); g.closePath() }
  const near = o => { let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (const q of o) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); d = Math.min(d, q[1]); e = Math.max(e, q[1]) } return a < ox + C + 14 && b > ox - 14 && d < oz + C + 14 && e > oz - 14 }
  const fill = (list, p, edge) => { for (const q of list) { const o = q.o || q; if (!near(o)) continue; g.beginPath(); path(g, o); (q.h || []).forEach(h => path(g, h)); g.fillStyle = typeof p === 'string' ? p : g.createPattern(p, 'repeat'); g.fill('evenodd'); if (edge) { g.strokeStyle = edge; g.lineWidth = 2; g.stroke() } } }
  fill(map.solid, G.grass, '#5d4c38'); fill(map.land.filter(p => !map.solid.some(s => inPoly(s.o, p.o[0][0], p.o[0][1]))), G.grass, '#5d4c38'); fill(map.swamp, G.swamp); fill(map.beach, G.sand); fill(map.parks, G.park)
  fill(map.buildings.filter(b => b.z !== 'res' && b.z !== 'villa').map(b => { const q = centroid(b.o); return b.o.map(([x, y]) => { const l = Math.hypot(x - q[0], y - q[1]) || 1; return [x + (x - q[0]) / l * 2.4, y + (y - q[1]) / l * 2.4] }) }), G.yard)
  fill(map.walk, G.walk, '#6f685e'); fill(map.drives, G.yard); fill(map.lots, G.lot, '#6f685e'); fill(map.road, G.road, '#46434c'); fill(map.decks, G.wood, '#4c3222')
  { const a = [...Array(24)].map((_, k) => [map.island[0] + Math.cos(k / 24 * 6.283) * 9.6, map.island[1] + Math.sin(k / 24 * 6.283) * 9.6]); fill([a], G.walk, '#6f685e'); fill([a.map(q => [map.island[0] + (q[0] - map.island[0]) * .85, map.island[1] + (q[1] - map.island[1]) * .85])], G.park) }
  fill(map.pools.map(p => { const q = centroid(p.o); return p.o.map(r => [q[0] + (r[0] - q[0]) * 1.4, q[1] + (r[1] - q[1]) * 1.5]) }), G.walk); fill(map.pools, G.pool, '#e8e2d2')
  // road paint, worn
  const P = (x, z) => [(x - ox) * PX, (z - oz) * PX], line = (e, a, b, off, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let d = a, k = 0; ; d = Math.min(b, d + 1.5), k++) { const q = lane(e, 1, d, off), r = P(q.x, q.z); k ? g.lineTo(...r) : g.moveTo(...r); if (d >= b) break } g.stroke() }
  const ye = '#c79a3a', wh = '#c9c5bb'
  for (const e of edges) { if (!near(e.p)) continue; const a = 12, b = e.L - 12; if (e.oneWay) { for (let d = 1; d < e.L - 3; d += 7) line(e, d, d + 3, 0, 2, wh); continue } if (b - a < 4) continue
    if (e.w === 14) { line(e, a, b, .2, 2, ye); line(e, a, b, -.2, 2, ye); for (const o of [3.5, -3.5]) for (let d = a; d < b - 3; d += 8) line(e, d, d + 3, o, 2, wh) } else for (let d = a; d < b - 2; d += 6) line(e, d, d + 2.4, 0, 2, wh)
    for (const [n, dir] of [[e.b, 1], [e.a, -1]]) if (n.e.length > 2 && e.L > 40) { const dd = n.e.some(x => x.w === 14 && x !== e) ? 11.4 : 9; for (let o = -e.w / 2 + .6; o < e.w / 2 - .3; o += 1.15) { const q = lane(e, dir, e.L - dd, o), A = P(q.x - q.dx * 1.4, q.z - q.dz * 1.4), B = P(q.x + q.dx * 1.4, q.z + q.dz * 1.4); g.strokeStyle = wh; g.lineWidth = 7; g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke() } } }
  // wear: oil, cracks, manholes
  for (let k = 0; k < 26; k++) { const x = h2(i * 9 + k, j) * S, y = h2(k, i + j * 7) * S, p = g.getImageData(x, y, 1, 1).data; if (Math.abs(p[0] - p[2]) < 14 && p[0] < 110 && p[3]) { if (k % 5 === 0) { g.fillStyle = '#4a4850'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.strokeStyle = '#66646c'; g.lineWidth = 1; g.stroke() } else { g.fillStyle = 'rgba(30,28,36,.22)'; g.beginPath(); g.ellipse(x, y, 5 + h2(k, 3) * 10, 3 + h2(k, 5) * 5, k, 0, 7); g.fill() } } }
  // shadows, one flat tone
  shadowCv ||= Object.assign(document.createElement('canvas'), { width: S, height: S }); const s = shadowCv.getContext('2d'); s.clearRect(0, 0, S, S); s.fillStyle = '#14122a'
  for (const b of map.buildings) if (near(b.o)) for (let t = 0; t <= 1.001; t += .1) { s.beginPath(); path(s, b.o, b.H * .55 * t, b.H * .4 * t); s.fill() }
  for (const q of map.containers) if (near([[q[0], q[1]]])) { s.beginPath(); path(s, q.o, 1.2 * q[3], .9 * q[3]); s.fill() }
  const cir = (x, z, r) => { s.beginPath(); s.ellipse((x - ox) * PX, (z - oz) * PX, r * PX, r * PX * .9, 0, 0, 7); s.fill() }
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .42; g.drawImage(shadowCv, 0, 0); g.globalAlpha = 1
  // roads are marked in the alpha channel so the night shader can make them wet
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); for (const q of [...map.road, ...map.lots]) if (near(q.o)) { path(g, q.o); (q.h || []).forEach(h => path(g, h)) } g.fill('evenodd'); return c
}
const sil = c => { const g = c.getContext('2d'); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#14122a'; g.fillRect(0, 0, c.width, c.height); return c }
const hs = { mid: b => 5 + b.h * .25, core: b => 7 + b.h * .18, hotel: b => 6 + b.h * .2, port: () => 5, res: () => 3, villa: () => 4.4 }
export const buildings = map.buildings
map.buildings.forEach(b => b.H = Math.min(13, hs[b.z](b)))
const wallTile = (c, kind) => { const a = hex(c); return tile(36, 36, (x, y) => { const n = .95 + h2(x, y) * .1; if (kind === 'port') return sh(a, (x % 6 < 1 ? .74 : x % 6 < 3 ? 1.06 : .94) * n); if (y > 33) return sh(a, .7); const wx = x % 18, wy = y; if (wx > 3 && wx < 14 && wy > 8 && wy < 25) { if (wx === 4 || wx === 13 || wy === 9 || wy === 24) return sh(a, .62); return wx + wy < 24 ? [116, 160, 176, 204] : h2(x / 18 | 0, 3) > .5 ? [52, 82, 104, 204] : [66, 96, 112, 204] } if (wy === 25 || wy === 26) return sh(a, 1.22); return sh(a, n) }) }
export const SUN = { value: .42 }, NIGHT = { value: 0 }, POWER = { value: 1 }
/** Flat shadow that never touches the alpha channel the night shader reads. */
const darks = []; export const dark = map => { const m = new THREE.MeshBasicMaterial({ map, alphaTest: .5, color: 0x0a0820, transparent: true, opacity: .42, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); darks.push(m); return m }
export const setSun = v => { for (const m of darks) m.opacity = v }
/** Window pixels carry alpha .8; about half of them light up at night. */
function windows(m, on) { if (!on) return m; m.onBeforeCompile = s => { s.uniforms.uN = NIGHT; s.uniforms.uP = POWER; s.fragmentShader = 'uniform float uN,uP;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if(diffuseColor.a<.95){ vec2 id=floor(vMapUv*vec2(2.,1.)); float h=fract(sin(dot(id,vec2(41.3,289.1)))*43758.5); float on=step(.46,h)*step(.25+h*.4,uN)*uP; vec3 w=h>.93?vec3(.18,.75,.95):h>.87?vec3(.95,.25,.6):vec3(1.,.62,.24)*(.6+h*.6); diffuseColor=on>.5?vec4(w*.62,.8):vec4(diffuseColor.rgb,1.); }`) }; return m }
export const NEON = { pink: [1, .1, .48], cyan: [.08, .8, 1], gold: [1, .5, .1], violet: [.5, .2, 1] }
export const neonLights = []
function neonSigns(scene) {
  const P = [], K = [], names = Object.keys(NEON)
  map.buildings.forEach((b, n) => { if (b.z !== 'hotel' && b.z !== 'mid' && b.z !== 'core') return; if (b.z === 'mid' && n % 3 === 0) return; const o = b.o, ar = o.reduce((s, q, i) => { const r = o[(i + 1) % o.length]; return s + q[0] * r[1] - r[0] * q[1] }, 0), k = NEON[names[n * 7 % 4]], c = names[n * 7 % 4], k2 = NEON[names[(n * 7 + 1) % 4]]
    o.forEach((p, i) => { const q = o[(i + 1) % o.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, s = ar > 0 ? 1 : -1, nx = (q[1] - p[1]) / L * s, nz = -(q[0] - p[0]) / L * s, bar = (y, o0, o1, a, e, col) => { const at = (t, o) => [p[0] + (q[0] - p[0]) * t + nx * o, p[1] + (q[1] - p[1]) * t + nz * o], A = at(a, o0), B = at(e, o0), C = at(e, o1), D = at(a, o1); P.push(A[0], y, A[1], B[0], y, B[1], C[0], y, C[1], A[0], y, A[1], C[0], y, C[1], D[0], y, D[1]); for (let z = 0; z < 6; z++) K.push(...col) }
      bar(b.H + .05, .02, .2, 0, 1, k); if (b.z === 'hotel') bar(b.H * .55, .05, .2, .03, .97, k2); if (L > 6) { bar(2.9, .1, .42, .2, .8, k2); neonLights.push([(p[0] + q[0]) / 2 + nx * 1.1, (p[1] + q[1]) / 2 + nz * 1.1, Math.min(13, 6 + L * .35), names[(n * 7 + (i & 1)) % 4], n, b.H - .4]) } }) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 3)); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: 2, uniforms: { uN: NIGHT, uP: POWER }, vertexShader: 'attribute vec3 k;varying vec3 c;void main(){c=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 c;uniform float uN,uP;void main(){float o=step(.3,uN)*uP;gl_FragColor=o>.5?vec4(c*.8+.05,.8):vec4(c*.12+.12,1.);}' })); m.frustumCulled = false; scene.add(m)
}
/** Take a tree, umbrella or lamp off its spot, or wobble it. */
const Z = new THREE.Matrix4().makeScale(0, 0, 0), TM = new THREE.Matrix4()
export function wobble(t, dx, dz) { for (const [m, i, M] of t.inst || []) { TM.copy(M); TM.elements[12] += dx; TM.elements[14] += dz; m.setMatrixAt(i, TM); m.instanceMatrix.needsUpdate = true } }
export function uproot(t) { for (const [m, i] of t.inst || []) { m.setMatrixAt(i, Z); m.instanceMatrix.needsUpdate = true } }
export function makeCity(scene) {
  water(scene)
  const chunks = new Map(), geo = new THREE.PlaneGeometry(C, C).rotateX(-Math.PI / 2)
  const pals = { res: ['#cdbfa2', '#b7a08a', '#93aca4', '#b98f7e'], villa: ['#ddd2bb', '#d2bfa2'], mid: ['#b9705c', '#b99b6a', '#6f9790', '#a3707e', '#7f88a4'], core: ['#5f7f8c', '#a08e7a', '#7a7690', '#97806a'], hotel: ['#d99b84', '#cf8691', '#86b3a6', '#d3bd8e', '#8fa2c0'], port: ['#8b8d8c', '#9a7758', '#66808a'] }, mats = new Map()
  const get = (key, mk) => { let m = mats.get(key); if (!m) mats.set(key, m = { b: new Build(), t: tex(mk(), true) }); return m }
  const roofs = { grav: ['#8d857a', '#77757c', '#9c8c74', '#6d7a7e'], tile: ['#a4513c', '#7d4a3e', '#5f5c66', '#8f6a48', '#54707a'] }
  const gt = c => tile(48, 48, (x, y) => { const v = h2(x, y); return sh(hex(c), v > .92 ? 1.16 : v < .1 ? .84 : 1) }), tt = c => tile(48, 48, (x, y) => sh(hex(c), (y % 6 === 0 ? .66 : y % 6 < 3 ? 1.08 : .95) * ((x + (y / 6 | 0) % 2 * 4) % 8 === 0 ? .82 : 1)))
  const lit = (nx, nz) => 1 - .3 * (nx * .7 + nz * .7) - .12
  const S = 48 / PX
  for (const b of map.buildings) {
    const w = sp(pals[b.z]), W0 = get('w' + w + b.z, () => wallTile(w, b.z)), o = b.o, ar = o.reduce((s, q, i) => { const r = o[(i + 1) % o.length]; return s + q[0] * r[1] - r[0] * q[1] }, 0), pts = ar < 0 ? [...o].reverse() : o, c = centroid(o), house = b.z === 'res' || b.z === 'villa'
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 3)), v = Math.max(1, Math.round(b.H / 3)), k = lit((q[1] - p[1]) / L, -(q[0] - p[0]) / L), cc = '#' + new THREE.Color(k, k, k).getHexString(); W0.b.quad([q[0], 0, q[1]], [p[0], 0, p[1]], [p[0], b.H, p[1]], [q[0], b.H, q[1]], cc, 0, [[0, 0], [n, 0], [n, v], [0, v]]) })
    if (house) { // pitched roof: two flat-shaded slopes, still 2D from above
      const R0 = get('t' + (b.roof = sp(roofs.tile)), () => tt(b.roof)), ca = Math.cos(b.a), sa = Math.sin(b.a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, y] of o) { const u = x * ca + y * sa, v = -x * sa + y * ca; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) } u0 -= .4; u1 += .4; v0 -= .4; v1 += .4
      const lg = u1 - u0 > v1 - v0, A = (a, t) => { const u = lg ? u0 + (u1 - u0) * a : u0 + (u1 - u0) * t, v = lg ? v0 + (v1 - v0) * t : v0 + (v1 - v0) * a; return [u * ca - v * sa, b.H + (t === .5 ? .9 : 0), u * sa + v * ca] }, len = (lg ? u1 - u0 : v1 - v0) / S, wd = (lg ? v1 - v0 : u1 - u0) / 2 / S
      for (const t of [0, 1]) { const e = A(0, t), f = A(1, t), r1 = A(1, .5), r0 = A(0, .5), dx = e[0] - r0[0], dz = e[2] - r0[2], l = Math.hypot(dx, dz), k = 1.02 - .26 * (dx + dz) / l, cc = '#' + new THREE.Color(Math.min(1, k), Math.min(1, k), Math.min(1, k)).getHexString(); R0.b.quad(e, f, r1, r0, cc, 0, [[0, 0], [len, 0], [len, wd], [0, wd]]) }
    } else {
      const R0 = get('g' + (b.roof = sp(roofs.grav)), () => gt(b.roof)), add = (B, o, y, k) => { const n0 = B.p.length / 3; B.flat(o, y, '#' + new THREE.Color(k, k, k).getHexString()); for (let i = n0; i < B.p.length / 3; i++) { B.u[i * 2] = B.p[i * 3] / S; B.u[i * 2 + 1] = B.p[i * 3 + 2] / S } }
      const ins = k => o.map(([x, y]) => { const l = Math.hypot(x - c[0], y - c[1]) || 1; return [x - (x - c[0]) / l * k, y - (y - c[1]) / l * k] }), T0 = get('p' + w, () => tile(8, 8, () => hex(w)))
      add(T0.b, o, b.H, 1); add(R0.b, ins(.8), b.H + .02, .42); add(R0.b, ins(1.15), b.H + .04, .95)
      for (let k = 0; k < 7; k++) { const q = [c[0] + (sr() - .5) * 16, c[1] + (sr() - .5) * 16], a = 1.2; if (![[-a, -a], [a, -a], [a, a], [-a, a]].every(d => inPoly(ins(1.4), q[0] + d[0], q[1] + d[1]))) continue; if (roofBits.some(r => Math.hypot(r[0] - q[0], r[1] - q[1]) < 3.4)) continue; roofBits.push([q[0], q[1], b.a, b.H + .1, sr() * 3 | 0]) }
    }
  }
  const cc = ['#a8452f', '#2b6b86', '#bd8a2c', '#4d7a58', '#b9b4a6', '#694c74']; map.containers.forEach((q, i) => { const c = cc[i % 6], m = get('c' + c, () => tile(12, 12, (x) => sh(hex(c), x % 4 === 0 ? .66 : x % 4 === 1 ? 1.15 : 1))), h = q[3] * 2.3, o = q.o; for (let k = 0; k < 4; k++) { const p = o[k], r = o[(k + 1) % 4]; m.b.quad([r[0], 0, r[1]], [p[0], 0, p[1]], [p[0], h, p[1]], [r[0], h, r[1]], '#8c8c8c', 0, [[0, 0], [6, 0], [6, 2], [0, 2]]) } m.b.quad([o[0][0], h, o[0][1]], [o[3][0], h, o[3][1]], [o[2][0], h, o[2][1]], [o[1][0], h, o[1][1]], '#ffffff', 0, [[0, 0], [0, 2.4], [6, 2.4], [6, 0]]) })
  for (const [key, { b, t }] of mats) { const m = new THREE.Mesh(b.geo(), windows(new THREE.MeshBasicMaterial({ map: t, vertexColors: true, side: 2, blending: THREE.NoBlending }), key[0] === 'w')); m.frustumCulled = false; scene.add(m) }
  neonSigns(scene)
  // sprites that never move
  const flat = (cvs, list, y, size, sh) => cvs.forEach((c, k) => { const l = list.filter((_, i) => i % cvs.length === k); if (!l.length) return; const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(c.width / PX, c.height / PX).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(c), alphaTest: .5 }), l.length), o = new THREE.Object3D(); l.forEach((q, i) => { o.position.set(q[0], q.y ?? y, q[1]); o.rotation.y = q.a ?? 0; o.scale.setScalar(size ? size(q) : 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (q.src) { q.src.inst = [...(q.src.inst || []), [m, i, o.matrix.clone()]] } }); m.frustumCulled = false; if (sh) { m.material = dark(m.material.map); m.renderOrder = 1 } scene.add(m); return m })
  const bit = k => k === 0 ? tile(26, 20, (x, y) => x < 1 || y < 1 || x > 24 || y > 18 ? [40, 38, 46] : Math.hypot(x - 9, y - 10) < 6 ? (Math.hypot(x - 9, y - 10) > 5 || (x + y) % 3 === 0 ? [60, 60, 68] : [98, 98, 106]) : y < 3 ? [214, 210, 200] : x > 17 && y % 3 ? [120, 120, 126] : [176, 172, 164]) : k === 1 ? tile(30, 24, (x, y) => x < 1 || y < 1 || x > 28 || y > 22 ? [40, 38, 46] : x % 9 === 0 || y % 8 === 0 ? [186, 192, 196] : x + y < 24 ? [82, 124, 156] : [46, 76, 116]) : tile(20, 20, (x, y) => x < 1 || y < 1 || x > 18 || y > 18 ? [40, 38, 46] : x < 3 || y < 3 ? [170, 160, 148] : [110, 102, 98])
  for (let k = 0; k < 3; k++) flat([bit(k)], roofBits.filter(r => r[4] === k).map(r => Object.assign([r[0], r[1]], { a: -r[2], y: r[3] })), 0)
  const mk = (t, a, dx = 0, dz = 0) => Object.assign([t[0] + dx, t[1] + dz, t[2]], { a, src: t }), light = map.trees.filter(t => !t[3]), swampy = map.trees.filter(t => t[3]), T1 = [0, 1, 2].map(i => Sp.tree(i * 3 + 1)), T2 = [Sp.tree(4, 1), Sp.tree(9, 1)], PM = [Sp.palm(1), Sp.palm(2.3)], UM = ['#d8503f', '#2b8f8a', '#d99a2b', '#5a6cb0'].map(Sp.umbrella)
  flat(T1, light.map(t => mk(t, t[0], 1.2, .9)), .12, q => q[2], 1); flat(T2, swampy.map(t => mk(t, t[0], 1.2, .9)), .12, q => q[2] * 1.05, 1); flat(PM, map.palms.map(t => mk(t, t[1], 2.2, 1.6)), .12, q => q[2] * 1.05, 1); flat(UM, map.umbrellas.map(t => mk(t, 0, .8, .6)), .12, 0, 1)
  flat(T1, light.map(t => mk(t, t[0])), 2.6, q => q[2]); flat(T2, swampy.map(t => mk(t, t[0])), 2.5, q => q[2] * 1.05); flat(PM, map.palms.map(t => mk(t, t[1])), 4, q => q[2] * 1.05); flat(UM, map.umbrellas.map(t => mk(t, 0)), 1.6)
  flat(['#3f8fb0', '#d8503f', '#d99a2b'].map(Sp.towel), map.umbrellas.map(u => Object.assign([u[0] - 1.6, u[1] + 2], { a: u[0] })), .06)
  flat([Sp.lamp()], map.lamps.map(q => Object.assign([q[0] + Math.cos(q[2]) * 1.1, q[1] + Math.sin(q[2]) * 1.1], { a: -q[2], src: q })), 3.4)
  light.forEach((t, i) => { addPost(t[0], t[1], .34, 'tree', t); t.pic = Sp.fallen('tree', T1[i % 3]) }); swampy.forEach((t, i) => { addPost(t[0], t[1], .34, 'tree', t); t.pic = Sp.fallen('tree', T2[i % 2]) }); map.palms.forEach((t, i) => { addPost(t[0], t[1], .3, 'palm', t); t.pic = Sp.fallen('palm', PM[i % 2]) }); map.umbrellas.forEach((t, i) => { addPost(t[0], t[1], .15, 'umbrella', t); t.pic = UM[i % 4] }); map.lamps.forEach(t => { addPost(t[0], t[1], .16, 'lamp', t); t.pic = Sp.lamp() })
  const dirty = new Set()
  return { stain(x, z, fn) { const i = Math.floor(x / C), j = Math.floor(z / C), m = chunks.get(i + ',' + j); if (!m) return; const g = m.material.map.image.getContext('2d'); g.save(); g.globalCompositeOperation = 'source-atop'; fn(g, (x - i * C) * PX, (z - j * C) * PX); g.restore(); dirty.add(m) },
  update(x, z, r) { for (const m of dirty) m.material.map.needsUpdate = true; dirty.clear(); for (let i = Math.floor((x - r) / C); i <= (x + r) / C; i++) for (let j = Math.floor((z - r) / C); j <= (z + r) / C; j++) { const k = i + ',' + j; if (chunks.has(k) || i < 0 || j < 0 || i * C > W || j * C > H) continue; const mt = new THREE.MeshBasicMaterial({ map: tex(paintChunk(i, j)), alphaTest: .5, blending: THREE.NoBlending }); mt.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a=diffuseColor.a<.3?0.:diffuseColor.a<.82?.6:1.;') }; const m = new THREE.Mesh(geo, mt); m.position.set((i + .5) * C, 0, (j + .5) * C); chunks.set(k, m); scene.add(m) } } }
}
const roofBits = []
/** Moving sprites: call begin(), add() for each, end(). Meshes are reused from frame to frame. */
export class Sprites {
  constructor(scene) { this.scene = scene; this.pool = []; this.n = 0; this.cache = new Map() }
  begin() { this.n = 0 }
  end() { for (let i = this.n; i < this.pool.length; i++) this.pool[i].visible = false }
  one(c, x, y, z, dir, s, sh) { let k = this.cache.get(c); if (!k) { const t = tex(c); this.cache.set(c, k = { g: new THREE.PlaneGeometry(c.width / PX, c.height / PX).rotateX(-Math.PI / 2), m: new THREE.MeshBasicMaterial({ map: t, alphaTest: .5 }), s: dark(t) }) } let m = this.pool[this.n++]; if (!m) { this.pool.push(m = new THREE.Mesh()); m.frustumCulled = false; this.scene.add(m) } m.visible = true; m.geometry = k.g; m.material = sh ? k.s : k.m; m.renderOrder = sh ? 2 : 0; m.position.set(x, y, z); m.rotation.y = -dir; m.scale.set(s, 1, s) }
  add(c, x, z, dir, y = .4, s = 1, shadow = .28) { if (shadow) this.one(c, x + shadow, .13, z + shadow * .75, dir, s, true); this.one(c, x, y, z, dir, s, false) }
}
