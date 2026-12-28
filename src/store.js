// Saved values. Some browsers block storage inside embedded pages, so never let that stop the game.
export const load = k => { try { return localStorage.getItem(k) } catch { return null } }
export const save = (k, v) => { try { localStorage.setItem(k, v) } catch { } }
