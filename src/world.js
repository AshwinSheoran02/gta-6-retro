// The island: ground, water, buildings, plants, lamps, and every lookup the game needs (surface, walls, roads).
import * as THREE from 'three'
import data from './world.json'

export const W = data.size[0], H = data.size[1]
export const map = data
const R = 2 // raster pixels per metre
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a)
export const pick = a => a[Math.random() * a.length | 0]
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
let seed = 7; const sr = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a) }

// ---------- surface lookup
export const S = { WATER: 0, LAND: 1, SWAMP: 2, SAND: 3, WALK: 4, ROAD: 5, DECK: 6 }
const surf = new Uint8Array(W * R * H * R), bh = new Uint8Array(W * R * H * R)
function trace(c, p) { c.beginPath(); for (const ring of [p.o, ...(p.h || [])]) { ring.forEach((q, i) => i ? c.lineTo(q[0] * R, q[1] * R) : c.moveTo(q[0] * R, q[1] * R)); c.closePath() } }
{
  const cv = document.createElement('canvas'); cv.width = W * R; cv.height = H * R
  const c = cv.getContext('2d', { willReadFrequently: true })
  const layer = (list, fn) => { c.clearRect(0, 0, cv.width, cv.height); c.fillStyle = '#fff'; for (const p of list) { trace(c, p); c.fill('evenodd') } const d = c.getImageData(0, 0, cv.width, cv.height).data; for (let i = 0; i < surf.length; i++) if (d[i * 4 + 3] > 127) fn(i) }
  layer(data.land.slice(), i => surf[i] = 1); layer(data.solid, i => surf[i] = 7)
  for (let i = 0; i < surf.length; i++) surf[i] = surf[i] ? 1 : 0
  // creeks and basins are holes in "solid"; islets are only in "land"
  layer(data.swamp, i => { if (surf[i]) surf[i] = 2 }); layer(data.beach, i => surf[i] = 3)
  layer(data.walk, i => surf[i] = 4); layer(data.road, i => surf[i] = 5); layer(data.decks, i => surf[i] = 6)
  for (const b of data.buildings) { c.clearRect(0, 0, cv.width, cv.height); break }
  for (const b of data.buildings) {
    const xs = b.o.map(p => p[0]), ys = b.o.map(p => p[1]), x0 = Math.min(...xs) * R | 0, x1 = Math.max(...xs) * R + 1 | 0, y0 = Math.min(...ys) * R | 0, y1 = Math.max(...ys) * R + 1 | 0
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inPoly(b.o, (x + .5) / R, (y + .5) / R)) bh[y * W * R + x] = 10
  }
}
export function inPoly(o, x, y) { let r = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) if ((o[i][1] > y) !== (o[j][1] > y) && x < (o[j][0] - o[i][0]) * (y - o[i][1]) / (o[j][1] - o[i][1]) + o[i][0]) r = !r; return r }
export const surface = (x, z) => x < 0 || z < 0 || x >= W || z >= H ? 0 : surf[(z * R | 0) * W * R + (x * R | 0)]
export const wallMask = () => { const o = new Uint8Array(bh.length); for (let i = 0; i < o.length; i++) o[i] = bh[i] ? 255 : 0; return o }
export const isBuilt = (x, z) => x < 0 || z < 0 || x >= W || z >= H ? 0 : bh[(z * R | 0) * W * R + (x * R | 0)]
export function sees(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .8); for (let i = 1; i < n; i++) if (isBuilt(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; return true }

// ---------- walls (polygons) and posts (circles) in a grid
const G = 16, cells = new Map(), key = (i, j) => i * 1000 + j
const at = (i, j) => { let c = cells.get(key(i, j)); if (!c) cells.set(key(i, j), c = { w: [], p: [] }); return c }
function addWall(o) { const w = { o, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }; for (const [x, y] of o) { w.x0 = Math.min(w.x0, x); w.x1 = Math.max(w.x1, x); w.y0 = Math.min(w.y0, y); w.y1 = Math.max(w.y1, y) } for (let i = w.x0 / G | 0; i <= (w.x1 / G | 0); i++) for (let j = w.y0 / G | 0; j <= (w.y1 / G | 0); j++) at(i, j).w.push(w) }
export function addPost(x, z, r, kind, i) { const p = { x, z, r, kind, i, on: true }; at(x / G | 0, z / G | 0).p.push(p); return p }
const rect = (x, z, l, w, a) => [[-l, -w], [l, -w], [l, w], [-l, w]].map(([p, q]) => [x + p * Math.cos(a) - q * Math.sin(a), z + p * Math.sin(a) + q * Math.cos(a)])
data.buildings.forEach(b => addWall(b.o)); data.containers.forEach(c => { c.o = rect(c[0], c[1], 3.1, 1.3, c[2]); addWall(c.o) })
export function posts(x, z, r, fn) { for (let i = (x - r) / G | 0; i <= ((x + r) / G | 0); i++) for (let j = (z - r) / G | 0; j <= ((z + r) / G | 0); j++) { const c = cells.get(key(i, j)); if (c) for (const p of c.p) if (p.on && (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + r) ** 2) fn(p) } }
/** Push a circle out of walls. Returns null or {x,z,nx,nz,d}. */
export function hitWall(x, z, r) {
  let best = null
  for (let i = (x - r) / G | 0; i <= ((x + r) / G | 0); i++) for (let j = (z - r) / G | 0; j <= ((z + r) / G | 0); j++) {
    const c = cells.get(key(i, j)); if (!c) continue
    for (const w of c.w) {
      if (x + r < w.x0 || x - r > w.x1 || z + r < w.y0 || z - r > w.y1) continue
      const inside = inPoly(w.o, x, z); let bd = 1e9, bx = 0, bz = 0
      for (let k = 0, n = w.o.length; k < n; k++) { const [ax, az] = w.o[k], [ex, ez] = w.o[(k + 1) % n], dx = ex - ax, dz = ez - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; bx = px; bz = pz } }
      if (!inside && bd >= r) continue
      const s = inside ? -1 : 1, d = inside ? r + bd : r - bd, l = bd || 1
      if (!best || d > best.d) best = { nx: s * (x - bx) / l, nz: s * (z - bz) / l, d, x: bx, z: bz }
    }
  }
  return best
}

