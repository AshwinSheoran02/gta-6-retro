// Weapon wheel: drawn sharp on the overlay, each weapon as a small side-on illustration.
const A = '#e9edf2', B = '#9aa6b5', D = '#5c6675', W = '#c98a55', W2 = '#8f5b36'
// polygons in a 100 x 50 box
const ART = {
  fists: [[W, 'M30 18q0-7 7-7h24q9 0 11 8l2 12q0 9-9 10H42q-12 0-12-10z'], [W2, 'M39 11h2v13h-2zM48 11h2v13h-2zM57 11h2v13h-2z'], ['#e2574a', 'M34 41h33v6H34z']],
  bat: [[W, 'M12 39l3 4 34-17q21-10 34-14 6-2 4-7t-8-3Q58 9 42 20z'], [D, 'M9 40l4 6 4-2-4-6zM17 36l3 5 9-5-3-5z']],
  stun: [['#f0b13e', 'M20 12h44l6 4v9H46l-4 17q-1 3-4 3h-9q-4 0-3-4l3-16h-9z'], [D, 'M64 14h8v9h-8zM34 27h9l-2 6h-8z'], ['#7ff0ff', 'M75 12l5 5-3 1 5 5-8-4 3-1z']],
  pistol: [[A, 'M14 11h66v11H14z'], [B, 'M14 22h50v4H46l-1 3h-9l-5 16q-1 3-4 3h-9q-4 0-3-4l5-18z'], [D, 'M44 26h11q1 8-6 8h-7l1-3h5q3-1 2-5zM20 13h2v7h-2zM25 13h2v7h-2zM76 8h3v3h-3z']],
  smg: [[A, 'M22 12h46v12H22z'], [B, 'M68 14h20v5H68zM4 14h18v4H9v12H4zM48 24h9l3 22h-9z'], [D, 'M28 24h11l-3 16h-9zM40 24h7v5h-7zM60 9h4v3h-4z']],
  shotgun: [[A, 'M34 15h62v5H34z'], [W, 'M52 21h26v6H52zM2 24l24-9h9v9l-9 3L6 37H2z'], [B, 'M26 14h22v11H30z'], [D, 'M34 25h8q0 6-6 6z']],
  fire: [['#7fc4a0', 'M42 20h16q2 0 3 3l4 8v12q0 4-4 4H39q-4 0-4-4V31l4-8q1-3 3-3z'], ['#4d8f70', 'M36 34h28v8H36z'], [A, 'M45 11h10v9H45z'], ['#ff8a2b', 'M50 1q9 6 3 11h-7q-3-5 4-11z'], ['#ffe08a', 'M50 6q4 3 1 6h-3q-1-3 2-6z']],
  smoke: [[B, 'M37 16h24v26q0 4-4 4H41q-4 0-4-4z'], ['#35c4c0', 'M37 26h24v7H37z'], [D, 'M42 9h14v7H42z'], [A, 'M56 9h10l5 14-3 1-5-11h-7z']]
}
const paths = {}; for (const k in ART) paths[k] = ART[k].map(([c, d]) => [c, new Path2D(d)])
export function art(g, k, x, y, s, a = 1, dark) { g.save(); g.translate(x - 50 * s, y - 25 * s); g.scale(s, s); g.globalAlpha = a; for (const [c, p] of paths[k]) { g.fillStyle = dark ? '#fff' : c; g.fill(p) } g.restore() }
export function wheel(g, w, h, t, list, info, sel, held) {
  const e = 1 - (1 - t) ** 3, cx = w / 2, cy = h / 2, R = Math.min(h * .4, w * .42) * (.86 + .14 * e), r = R * .5, n = list.length, st = Math.PI * 2 / n, f = (s, b) => `${b || 500} ${s}px "Barlow Condensed",sans-serif`
  g.save(); g.globalAlpha = e; const bg = g.createRadialGradient(cx, cy, r * .5, cx, cy, Math.max(w, h) * .62); bg.addColorStop(0, 'rgba(8,10,20,.42)'); bg.addColorStop(1, 'rgba(8,10,20,.8)'); g.fillStyle = bg; g.fillRect(0, 0, w, h)
  g.textAlign = 'center'; g.textBaseline = 'middle'
  list.forEach((k, i) => { const a = -Math.PI / 2 + i * st, on = i === sel, o = on ? R * .045 : 0, gap = .012; g.beginPath(); g.arc(cx, cy, R + o, a - st / 2 + gap, a + st / 2 - gap); g.arc(cx, cy, r, a + st / 2 - gap * 2, a - st / 2 + gap * 2, true); g.closePath(); const G = g.createRadialGradient(cx, cy, r, cx, cy, R); if (on) { G.addColorStop(0, 'rgba(255,93,74,.35)'); G.addColorStop(1, 'rgba(255,93,74,.95)') } else { G.addColorStop(0, 'rgba(18,22,38,.72)'); G.addColorStop(1, 'rgba(30,36,58,.86)') } g.fillStyle = G; g.fill()
    if (k === held) { g.beginPath(); g.arc(cx, cy, R + o + R * .022, a - st / 2 + .04, a + st / 2 - .04); g.strokeStyle = '#35c4c0'; g.lineWidth = R * .018; g.stroke() }
    const m = (R + r) / 2 + o, x = cx + Math.cos(a) * m, y = cy + Math.sin(a) * m, q = info(k), s = R / 260 * (on ? 1.12 : 1); art(g, k, x, y - (q.ammo === null ? 0 : R * .03), s, q.ammo === 0 ? .35 : 1); if (q.ammo !== null) { g.font = f(R * .068, 600); g.fillStyle = q.ammo ? '#f3ead2' : '#ff8f80'; g.fillText(q.ammo || 'Empty', x, y + R * .115) } })
  const k = list[sel] ?? held, q = info(k); g.font = f(R * .135, 700); g.fillStyle = '#fff'; g.fillText(q.label, cx, cy - R * .1); g.font = f(R * .07); g.fillStyle = '#b9c2d3'; g.fillText(q.note, cx, cy + R * .03)
  const bars = [['Power', q.power], ['Range', q.reach]]; bars.forEach(([l, v], i) => { const y = cy + R * (.15 + i * .1); g.textAlign = 'right'; g.fillStyle = '#b9c2d3'; g.font = f(R * .06); g.fillText(l, cx - R * .1, y); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(cx - R * .06, y - R * .014, R * .34, R * .028); g.fillStyle = '#ffc23d'; g.fillRect(cx - R * .06, y - R * .014, R * .34 * v, R * .028); g.textAlign = 'center' })
  g.restore()
}
