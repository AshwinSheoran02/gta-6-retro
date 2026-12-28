// Vehicles: arcade handling, damage, fire and sinking. Drawing is done elsewhere with flat sprites.
import { S, surface, hitWall, posts, clamp, lerp, rand, pick } from './world.js'
export const PAINT = ['#b8402f', '#2a7f86', '#c9952c', '#d8d2c2', '#3f5a9a', '#a34a68', '#5d8a4c', '#34384a', '#7a5698', '#c86a35']
export const TYPES = {
  hatch: { L: 3.7, W: 1.8, m: 1, v: 23, a: 11, grip: 7.5, turn: 2.7, hp: 90 }, sedan: { L: 4.6, W: 1.95, m: 1.25, v: 25, a: 11, grip: 6.8, turn: 2.35, hp: 110 }, cab: { L: 4.6, W: 1.95, m: 1.25, v: 26, a: 12, grip: 6.8, turn: 2.4, hp: 110 },
  muscle: { L: 4.9, W: 2.05, m: 1.4, v: 30, a: 15, grip: 5.4, turn: 2.3, hp: 120 }, sport: { L: 4.4, W: 2.05, m: 1.1, v: 34, a: 18, grip: 8.4, turn: 2.6, hp: 90 }, pickup: { L: 5.2, W: 2.05, m: 1.6, v: 24, a: 10, grip: 6.2, turn: 2.2, hp: 150 },
  van: { L: 5, W: 2.1, m: 1.8, v: 21, a: 8, grip: 6, turn: 2.1, hp: 160 }, truck: { L: 7.4, W: 2.45, m: 3.2, v: 19, a: 7, grip: 5.6, turn: 1.6, hp: 240 }, patrol: { cop: 1, L: 4.7, W: 2, m: 1.4, v: 29, a: 15, grip: 7.4, turn: 2.5, hp: 150 }, riot: { cop: 1, L: 5.2, W: 2.2, m: 2.6, v: 26, a: 11, grip: 6, turn: 2.1, hp: 320 },
  boat: { boat: 1, L: 6.2, W: 2.3, m: 1.4, v: 27, a: 10, grip: 1.7, turn: 1.7, hp: 130 }, copboat: { cop: 1, boat: 1, L: 6.2, W: 2.3, m: 1.8, v: 26, a: 11, grip: 1.9, turn: 1.7, hp: 180 }
}
export const cars = []
export class Car {
  constructor(type, x, z, dir, paint) { const T = TYPES[type]; Object.assign(this, { type, T, x, z, dir, vx: 0, vz: 0, spin: 0, hp: T.hp, driver: null, ai: null, throttle: 0, steer: 0, brake: 0, hand: 0, st: 0, sink: 0, slip: 0, f: 0, r: T.W / 2, paint: paint || pick(PAINT) }); cars.push(this) }
  remove() { const i = cars.indexOf(this); if (i >= 0) cars.splice(i, 1); this.removed = true }
  get speed() { return this.vx * Math.cos(this.dir) + this.vz * Math.sin(this.dir) }
  get v() { return Math.hypot(this.vx, this.vz) }
  circles() { const T = this.T, h = T.L / 2 - this.r * .9, c = Math.cos(this.dir), s = Math.sin(this.dir); return [-h, 0, h].map(o => [this.x + c * o, this.z + s * o]) }
  step(dt, fx) {
    const T = this.T, c = Math.cos(this.dir), s = Math.sin(this.dir); let f = this.vx * c + this.vz * s, l = -this.vx * s + this.vz * c
    const sf = surface(this.x, this.z), wet = sf === S.WATER, dead = this.hp <= 0 || this.gone
    if (!T.boat && wet) { this.sink += dt; f *= Math.exp(-2.2 * dt); l *= Math.exp(-2.2 * dt); if (this.sink > .1 && !this.splashed) { this.splashed = 1; fx.splash(this.x, this.z, 2.5) } }
    const drive = !dead && !(this.sink > .3), top = T.v * (sf === S.SAND ? .62 : sf === S.LAND || sf === S.SWAMP ? .74 : 1) * (this.boost || 1), th = drive ? this.throttle : 0
    if (th > 0) f += th * T.a * dt * clamp(1.25 - f / top, 0, 1.15); else if (th < 0) f += th * (f > .5 ? 26 : T.a * .75) * dt * (f > -9 ? 1 : 0)
    if (this.brake) f -= Math.sign(f) * Math.min(Math.abs(f), 24 * dt)
    f -= f * (T.boat ? .32 : sf >= S.WALK ? .16 : .6) * dt; if (!th || dead) f -= Math.sign(f) * Math.min(Math.abs(f), (T.boat ? 1.2 : 2.6) * dt)
    const slide = this.hand && !T.boat; if (slide) f -= Math.sign(f) * Math.min(Math.abs(f), 7 * dt)
    this.st += (clamp(this.steer, -1, 1) - this.st) * Math.min(1, dt * 9)
    const av = Math.abs(f), want = this.st * T.turn * clamp(av / 6.5, 0, 1) * (1 - clamp(av / T.v, 0, 1) * .38) * Math.sign(f || 1) * (slide ? 1.5 : 1); this.spin += (want - this.spin) * Math.min(1, dt * (drive ? (slide ? 4.5 : 9) : .8))
    const grip = T.grip * (slide ? .2 : 1) * (sf === S.SAND ? .55 : sf === S.LAND ? .7 : 1); this.slip = Math.abs(l); l *= Math.exp(-grip * dt); if (dead) this.spin *= Math.exp(-2.5 * dt)
    this.vx = f * c - l * s; this.vz = f * s + l * c; this.dir += this.spin * dt; this.x += this.vx * dt; this.z += this.vz * dt
    // walls and posts
    let hit = 0; for (const [cx, cz] of this.circles()) { const h = hitWall(cx, cz, this.r * .96); if (h) hit = Math.max(hit, this.push(h.nx, h.nz, h.d, cx, cz)); if (T.boat) { if (surface(cx, cz) !== S.WATER) { let nx = 0, nz = 0; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; if (surface(cx + Math.cos(a) * 3, cz + Math.sin(a) * 3) === S.WATER) { nx += Math.cos(a); nz += Math.sin(a) } } const q = Math.hypot(nx, nz); if (q > .01) hit = Math.max(hit, this.push(nx / q, nz / q, .22, cx, cz)); else this.push(-c, -s, .3, cx, cz) } } else posts(cx, cz, this.r * .9, p => { const dx = cx - p.x, dz = cz - p.z, d = Math.hypot(dx, dz) || 1; const v = this.v, a = Math.atan2(this.vz, this.vx), weak = { umbrella: 1.5, lamp: 5, palm: 9, tree: 10 }[p.kind] / Math.sqrt(this.T.m); if (v > weak) { p.on = false; fx.fell(p, a, v); const k = { umbrella: .97, lamp: .84, palm: .66, tree: .6 }[p.kind]; this.vx *= k; this.vz *= k; if (p.kind !== 'umbrella') { this.spin += (Math.random() - .5) * 1.6; hit = Math.max(hit, p.kind === 'lamp' ? 5 : v * .5) } return } if (v > 1.2) fx.shake(p, a, v); hit = Math.max(hit, this.push(dx / d, dz / d, p.r + this.r * .9 - d, cx, cz)) }) }
    if (hit > 4) this.damage((hit - 4) * 1.3, fx, this.x + c * T.L / 2 * Math.sign(f || 1), this.z + s * T.L / 2 * Math.sign(f || 1), hit)
    this.x = clamp(this.x, -150, 1270); this.z = clamp(this.z, -140, 640)
    this.f = f; this.l = l
    if (this.hp <= T.hp * .4 && !this.gone && Math.random() < dt * 14) fx.smoke(this.x + c * T.L * .33, 1.2, this.z + s * T.L * .33, this.hp <= 0 ? '#2b2a2e' : '#8d8a8c', 1)
    if (this.hp <= 0 && !this.gone) { this.fuse = (this.fuse ?? 3.2) - dt; if (Math.random() < dt * 26) fx.fire(this.x + c * T.L * .3 + rand(-.5, .5), 1, this.z + s * T.L * .3 + rand(-.5, .5)); if (this.fuse <= 0) { this.gone = true; this.goneAt = 0; fx.boom(this.x, this.z, 7, this) } }
    if (this.gone) { this.goneAt += dt; if (this.goneAt < 6 && Math.random() < dt * 8) fx.smoke(this.x, 1, this.z, '#2b2a2e', 1.4) }
    if ((slide && av > 5 || this.slip > 4.5) && !T.boat && sf >= S.WALK) { const o = T.L * .31; for (const k of [-1, 1]) fx.skid(this, k, this.x - c * o - s * k * (T.W / 2 - .2), this.z - s * o + c * k * (T.W / 2 - .2)) ; if (Math.random() < dt * 18) fx.smoke(this.x - c * o, .3, this.z - s * o, '#d9d4cc', .8) } else { this.sk = null }
    if (T.boat && this.v > 4 && Math.random() < dt * 50) fx.wake(this.x - c * T.L * .45, this.z - s * T.L * .45, this.v)
    if (sf === S.SAND && this.v > 6 && !T.boat && Math.random() < dt * 20) fx.smoke(this.x - c * 2, .3, this.z - s * 2, '#e6cf9f', .9)
      }
  push(nx, nz, d, cx, cz) { this.x += nx * d; this.z += nz * d; const vn = this.vx * nx + this.vz * nz; if (vn < 0) { const rx = cx - this.x, rz = cz - this.z; this.vx -= nx * vn * 1.35; this.vz -= nz * vn * 1.35; this.spin += clamp((rx * nz - rz * nx) * -vn * .09, -2.5, 2.5); return -vn } return 0 }
  damage(n, fx, hx, hz, force = 6) { if (this.gone) return; if (this.driver?.me) n *= .6; this.hp -= n; if (n > 5) { fx.sparks(hx ?? this.x, .8, hz ?? this.z); fx.crash?.(this.x, this.z, clamp(n / 40, .15, 1)) } }
}
export function collideCars(fx) {
  for (let i = 0; i < cars.length; i++) for (let k = i + 1; k < cars.length; k++) {
    const a = cars[i], b = cars[k], R = (a.T.L + b.T.L) / 2; if (Math.abs(a.x - b.x) > R || Math.abs(a.z - b.z) > R || (a.v < .05 && b.v < .05)) continue
    let best = null; const ca = a.circles(), cb = b.circles(); for (const p of ca) for (const q of cb) { const dx = q[0] - p[0], dz = q[1] - p[1], d = Math.hypot(dx, dz) || .01, o = a.r + b.r - d; if (o > 0 && (!best || o > best.o)) best = { o, nx: dx / d, nz: dz / d, x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2 } }
    if (!best) continue; const { nx, nz, o } = best, ma = a.T.m, mb = b.T.m, t = ma + mb; a.x -= nx * o * mb / t; a.z -= nz * o * mb / t; b.x += nx * o * ma / t; b.z += nz * o * ma / t
    const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rv < 0) { const j = -rv * 1.25 / (1 / ma + 1 / mb); a.vx -= j * nx / ma; a.vz -= j * nz / ma; b.vx += j * nx / mb; b.vz += j * nz / mb; const tw = (c, s) => { const rx = best.x - c.x, rz = best.z - c.z; c.spin += clamp((rx * nz - rz * nx) * s * j * .07 / c.T.m, -3, 3) }; tw(a, -1); tw(b, 1); const f = -rv; if (f > 3) { a.damage((f - 2.5) * 1.15 * mb / t * 2, fx, best.x, best.z, f); b.damage((f - 2.5) * 1.15 * ma / t * 2, fx, best.x, best.z, f); a.bumped = b.bumped = f; a.by = b; b.by = a } }
  }
}