// ---------- road graph
export const nodes = data.nodes.map((p, i) => ({ i, x: p[0], z: p[1], e: [], occ: null, until: 0 }))
export const edges = data.edges.map((e, i) => {
  let L = 0; const s = [0]; for (let k = 1; k < e.p.length; k++) s.push(L += Math.hypot(e.p[k][0] - e.p[k - 1][0], e.p[k][1] - e.p[k - 1][1]))
  const o = { i, a: nodes[e.a], b: nodes[e.b], w: e.w, p: e.p, s, L }; const m = along(o, L / 2)
  const rx = m.x - data.island[0], rz = m.z - data.island[1]; if (Math.hypot(rx, rz) < 20) o.oneWay = rx * m.dz - rz * m.dx < 0 ? 1 : -1
  o.a.e.push(o); if (o.b !== o.a) o.b.e.push(o); return o
})
export function along(e, d) { d = clamp(d, 0, e.L); let k = 1; while (k < e.s.length - 1 && e.s[k] < d) k++; const a = e.p[k - 1], b = e.p[k], l = e.s[k] - e.s[k - 1] || 1, t = (d - e.s[k - 1]) / l, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx, dz } }
/** Point on an edge travelling in direction dir (1 = a to b), `off` metres to the right. */
export function lane(e, dir, d, off) { const q = along(e, dir > 0 ? d : e.L - d), dx = q.dx * dir, dz = q.dz * dir; return { x: q.x - dz * off, z: q.z + dx * off, dx, dz } }
export function nearestRoad(x, z) { let b = null; for (const e of edges) for (let d = 0; d <= e.L; d += 4) { const q = along(e, d), l = (q.x - x) ** 2 + (q.z - z) ** 2; if (!b || l < b.l) b = { l, e, d, x: q.x, z: q.z, dx: q.dx, dz: q.dz } } b.l = Math.sqrt(b.l); return b }
export function route(from, to) { const D = new Map([[from, 0]]), P = new Map(), open = new Set([from]); while (open.size) { let u = null; for (const n of open) if (!u || D.get(n) < D.get(u)) u = n; open.delete(u); if (u === to) break; for (const e of u.e) { const dir = e.a === u ? 1 : -1; if (e.oneWay && e.oneWay !== dir) continue; const v = dir > 0 ? e.b : e.a, d = D.get(u) + e.L; if (d < (D.get(v) ?? 1e9)) { D.set(v, d); P.set(v, { e, dir, u }); open.add(v) } } } const out = []; let c = to; while (c !== from) { const p = P.get(c); if (!p) return null; out.unshift(p); c = p.u } return out }

