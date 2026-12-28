// Pixel-art sprites, all drawn by code at 12 pixels per metre. Sprites point right (+x).
export const PX = 12
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))
const mul = (c, k) => c.map(v => Math.max(0, Math.min(255, v * k)))
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return s - Math.floor(s) }
/** paint(x,y) returns [r,g,b] or null; a dark outline is added around the shape */
function paint(w, h, f, outline = [18, 16, 24]) {
  const c = cv(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), on = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f(x, y); if (v) { on[y * w + x] = 1; im.data.set([v[0], v[1], v[2], 255], (y * w + x) * 4) } }
  if (outline) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on[y * w + x] && ((x && on[y * w + x - 1]) || (x < w - 1 && on[y * w + x + 1]) || (y && on[(y - 1) * w + x]) || (y < h - 1 && on[(y + 1) * w + x]))) im.data.set([...outline, 255], (y * w + x) * 4)
  g.putImageData(im, 0, 0); return c
}
// ---- cars. u runs 0 (tail) to 1 (nose), v runs -1 to 1 across.
export const CAR = {
  hatch: { L: 3.7, W: 1.8, cab: [.06, .16, .52, .7] }, sedan: { L: 4.6, W: 1.95, cab: [.17, .29, .56, .7] }, cab: { L: 4.6, W: 1.95, cab: [.17, .29, .56, .7], paint: '#e9a922', kind: 'cab' },
  muscle: { L: 4.9, W: 2.05, cab: [.16, .3, .48, .6], kind: 'stripe' }, sport: { L: 4.4, W: 2.05, cab: [.18, .34, .5, .7], kind: 'wing', nose: 2.2 }, pickup: { L: 5.2, W: 2.05, cab: [.44, .48, .64, .74], kind: 'bed' },
  van: { L: 5, W: 2.1, cab: [.03, .05, .78, .9] }, truck: { L: 7.4, W: 2.45, cab: [.72, .74, .88, .96], kind: 'cargo' }, patrol: { L: 4.7, W: 2, cab: [.17, .29, .56, .7], paint: '#e6e2d6', kind: 'patrol' }, riot: { L: 5.2, W: 2.2, cab: [.03, .05, .78, .9], paint: '#23505c', kind: 'bar' }
}
export function car(type, color, blink = 0) {
  const T = CAR[type], base = hex(T.paint || color), L = Math.round(T.L * PX), W = Math.round(T.W * PX), w = L + 4, h = W + 4, [a, b, c, d] = T.cab
  return paint(w, h, (x, y) => {
    const u = (x - 1.5) / L, v = ((y - 1.5) / W) * 2 - 1, av = Math.abs(v); if (u < 0 || u > 1) return null
    const e = Math.min(u, 1 - u) * L, front = u > .5, r = front ? (T.nose || 1) * 1.6 : 1.4, half = 1 - (e < 5 ? ((5 - e) / 5) ** 2 * .16 * r : 0) - (Math.abs(u - .5) < .16 ? .03 : 0); if (av > half) return null
    const n = (h2(x, y) - .5) * .05, side = av > half - .13; let k = 1 + (v < 0 ? .12 : -.14) * av + n; let col = base
    if (T.kind === 'cargo' && u < .7) { if (u > .685) return [30, 28, 34]; col = [226, 220, 204]; k = side ? .72 : (Math.floor(u * L) % 9 === 0 ? .9 : 1.02 - v * .06); if (Math.abs(v) < .16 && u < .66) col = base; return mul(col, k) }
    if (T.kind === 'bed' && u < .42) { if (av > .74 || u < .05 || u > .4) return mul(col, side ? .72 : 1.05); return mul([58, 54, 58], Math.floor((v + 1) * 5) % 2 ? 1 : .82) }
    if (u > .965 && av > .5 && av < .92) return [255, 244, 190]; if (u < .03 && av > .5 && av < .95) return [226, 44, 40]; if (u > .985 || u < .015) return [70, 68, 76]
    const cw = .8 - (u > c ? (u - c) * -.5 : 0) // cabin
    if (u >= a && u <= d) {
      if (u > c && av < cw + .04) return mul([44, 74, 92], 1 + (v < -.1 && v > -.5 ? .75 : 0) - (u - c) * .6) // windscreen
      if (u < b && av < cw - .02) return mul([34, 56, 72], v < -.2 && v > -.45 ? 1.5 : 1)
      if (av > .72 && av < .86) return Math.abs(u - (b + c) / 2) < .012 ? mul(col, .7) : [30, 48, 62]
      if (av <= .72) { k = 1.16 - v * .1 + n; if (u < b + .02 || u > c - .02) k *= .86; if (T.kind === 'cab' && Math.abs(u - .42) < .035 && av < .4) return [255, 246, 214]; if ((T.kind === 'patrol' || T.kind === 'bar') && Math.abs(u - (T.kind === 'bar' ? .5 : .44)) < .035 && av < .62) return av < .1 ? [40, 40, 48] : v < 0 ? (blink === 1 ? [255, 190, 180] : [226, 48, 40]) : (blink === 2 ? [190, 230, 255] : [40, 110, 226]) }
    } else if (u > d) { if (Math.abs(av - .52) < .035 && u < .93) k *= .82; if (u < d + .03) k *= .75 } else if (u < a) { if (a - u < .025) k *= .72 }
    if (T.kind === 'stripe' && av > .1 && av < .32) col = [244, 236, 216]; if (T.kind === 'wing' && u > .03 && u < .09) { k = .62 } if (T.kind === 'patrol' && (u > d + .02 && u < .93)) { col = [31, 96, 110] }
    if (T.kind === 'patrol' && u < a && u > .04) col = [31, 96, 110]
    if (side) k *= v < 0 ? 1.12 : .66
    return mul(col, k)
  })
}
// ---- people, seen straight from above. pose: walk frame 0..7, or 'aim', 'punch', 'down', 'swim', 'hands'
export function person(o, pose, f = 0) {
  const S = 26, m = 12.5, sk = hex(o.skin), top = hex(o.top), leg = hex(o.leg), hair = hex(o.hair), shoe = hex(o.shoe || '#26242c'), arm = hex(o.sleeve ? o.top : o.skin), run = o.run ? 1.5 : 1, s = typeof pose === 'number' || pose === 'walk' ? Math.sin(f / 16 * 6.283) * run : 0
  const inE = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, seg = (x, y, ax, ay, bx, by, r) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2 <= r * r }
  if (pose === 'down') return paint(S + 8, S, (x, y) => { x -= 4; if (inE(x, y, 22, 12, 3.2, 3)) return x > 21 ? mul(sk, 1.05) : hair; if (seg(x, y, 17, 9, 21, 5, 1.3) || seg(x, y, 16, 16, 12, 20, 1.3)) return arm; if (inE(x, y, 15.5, 12.5, 4.5, 4)) return mul(top, y < 12 ? 1.1 : .85); if (seg(x, y, 11, 11, 2, 8, 1.7) || seg(x, y, 11, 14, 4, 18, 1.7)) return x < 4 ? shoe : leg; return null })
  if (pose === 'swim') return paint(S, S, (x, y) => { if (inE(x, y, m + 2, m, 3, 2.9)) return x > m + 4 ? sk : hair; for (const q of [-1, 1]) { const a = f / 8 * 6.283 + (q > 0 ? 3.14 : 0); if (seg(x, y, m, m + q * 4, m + 2 + Math.cos(a) * 6, m + q * (5 + Math.sin(a) * 2), 1.4)) return sk } if (inE(x, y, m - 1.5, m, 4, 4)) return mul(top.map((v, i) => (v + [40, 130, 160][i] * 2) / 3), 1); return null }, [30, 110, 140])
  return paint(S, S, (x, y) => {
    const n = .96 + h2(x, y) * .08
    if (inE(x, y, m + .4, m, 3, 2.9)) return x > m + 2 ? mul(sk, 1.05) : mul(hair, (y < m - .5 ? 1.18 : .92) * (x < m - 1 ? .9 : 1)) // head
    if (o.gun && pose === 'aim') { if (seg(x, y, m + 8, m + .5, m + 10.6 + (o.gun === 2 ? 1.4 : 0), m + .5, .8)) return [40, 40, 48]; if (seg(x, y, m, m - 5, m + 7.6, m, 1.35) || seg(x, y, m, m + 5, m + 7.6, m + 1, 1.35)) return x > m + 6 ? sk : mul(arm, n) }
    else if (pose === 'punch') { if (seg(x, y, m, m + 5, m + 8.5, m + 1.5, 1.5)) return x > m + 6.5 ? sk : arm; if (seg(x, y, m, m - 5, m + 3.5, m - 4.5, 1.5)) return x > m + 2.6 ? sk : arm }
    else if (pose === 'hands') { for (const q of [-1, 1]) if (seg(x, y, m, m + q * 5, m + 3.5, m + q * 7, 1.5)) return x > m + 2 ? sk : arm }
    else for (const q of [-1, 1]) { const ax = m + q * s * 4.2; if (seg(x, y, m, m + q * 5, ax, m + q * 5.8, 1.5)) return Math.abs(x - m) > 3 ? sk : mul(arm, q < 0 ? 1.08 : .85) }
    if (inE(x, y, m - .4, m, 3.1, 5.8)) { if (o.stripe && Math.abs(y - m) < 5.6 && Math.abs(x - m + 2) < .6) return hex(o.stripe); return mul(top, (y < m - 1 ? 1.14 : y > m + 2 ? .78 : 1) * n) }
    for (const q of [-1, 1]) { const lx = m - q * s * 5; if (seg(x, y, m - .5, m + q * 2.2, lx, m + q * 2.3, 1.6)) return lx > m && x > lx - 1.2 || lx < m && x < lx + .6 ? shoe : mul(leg, .9) }
    return null
  })
}
// ---- plants and street things
export function palm(seed = 0) { const S = 64, m = 32; return paint(S, S, (x, y) => { const dx = x - m + .5, dy = y - m + .5, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + seed + r * .012; if (r < 2.4) return [122, 88, 52]; const n = 9, q = ((a / 6.2832 * n) % 1 + 1) % 1 - .5, i = Math.floor(a / 6.2832 * n), len = 25 + h2(i, seed) * 5; if (r > len) return null; const wd = Math.sin(Math.min(1, r / len) * 3.0) * 3.6 + .5, off = q * 6.2832 / n * r; if (Math.abs(off) > wd) return null; if (Math.abs(off) > 1 && (Math.floor(r) % 4 === 0) && r > 8) return null; const lit = dy < 0 ? 1.12 : .86; return Math.abs(off) < .7 ? mul([146, 178, 78], lit) : mul(off < 0 ? [74, 132, 62] : [48, 100, 52], lit) }, [16, 34, 26]) }
export function tree(seed = 0, dark = 0) { const S = 56, m = 28, bl = [...Array(9)].map((_, i) => { const a = i * 2.4 + seed, r = i ? 6 + h2(i, seed) * 9 : 0; return [m + Math.cos(a) * r, m + Math.sin(a) * r, 7 + h2(seed, i) * 4.5] }); return paint(S, S, (x, y) => { let z = -1, k = 0; for (const [a, b, r] of bl) { const d = r * r - (x - a) ** 2 - (y - b) ** 2; if (d > 0) { const q = Math.sqrt(d) + (20 - Math.hypot(a - m, b - m)) * .4; if (q > z) { z = q; k = ((x - a) * -.6 + (y - b) * -.8) / r } } } if (z < 0) return null; const t = k + (h2(x >> 1, y >> 1) - .5) * .7, c = dark ? [[30, 62, 42], [42, 80, 48], [60, 100, 54]] : [[42, 84, 46], [66, 116, 54], [104, 150, 66]]; return t > .3 ? c[2] : t > -.3 ? c[1] : c[0] }, [14, 32, 24]) }
export function umbrella(c1) { const a1 = hex(c1), S = 40, m = 20; return paint(S, S, (x, y) => { const dx = x - m + .5, dy = y - m + .5, r = Math.hypot(dx, dy), a = (Math.atan2(dy, dx) / 6.2832 + 1) * 8; if (r > 17 - Math.abs((a % 1) - .5) * -1.6) return null; const c = Math.floor(a) % 2 ? a1 : [246, 240, 224]; return r < 1.5 ? [90, 80, 70] : mul(c, (dx + dy < 0 ? 1.06 : .82)) }) }
export function towel(c) { const a = hex(c); return paint(26, 12, (x, y) => x < 1 || y < 1 || x > 24 || y > 10 ? null : mul(x % 6 < 2 ? [244, 238, 222] : a, 1), [120, 100, 76]) }
export function lamp() { return paint(30, 7, (x, y) => (x < 4 && y > 0 && y < 6) ? [70, 70, 82] : (y === 3 && x < 24) ? [92, 92, 104] : (x > 21 && x < 28 && y > 0 && y < 6) ? [250, 236, 180] : null) }
export function boat(c) { const a = hex(c), L = 74, W = 28; return paint(L + 4, W + 4, (x, y) => { const u = (x - 2) / L, v = (y - 2) / W * 2 - 1, av = Math.abs(v), hf = u < .55 ? .95 : .95 * Math.sqrt(Math.max(0, 1 - ((u - .55) / .45) ** 2)); if (u < 0 || u > 1 || av > hf) return null; if (av > hf - .16) return mul([242, 236, 220], v < 0 ? 1.04 : .8); if (u > .56) return mul(a, v < 0 ? 1.1 : .85); if (u > .48) return [54, 104, 124]; if (u < .06) return [50, 50, 58]; if ((u > .3 && u < .42 || u > .1 && u < .2) && av < .6) return [236, 226, 206]; return mul([176, 128, 82], (y % 4) ? 1 : .8) }) }
export function heli() { return paint(76, 36, (x, y) => { const v = Math.abs(y - 17.5); if (x > 34 && ((x - 50) / 17) ** 2 + (v / 9) ** 2 < 1) return x > 56 ? [70, 120, 140] : v > 7 ? [24, 70, 82] : [31, 96, 110]; if (x > 3 && x < 38 && v < 2.2) return [27, 82, 94]; if (x > 2 && x < 8 && v < 7) return [226, 220, 204]; if (x > 38 && x < 60 && v > 11 && v < 13) return [60, 60, 68]; return null }) }
export function rotor(k) { return paint(96, 96, (x, y) => { const a = k * .8, dx = x - 48, dy = y - 48; for (let i = 0; i < 2; i++) { const c = Math.cos(a + i * 1.571), s = Math.sin(a + i * 1.571); if (Math.abs(-dx * s + dy * c) < 1.3 && Math.abs(dx * c + dy * s) < 46) return [54, 54, 62] } return dx * dx + dy * dy < 12 ? [90, 90, 98] : null }, null) }
export function wreck(type) { const c = car(type, '#3a3230'), g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data; for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3, n = h2(i % 97, i / 97 | 0) * 22, r = h2(i % 31, 2) > .8; d[i] = l * .22 + n + (r ? 26 : 8); d[i + 1] = l * .2 + n + (r ? 8 : 4); d[i + 2] = l * .22 + n } g.putImageData(im, 0, 0); return c }
export function pickup(kind) { const col = { pistol: '#c9952c', smg: '#3f5a9a', shotgun: '#b8402f', fire: '#e2672c', smoke: '#7d8a8c', health: '#3f9a58', stun: '#d9c02c', bat: '#8a5a3a' }[kind], a = hex(col); return paint(20, 20, (x, y) => { if (x < 2 || y < 2 || x > 17 || y > 17) return null; if (x < 4 || y < 4) return mul(a, 1.35); if (x > 15 || y > 15) return mul(a, .6); if (kind === 'health') return Math.abs(x - 9.5) < 1.6 && Math.abs(y - 9.5) < 5 || Math.abs(y - 9.5) < 1.6 && Math.abs(x - 9.5) < 5 ? [250, 250, 240] : a; const g = GUN[kind]; return g && g[y - 6 | 0]?.[x - 5] === '#' ? [250, 246, 230] : mul(a, .8) }) }
export const GUN = {
  fists: ['..######..', '.########.', '.########.', '.########.', '..######..', '...####...', '...####...', '..........'], bat: ['........##', '.......###', '......###.', '....####..', '...###....', '..##......', '.##.......', '##........'], stun: ['....##....', '...##.....', '..######..', '....##....', '...##.....', '..##......', '.##.......', '..........'],
  pistol: ['..........', '#########.', '#########.', '.###.#....', '.###......', '.###......', '.###......', '..........'], smg: ['..........', '##########', '######....', '.#.##.....', '.#.##.....', '...##.....', '...##.....', '..........'], shotgun: ['..........', '.#########', '##########', '###..###..', '##........', '#.........', '..........', '..........'], fire: ['....##....', '....##....', '...####...', '..######..', '..######..', '..######..', '...####...', '..........'], smoke: ['...####...', '....##....', '..######..', '..######..', '..######..', '..######..', '..######..', '..........']
}
/** a tree lying on its side: trunk along +x, crown at the end */
export function fallen(kind, crown) { const L = kind === 'palm' ? 62 : 34, c = cv(L + crown.width, crown.height), g = c.getContext('2d'), m = crown.height / 2; for (let x = 0; x < L + crown.width / 2; x++) { const w = kind === 'palm' ? 3 : 4; g.fillStyle = '#1c140f'; g.fillRect(x, m - w - 1, 1, w * 2 + 2); g.fillStyle = x % 6 < 1 ? '#5b3f28' : '#7d5a3a'; g.fillRect(x, m - w, 1, w * 2); g.fillStyle = '#9a7450'; g.fillRect(x, m - w, 1, 2) } g.fillStyle = '#4a3424'; g.fillRect(0, m - 6, 4, 12); g.drawImage(crown, L, 0); return c }
export function switchbox() { return paint(30, 22, (x, y) => { if (x < 1 || y < 1 || x > 28 || y > 20) return null; if (x < 3 || y < 3) return [150, 158, 150]; if (x > 26 || y > 18) return [70, 78, 74]; if (y > 14) return (x + y) % 6 < 3 ? [240, 190, 50] : [30, 30, 34]; return x === 15 ? [70, 78, 74] : [112, 122, 116] }) }
