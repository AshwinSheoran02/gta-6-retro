// The phone: work arrives as text messages. It slides up, keeps every thread, and shows the clips people post of you.
import * as Snd from './audio.js'
const $ = id => document.getElementById(id), threads = [], el = () => $('phone')
export const phone = { open: false, offer: null, views: 0, buzz: 0, t: 0 }
let clock = '23:40'
const row = (cls, txt) => { const d = document.createElement('div'); d.className = cls; d.textContent = txt; return d }
export function setClock(s) { if (s !== clock) { clock = s; $('ptime').textContent = s } }
/** from: contact name, text, offer: a job that Y accepts */
export function text(from, body, offer = null, mine = false) {
  threads.push({ from, body, mine }); if (threads.length > 14) threads.shift(); if (offer) phone.offer = offer; if (!mine) { Snd.play('buzz'); phone.buzz = .7 } phone.t = mine ? Math.min(phone.t || 3, 3) : offer ? 16 : 7; draw()
}
export function clip(n) { phone.views += n; $('views').textContent = short(phone.views) + ' views of you tonight' }
const short = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n < 1e4 ? 1 : 0) + 'K' : String(n)
function draw() { const b = $('chat'); b.textContent = ''; let last = ''; for (const m of threads) { if (!m.mine && m.from !== last) { b.append(row('who', m.from)); last = m.from } b.append(row(m.mine ? 'msg me' : 'msg', m.body)) } b.scrollTop = 1e6; $('reply').hidden = !phone.offer }
export function toggle() { phone.open = !phone.open; phone.t = phone.open ? 1e9 : 0; if (phone.open) draw() }
export function take() { const o = phone.offer; if (!o) return null; phone.offer = null; text('', o.yes || 'On my way.', null, true); return o }
export function step(dt) { if (phone.t > 0) phone.t -= dt; else if (phone.t < 0) phone.t = 0; phone.buzz = Math.max(0, phone.buzz - dt); const up = phone.t > 0; el().classList.toggle('up', up); if (!up) phone.open = false; el().style.translate = phone.buzz ? `${Math.sin(phone.buzz * 90) * 4}px 0` : '' }