// ---------- meshes
export const U = { time: { value: 0 }, night: { value: 0 }, eye: { value: new THREE.Vector3() }, who: { value: new THREE.Vector3() } }
const col = new THREE.Color()
export class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.w = [] }
  tri(a, b, c, color, win = 0, uv) { const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); col.set(color);[a, b, c].forEach((q, i) => { this.p.push(...q); this.n.push(...n); this.c.push(col.r, col.g, col.b); this.u.push(...(uv ? uv[i] : [0, 0])); this.w.push(win) }) }
  quad(a, b, c, d, color, win, uv) { this.tri(a, b, c, color, win, uv && [uv[0], uv[1], uv[2]]); this.tri(a, c, d, color, win, uv && [uv[0], uv[2], uv[3]]) }
  /** outline [[x,z]..] flat face looking up */
  flat(o, y, color, holes = []) { const s = o.map(q => new THREE.Vector2(q[0], q[1])), h = holes.map(r => r.map(q => new THREE.Vector2(q[0], q[1]))), all = [...s, ...h.flat()]; for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(s, h)) { const [a, b, c] = [all[i], all[j], all[k]].map(v => [v.x, y, v.y]); (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) > 0 ? this.tri(a, c, b, color) : this.tri(a, b, c, color) } }
  walls(o, y0, y1, color, win = 0) { const area = o.reduce((s, q, i) => { const r = o[(i + 1) % o.length]; return s + q[0] * r[1] - r[0] * q[1] }, 0); let u = 0; for (let i = 0; i < o.length; i++) { let a = o[i], b = o[(i + 1) % o.length]; if (area < 0) [a, b] = [b, a]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); this.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], color, win, [[u, y0], [u + L, y0], [u + L, y1], [u, y1]]); u += L + 3 } }
  box(x, y, z, l, h, w, a, color) { const o = rect(x, z, l / 2, w / 2, a); this.walls(o, y, y + h, color); this.flat(o, y + h, color) }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('win', new THREE.Float32BufferAttribute(this.w, 1)); return g }
}
/** Tall things between the camera and the player turn into a fine screen-door so the player is never hidden. */
export function cutaway(m, extra = '') {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uEye: U.eye, uWho: U.who, uNight: U.night, uTime: U.time })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;' + (extra ? 'attribute float win;varying float vWin;varying vec2 vU;' : '')).replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nvW=(modelMatrix*wp).xyz;' + (extra ? 'vWin=win;vU=uv;' : ''))
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform vec3 uEye,uWho;uniform float uNight,uTime;' + (extra ? 'varying float vWin;varying vec2 vU;float h21(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}' : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 d=uWho-uEye; float t=clamp(dot(vW-uEye,d)/dot(d,d),0.,1.); float r=length(vW-(uEye+d*t));
          float k=smoothstep(3.2,5.6,r)+step(.985,t); if(vW.y>2.2&&k<1.){ vec2 q=mod(gl_FragCoord.xy,4.); float b=fract((q.x*2.+q.y*3.)/8.+.06); if(b>k*.9+.08) discard; } }
        ${extra}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + (extra ? '\ntotalEmissiveRadiance+=winGlow;' : ''))
  }
  return m
}
const WIN = `vec3 winGlow=vec3(0.); if(vWin>.5){ vec2 sz=vWin>2.5?vec2(2.1,2.7):vWin>1.5?vec2(3.2,3.1):vec2(3.4,3.); vec2 g=vU/sz, id=floor(g), f=fract(g); vec2 m=vWin>2.5?vec2(.07,.1):vec2(.2,.24);
  float w=step(m.x,f.x)*step(f.x,1.-m.x)*step(m.y,f.y)*step(f.y,1.-m.y); float h=h21(id+floor(vWin*7.));
  vec3 glass=mix(vec3(.10,.22,.30),vec3(.42,.62,.68),smoothstep(.2,.9,f.y)*.7+h*.2); diffuseColor.rgb=mix(diffuseColor.rgb,glass,w*.92);
  float slab=step(f.y,.06)*step(1.5,vWin); diffuseColor.rgb*=1.-slab*.18;
  float lit=step(.45,h)*w*uNight; vec3 lc=h>.86?vec3(.35,.85,.9):h>.8?vec3(1.,.45,.6):vec3(1.,.74,.38); winGlow=lc*lit*.85; }`

export function makeIsland(scene) {
  const g = new Build(), GR = '#7f9a55'
  for (const p of data.solid) { g.flat(p.o, 0, GR, p.h); g.walls(p.o, -3, 0, '#8a7f63'); p.h.forEach(h => g.walls([...h].reverse(), -3, 0, '#8a7f63')) }
  for (const p of data.land) if (p.o.length && !data.solid.some(s => inPoly(s.o, p.o[0][0], p.o[0][1])) && Math.abs(shoelace(p.o)) < 4000) { g.flat(p.o, 0, '#5f8048'); g.walls(p.o, -3, 0, '#8a7f63') }
  for (const p of data.swamp) g.flat(p.o, .015, '#556f3f', p.h)
  for (const p of data.beach) { g.flat(p.o, .03, '#efd9a7', p.h) }
  for (const p of data.parks) g.flat(p.o, .03, '#6fa04c', p.h)
  // paved yards behind town buildings
  for (const b of data.buildings) if (b.z !== 'res' && b.z !== 'villa') { const c = centroid(b.o); g.flat(b.o.map(([x, y]) => { const l = Math.hypot(x - c[0], y - c[1]) || 1; return [x + (x - c[0]) / l * 2.4, y + (y - c[1]) / l * 2.4] }), .035, b.z === 'port' ? '#a39d92' : '#c5b9a4') }
  for (const p of data.walk) { g.flat(p.o, .07, '#cfc4ae', p.h); g.walls(p.o, -.7, .07, '#b0a690') }
  for (const p of data.drives) g.flat(p.o, .085, '#bdb3a0')
  for (const p of data.lots) g.flat(p.o, .09, '#63616a')
  for (const p of data.road) g.flat(p.o, .1, '#55535e', p.h)
  { const o = []; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; o.push([data.island[0] + Math.cos(a) * 9.6, data.island[1] + Math.sin(a) * 9.6]) } g.flat(o, .2, '#d8ccb4'); g.walls(o, 0, .2, '#d8ccb4'); g.flat(o.map(q => [lerp(data.island[0], q[0], .9), lerp(data.island[1], q[1], .9)]), .22, '#6fa04c') }
  for (const p of data.decks) { g.flat(p.o, .3, '#b98f63'); g.walls(p.o, -.4, .3, '#8f6b47') }
  for (const p of data.pools) { const c = centroid(p.o); g.flat(p.o.map(q => [lerp(c[0], q[0], 1.35), lerp(c[1], q[1], 1.45)]), .06, '#e9dfc9'); g.flat(p.o, .08, '#3fc4d6') }
  marks(g)
  const gm = new THREE.Mesh(g.geo(), new THREE.MeshLambertMaterial({ vertexColors: true })); gm.receiveShadow = true; scene.add(gm)
  const c = new Build(); for (const b of data.buildings) building(c, b); dock(c)
  const cm = new THREE.Mesh(c.geo(), cutaway(new THREE.MeshLambertMaterial({ vertexColors: true }), WIN)); cm.castShadow = cm.receiveShadow = true; scene.add(cm)
  plants(scene); const lamps = lights(scene); water(scene); return { lamps }
}
const shoelace = o => o.reduce((s, q, i) => { const r = o[(i + 1) % o.length]; return s + q[0] * r[1] - r[0] * q[1] }, 0) / 2
export const centroid = o => { let x = 0, y = 0; for (const q of o) { x += q[0]; y += q[1] } return [x / o.length, y / o.length] }

function marks(g) {
  const strip = (e, d0, d1, off, w, color, y = .115) => { const n = Math.max(1, Math.ceil((d1 - d0) / 3)); let p = null; for (let i = 0; i <= n; i++) { const q = lane(e, 1, d0 + (d1 - d0) * i / n, off), a = [q.x - q.dz * w, y, q.z + q.dx * w], b = [q.x + q.dz * w, y, q.z - q.dx * w]; if (p) g.quad(p[0], a, b, p[1], color); p = [a, b] } }
  for (const e of edges) {
    const t0 = 12, t1 = e.L - 12; if (t1 - t0 < 4) continue
    if (e.oneWay) { for (let d = 1; d < e.L - 3; d += 7) strip(e, d, d + 3, 0, .09, '#e9e4d6'); continue }
    if (e.w === 14) { strip(e, t0, t1, .16, .07, '#e8b84a'); strip(e, t0, t1, -.16, .07, '#e8b84a'); for (const o of [3.5, -3.5]) for (let d = t0; d < t1 - 3; d += 8) strip(e, d, d + 3, o, .07, '#e9e4d6') }
    else for (let d = t0; d < t1 - 2; d += 7) strip(e, d, d + 2.4, 0, .06, '#d8d2c0')
    for (const [n, dir] of [[e.b, 1], [e.a, -1]]) if (n.e.length > 2) { const dd = n.e.some(x => x.w === 14 && x !== e) ? 11.4 : 9; if (e.L < 40) continue; const hw = e.w / 2 - .5; for (let o = -hw; o <= hw; o += 1.1) { const q = lane(e, dir, e.L - dd, o), a = .28; g.quad([q.x - q.dx * 1.3 - q.dz * a, .118, q.z - q.dz * 1.3 + q.dx * a], [q.x + q.dx * 1.3 - q.dz * a, .118, q.z + q.dz * 1.3 + q.dx * a], [q.x + q.dx * 1.3 + q.dz * a, .118, q.z + q.dz * 1.3 - q.dx * a], [q.x - q.dx * 1.3 + q.dz * a, .118, q.z - q.dz * 1.3 - q.dx * a], '#e9e4d6') } }
  }
}
const PAL = { res: ['#f1e3c8', '#e9c9a8', '#bcd3c6', '#e6b8a2', '#cfd6dc', '#f3d9a0', '#c9b6cf'], roof: ['#a5563f', '#8a5a49', '#6f6a70', '#b9714c', '#7d8580'], villa: ['#fff3df', '#f7e2c4', '#eef0ea'], mid: ['#e5a58d', '#e9cfa2', '#9fc4bd', '#d9a7b4', '#efe3cd', '#a8b6cf'], core: ['#8fb3bd', '#d9cbb6', '#5f8396', '#c7b7c9', '#e6d7bd'], hotel: ['#ffd9c0', '#f6b7a8', '#bfe3d6', '#fff0d2', '#f3c6d6', '#cfe0f2'], port: ['#b9b3a7', '#a7715a', '#8c9ea4', '#c9b48f'] }
function obb(o, a) { const c = Math.cos(a), s = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, y] of o) { const u = x * c + y * s, v = -x * s + y * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) } return { u0, u1, v0, v1, at: (u, v) => [u * c - v * s, u * s + v * c] } }
function building(g, b) {
  const B = obb(b.o, b.a), C = centroid(b.o)
  if (b.z === 'res' || b.z === 'villa') {
    const wall = pick2(PAL[b.z === 'res' ? 'res' : 'villa']), roof = pick2(PAL.roof), h = 3.3, up = b.z === 'villa' ? 5.6 : h; b.top = up + 2
    g.walls(b.o, 0, up, wall, 1)
    // gable roof over the long axis, with overhang and white fascia
    const o = .55, lu = B.u1 - B.u0, lv = B.v1 - B.v0, long = lu > lv, rise = Math.min(lu, lv) * .3
    const P = (s, t, y) => { const q = long ? B.at(s < 0 ? B.u0 - o : B.u1 + o, t === 0 ? (B.v0 + B.v1) / 2 : t < 0 ? B.v0 - o : B.v1 + o) : B.at(t === 0 ? (B.u0 + B.u1) / 2 : t < 0 ? B.u1 + o : B.u0 - o, s < 0 ? B.v0 - o : B.v1 + o); return [q[0], y, q[1]] }
    for (const t of [-1, 1]) { const a = P(-1, t, up - .15), e = P(1, t, up - .15), f = P(1, 0, up + rise), d = P(-1, 0, up + rise); t < 0 ? g.quad(a, d, f, e, roof) : g.quad(a, e, f, d, roof); const lo = q => [q[0], q[1] - .28, q[2]]; t < 0 ? g.quad(lo(a), a, e, lo(e), '#fff6e6') : g.quad(a, lo(a), lo(e), e, '#fff6e6') }
    for (const s of [-1, 1]) { const a = P(s, -1, up - .15), c = P(s, 1, up - .15), t = P(s, 0, up + rise); s < 0 ? g.tri(a, c, t, wall) : g.tri(c, a, t, wall) }
    const ch = P(-1, 0, 0), ch2 = P(1, 0, 0); g.box(lerp(ch[0], ch2[0], .3), up + rise * .4, lerp(ch[2], ch2[2], .3), .9, rise * .6 + .9, .9, b.a, '#9b6450'); return
  }
  const h = { mid: clamp(b.h * .8, 6, 11), core: clamp(b.h * .42, 9, 25), hotel: clamp(b.h * .6, 8, 19), port: clamp(b.h * .8, 6, 8) }[b.z], wall = pick2(PAL[b.z]); b.top = h
  const glass = b.z === 'core' && b.h > 20 && sr() < .6; g.walls(b.o, 0, h, glass ? '#6f8f9c' : wall, b.z === 'port' ? 0 : glass ? 3 : 2)
  const inset = k => b.o.map(([x, y]) => { const l = Math.hypot(x - C[0], y - C[1]) || 1; return [x - (x - C[0]) / l * k, y - (y - C[1]) / l * k] })
  col.set(wall).offsetHSL(0, -.08, .05); const trim = '#' + col.getHexString()
  g.flat(b.o, h, trim); g.walls(b.o, h, h + .5, trim); const rf = inset(.9); g.flat(rf, h + .06, b.z === 'port' ? '#9aa6a8' : sr() < .5 ? '#b8ab98' : '#8f8a88')
  const spot = () => { for (let i = 0; i < 12; i++) { const q = B.at(sr(B.u0 + 2, B.u1 - 2), sr(B.v0 + 2, B.v1 - 2)); if (inPoly(rf, ...q) && inPoly(rf, q[0] + 1.3, q[1] + 1.3) && inPoly(rf, q[0] - 1.3, q[1] - 1.3)) return q } }
  const area = Math.abs(shoelace(b.o)); for (let i = 0; i < clamp(area / 90, 1, 6); i++) { const q = spot(); if (!q) continue; const k = sr(); k < .55 ? (g.box(q[0], h, q[1], 1.7, 1.1, 1.2, b.a, '#d6d3cb'), g.box(q[0], h + 1.1, q[1], .9, .08, .9, b.a, '#6c6a70')) : k < .75 ? g.box(q[0], h, q[1], 2.4, 2.2, 2.4, b.a, trim) : g.box(q[0], h, q[1], 1.9, .12, 1.9, b.a, '#4d7f95') }
  if (b.z === 'port') { const n = Math.floor((B.u1 - B.u0) / 4.5); for (let i = 0; i < n; i++) for (const v of [B.v0 - .06, B.v1 + .06]) { const q = B.at(B.u0 + 2.8 + i * 4.5, v); if (i % 2 === 0) g.box(q[0], 0, q[1], 3.3, 3.6, .14, b.a, sr() < .5 ? '#d98b4a' : '#7d8f92') } }
  else { const cl = pick2(['#e2604f', '#2f9c95', '#f0b13e', '#5a6fb0', '#e88aa0']); for (const [v, s] of [[B.v0, -1], [B.v1, 1]]) { const n = Math.floor((B.u1 - B.u0) / 3); for (let i = 0; i < n; i++) { const a = B.at(B.u0 + i * 3 + .2, v), e = B.at(B.u0 + i * 3 + 2.9, v), m = B.at(B.u0 + i * 3 + 1.5, v - s * .8); if (!inPoly(b.o, ...m)) continue; const f = B.at(B.u0 + i * 3 + 2.9, v + s * 1.3), d = B.at(B.u0 + i * 3 + .2, v + s * 1.3), y = 3.1, z = 2.55, cc = i % 2 ? cl : '#fff3df'; s > 0 ? g.quad([a[0], y, a[1]], [d[0], z, d[1]], [f[0], z, f[1]], [e[0], y, e[1]], cc) : g.quad([a[0], y, a[1]], [e[0], y, e[1]], [f[0], z, f[1]], [d[0], z, d[1]], cc) } } }
}
const pick2 = a => a[sr(0, a.length) | 0]
function dock(g) {
  const cc = ['#c2543f', '#2f7f9a', '#d9a13b', '#5f8f6a', '#d9d4c6', '#7b5a86']
  for (const c of data.containers) for (let k = 0; k < c[3]; k++) { const cl = pick2(cc); g.box(c[0], k * 2.6, c[1], 6.2, 2.55, 2.6, c[2], cl); for (let i = -2; i <= 2; i++) g.box(c[0] + Math.cos(c[2]) * i * 1.2, k * 2.6 + 2.55, c[1] + Math.sin(c[2]) * i * 1.2, .12, .06, 2.5, c[2], '#1c1c22') }
  // the pier fun-fair: big wheel, stalls and a small coaster
  const [px, pz, t] = data.pier, f = (u, v) => [px + u * Math.cos(t) - v * Math.sin(t), pz + u * Math.sin(t) + v * Math.cos(t)]
  let q = f(-9, 14); g.box(q[0], .3, q[1], 9, 4, 7, t, '#e2604f'); g.box(q[0], 4.3, q[1], 10, .5, 8, t, '#fff3df')
  for (let i = 0; i < 4; i++) { q = f(-12 + i * 7, 23); g.box(q[0], .3, q[1], 4, 2.6, 3, t, ['#2f9c95', '#f0b13e', '#e88aa0', '#5a6fb0'][i]); g.box(q[0], 2.9, q[1], 4.8, .25, 3.8, t, '#fff3df') }
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, b = (i + 1) / 40 * 6.283, y = v => 3 + 2.2 * Math.sin(v * 3), P = (v, o) => { const w = f(8 + (6 + o) * Math.cos(v), 11 + (9 + o) * Math.sin(v)); return [w[0], y(v), w[1]] }; g.quad(P(a, -.7), P(b, -.7), P(b, .7), P(a, .7), '#ff6f5e'); g.quad(P(a, .7), P(b, .7), P(b, -.7), P(a, -.7), '#ff6f5e'); if (i % 4 === 0) { const w = P(a, 0); g.box(w[0], .3, w[2], .25, w[1] - .3, .25, 0, '#fff3df') } }
}
export let wheel
export const trees = {}
function inst(scene, geo, mat, list, fn, shadow = true) { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((q, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); fn(o, q, i, m); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m }
function blob(g, x, y, z, r, color, sy = .8) { const s = new THREE.IcosahedronGeometry(r, 1), p = s.attributes.position; const P = i => { const k = 1 + .1 * Math.sin(p.getX(i) * 5 + p.getZ(i) * 7); return [x + p.getX(i) * k, y + p.getY(i) * sy * k, z + p.getZ(i) * k] }; for (let i = 0; i < p.count; i += 3) { const a = P(i), b = P(i + 1), c = P(i + 2); g.tri(a, b, c, (a[1] + b[1] + c[1]) / 3 > y + r * .25 ? color[0] : color[1]) } }
function plants(scene) {
  const mat = () => cutaway(new THREE.MeshLambertMaterial({ vertexColors: true }))
  const kinds = [[['#6fae4e', '#47803d'], 1], [['#8bb852', '#5d8a3f'], 1], [['#4f8a4c', '#356238'], 1.05]]
  kinds.forEach(([c, s], k) => { const g = new Build(); g.box(0, 0, 0, .4, 2.6, .4, 0, '#7d5a40'); blob(g, 0, 3.6, 0, 1.9 * s, c); blob(g, 1.1, 3.1, .5, 1.25 * s, c); blob(g, -.9, 3.2, -.8, 1.3 * s, c); blob(g, -.3, 4.5, .4, 1.1, c); const list = data.trees.filter((t, i) => t[3] ? k === 2 : i % 2 === k % 2 && k < 2); trees[k] = inst(scene, g.geo(), mat(), list, (o, q, i) => { o.position.set(q[0], 0, q[1]); o.scale.setScalar(q[2]); o.rotation.y = i * 2.4; addPost(q[0], q[1], .4, 'tree', i) }) })
  const g = new Build(); let x = 0, y = 0; for (let i = 0; i < 6; i++) { g.box(x, y, 0, .42 - i * .03, 1.25, .42 - i * .03, i, i % 2 ? '#9a7a56' : '#8a6a49'); y += 1.2; x += .06 * i }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .2, L = 3 + (i % 3) * .35, P = (d, w, h) => [x + Math.cos(a) * d - Math.sin(a) * w, y + h, Math.sin(a) * d + Math.cos(a) * w]; let p = [P(0, 0, 0), P(0, 0, 0), P(0, 0, .1)]; for (let k = 1; k <= 5; k++) { const d = L * k / 5, w = .55 * Math.sin(Math.PI * (k / 5.4)) + .04, h = .7 * Math.sin(k / 5 * 2.6) - .5 * (k / 5) ** 2 * 1.6, q = [P(d, -w, h - .16), P(d, w, h - .16), P(d, 0, h + .06)], c = k % 2 ? '#5aa84f' : '#4a9447'; g.quad(p[2], p[1], q[1], q[2], c); g.quad(p[0], p[2], q[2], q[0], '#6dbb5a'); g.quad(q[2], q[1], p[1], p[2], c); g.quad(q[0], q[2], p[2], p[0], '#6dbb5a'); p = q } } blob(g, x, y - .15, 0, .38, ['#a9743f', '#7d5230'], 1)
  inst(scene, g.geo(), mat(), data.palms, (o, q, i) => { o.position.set(q[0], 0, q[1]); o.scale.setScalar(q[2]); o.rotation.y = i * 1.7; addPost(q[0], q[1], .35, 'tree', i) })
  const u = new Build(), n = 8, cl = ['#ffffff', '#ff8d78']; u.box(0, 0, 0, .1, 2.2, .1, 0, '#f3ead8'); for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283; u.tri([0, 2.7, 0], [Math.cos(b) * 1.7, 2.05, Math.sin(b) * 1.7], [Math.cos(a) * 1.7, 2.05, Math.sin(a) * 1.7], '#ffffff', 0) } u.box(2, .1, .5, 2, .12, .8, .2, '#ffffff')
  const hue = ['#ff7d68', '#3fb3ad', '#ffc24d', '#ffffff', '#7f8fd6']; inst(scene, u.geo(), new THREE.MeshLambertMaterial({ vertexColors: true, side: 2 }), data.umbrellas, (o, q, i, m) => { o.position.set(q[0], 0, q[1]); o.rotation.y = i * 2.1; m.setColorAt(i, new THREE.Color(hue[i % 5])) })
  // big wheel, turning
  const wg = new Build(), Rr = 9; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, b = (i + 1) / 24 * 6.283; for (const z of [-.8, .8]) { const p = (v, r) => [Math.cos(v) * r, Math.sin(v) * r, z]; wg.quad(p(a, Rr - .3), p(b, Rr - .3), p(b, Rr), p(a, Rr), '#fff3df'); wg.quad(p(a, Rr), p(b, Rr), p(b, Rr - .3), p(a, Rr - .3), '#fff3df'); if (i % 2 === 0) { const s = .08; wg.quad([-Math.sin(a) * s, Math.cos(a) * s, z], [Math.sin(a) * s, -Math.cos(a) * s, z], [Math.cos(a) * Rr + Math.sin(a) * s, Math.sin(a) * Rr - Math.cos(a) * s, z], [Math.cos(a) * Rr - Math.sin(a) * s, Math.sin(a) * Rr + Math.cos(a) * s, z], '#e2604f') } } if (i % 2 === 0) wg.box(Math.cos(a) * Rr, Math.sin(a) * Rr - .8, 0, 1.4, 1.5, 1.9, 0, hue[i / 2 % 5]) }
  const [px, pz, t] = data.pier; wheel = new THREE.Mesh(wg.geo(), new THREE.MeshLambertMaterial({ vertexColors: true, side: 2 })); wheel.position.set(px - 4 * Math.cos(t) + 12 * Math.sin(t), 11, pz - 4 * Math.sin(t) - 12 * Math.cos(t)); wheel.rotation.y = -t; wheel.castShadow = true; scene.add(wheel)
}
export let glowTex
function lights(scene) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.42)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); glowTex = new THREE.CanvasTexture(cv)
  const g = new Build(); g.box(0, 0, 0, .16, 5.6, .16, 0, '#4b4a56'); g.box(1, 5.5, 0, 2.1, .13, .13, 0, '#4b4a56'); g.box(1.9, 5.36, 0, .8, .14, .34, 0, '#fff0c8')
  const lampPosts = [], m = inst(scene, g.geo(), new THREE.MeshLambertMaterial({ vertexColors: true }), data.lamps, (o, q, i) => { o.position.set(q[0], 0, q[1]); o.rotation.y = -q[2]; lampPosts.push(addPost(q[0], q[1], .16, 'lamp', i)) })
  const pm = new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffbd6b', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })
  const pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pools = inst(scene, pg, pm, data.lamps, (o, q) => { o.position.set(q[0] + Math.cos(q[2]) * 1.9, .16, q[1] + Math.sin(q[2]) * 1.9); o.scale.set(19, 1, 19) }, false)
  return { mesh: m, pools, mat: pm, knock(i, a) { const o = new THREE.Object3D(), q = data.lamps[i]; o.position.set(q[0], .15, q[1]); o.rotation.set(0, -a, -Math.PI / 2, 'YXZ'); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true; o.scale.setScalar(0); o.updateMatrix(); pools.setMatrixAt(i, o.matrix); pools.instanceMatrix.needsUpdate = true } }
}
export function water(scene) {
  const cv = document.createElement('canvas'); cv.width = W + 400; cv.height = H + 400; const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); const im = c.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = surf[(y * R) * W * R + x * R]; const s = v && v !== 6 ? 255 : 0; im.data.set([s, s, s, 255], (y * W + x) * 4) } c.putImageData(im, 200, 200)
  const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const d = c2.getContext('2d'); d.fillStyle = '#000'; d.fillRect(0, 0, c2.width, c2.height); d.globalCompositeOperation = 'lighter';[[5, .5], [16, .3], [44, .2]].forEach(([b, a]) => { d.filter = `blur(${b}px)`; d.globalAlpha = a; d.drawImage(cv, 0, 0) })
  const tex = new THREE.CanvasTexture(c2); tex.colorSpace = THREE.NoColorSpace; tex.flipY = false
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W + 1600, H + 1600).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { t: { value: tex }, uTime: U.time, uNight: U.night, sz: { value: new THREE.Vector2(W, H) } },
    vertexShader: 'varying vec3 q0;void main(){q0=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(q0,1.);}',
    fragmentShader: `varying vec3 q0;uniform sampler2D t;uniform float uTime,uNight;uniform vec2 sz;
      float h(vec2 q){return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);} float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){ vec3 p=floor(q0*7.)/7.; vec2 u=(p.xz+200.)/(sz+400.); float s=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?0.:texture2D(t,u).r; float w=n(p.xz*.09+uTime*.12), w2=n(p.xz*.35-uTime*.35), w3=n(p.xz*vec2(.5,.9)+vec2(uTime*.5,-uTime*.2));
        vec3 c=mix(vec3(.035,.25,.42),vec3(.07,.47,.58),smoothstep(.0,.16,s+w*.05)); c=mix(c,vec3(.28,.76,.74),smoothstep(.14,.46,s+w2*.05)); c+=vec3(.07)*smoothstep(.62,.8,w2*.55+w*.5); c+=vec3(.5)*smoothstep(.9,.97,w3)*smoothstep(.45,.75,w);
        float wave=s*13.-uTime*.55+w*1.6; float foam=smoothstep(.86,.98,sin(wave*3.14159)*.5+.5)*smoothstep(.2,.42,s)*step(.32,w2+.12); foam=max(foam,smoothstep(.52,.57,s+w2*.03)*.8); c=mix(c,vec3(.95,.98,.96),clamp(foam,0.,1.)*.75);
        c=mix(c,c*vec3(.2,.25,.46)+vec3(.0,.01,.03),uNight); gl_FragColor=vec4(c*c,.6);
      }` }))
  m.position.set(W / 2, -1.1, H / 2); scene.add(m)
}
