// Keyboard, mouse, touch, up to 4 gamepads and TV remotes → per-player intents + menu navigation.
export const isTV = /Tizen|Web0S|webOS|SMART-TV|SmartTV|HbbTV|NetCast|AFT|Android TV|GoogleTV|CrKey|BRAVIA|Viera|Roku/i.test(navigator.userAgent);
const KEY = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r', Space: 'a1', Enter: 'a2', NumpadEnter: 'a2', KeyJ: 'bark', KeyF: 'bark', KeyK: 'laser', KeyG: 'laser', ShiftLeft: 'laser', ShiftRight: 'laser', Escape: 'back', Backspace: 'back', KeyP: 'pause' };
// remotes without e.code
const CODE = { 37: 'L', 38: 'U', 39: 'R', 40: 'D', 13: 'a2', 32: 'a1', 27: 'back', 8: 'back', 10009: 'back', 461: 'back', 166: 'back', 19: 'pause', 415: 'a2', 10252: 'pause', 403: 'bark', 404: 'laser' };
const HOLD = .19, dead = v => Math.abs(v) < .22 ? 0 : v;

export class Input {
  constructor(el) {
    this.k = {}; this.nav = () => { }; this.any = () => { }; this.players = 1; this.latch = isTV; this.dev = isTV ? 'remote' : 'keys'; this.sm = {}; this.pads = []; this.pv = {}; this.mouse = { on: false, x: 0, y: 0, l: false, r: false, seen: false }; this.touch = { stick: null, act: null };
    const set = (c, down, e) => { const was = this.k[c]; if (down && was) return; this.k[c] = down; if (c === 'a1' || c === 'a2') this.smart(c, down); if (down) { this.any(); if (this.dev !== 'remote') this.dev = 'keys'; if ('UDLRudlr'.includes(c)) this.mouse.on = false; } };
    addEventListener('keydown', e => { const c = KEY[e.code] || CODE[e.keyCode] || (e.key === 'GoBack' ? 'back' : null); if (!c || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); const rep = this.k[c]; set(c, true, e); const n = { U: 'up', D: 'down', L: 'left', R: 'right', u: 'up', d: 'down', l: 'left', r: 'right', a1: 'ok', a2: 'ok', back: 'back', pause: 'pause' }[c]; if (n && (!rep || /up|down|left|right/.test(n))) this.nav(n); });
    addEventListener('keyup', e => { const c = KEY[e.code] || CODE[e.keyCode]; if (c) set(c, false, e); });
    addEventListener('blur', () => { this.k = {}; this.sm = {}; this.mouse.l = this.mouse.r = false; });
    addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => { if (Math.hypot(e.movementX, e.movementY) > 1 && !isTV && performance.now() - (this.tt || -1e9) > 900) this.dev = 'mouse'; this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
    el.addEventListener('mousedown', e => { this.any(); this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.dev = 'mouse'; if (e.button === 0) { this.mouse.l = true; this.mouse.bark = true; } if (e.button === 2) this.mouse.r = true; if (!Object.entries(this.k).some(([c, v]) => v && 'UDLRudlr'.includes(c))) this.mouse.on = true; });
    addEventListener('mouseup', e => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; });
    const T = this.touch, th = e => { this.any(); if (e.cancelable) e.preventDefault(); this.dev = 'touch'; this.tt = performance.now(); for (const t of e.changedTouches) { if (e.type === 'touchstart') { if (t.clientX < innerWidth * .5 && !T.stick) T.stick = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: 0, y: 0 }; else if (!T.act) { T.act = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: 0, y: 0 }; this.smart('t', true); } } else for (const k of ['stick', 'act']) if (T[k]?.id === t.identifier) { if (e.type === 'touchmove') { const R = Math.min(innerWidth, innerHeight) * .11; T[k].x = Math.max(-1, Math.min(1, (t.clientX - T[k].x0) / R)); T[k].y = Math.max(-1, Math.min(1, (t.clientY - T[k].y0) / R)); } else { T[k] = null; if (k === 'act') this.smart('t', false); } } } };
    for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) el.addEventListener(n, th, { passive: false });
  }
  /** one button does both jobs: tap = bark, hold = laser. Remotes can't press two keys, so there a hold latches. */
  smart(id, down) { const now = performance.now() / 1000, s = this.sm[id] ||= { t: 0, down: false, bark: false, lat: false }; if (down) { s.down = true; s.t = now; if (s.lat) { s.lat = false; s.skip = true; } else s.skip = false; } else { if (!s.down) return; /* pressed before a flush */ if (!s.skip) { if (now - s.t < HOLD) s.bark = true; else if (this.latch && id !== 't') s.lat = true; } s.down = false; } }
  smartRead(id, o) { const s = this.sm[id]; if (!s) return; if (s.bark) { o.bark = true; s.bark = false; } if (s.lat || (s.down && !s.skip && performance.now() / 1000 - s.t >= HOLD)) o.laser = true; }
  unlatch() { for (const k in this.sm) this.sm[k].lat = false; }
  flush() { for (const k in this.sm) this.sm[k] = { t: 0, down: false, bark: false, lat: false }; this.mouse.bark = false; this.mouse.on = false; for (const p of Object.values(this.pv)) p.b = true; }

  poll(dt) {
    this.pads = (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(p => p && p.connected && p.axes.length >= 2);
    for (const p of this.pads) {
      const v = this.pv[p.index] ||= { rep: 0, dir: '', b: true, a: true, s: true, bk: true }, x = p.axes[0] + (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0), y = p.axes[1] + (p.buttons[13]?.pressed ? 1 : 0) - (p.buttons[12]?.pressed ? 1 : 0), dir = Math.abs(x) > .55 && Math.abs(x) >= Math.abs(y) ? (x > 0 ? 'right' : 'left') : Math.abs(y) > .55 ? (y > 0 ? 'down' : 'up') : '';
      if (dir) { this.dev = 'pad'; if (dir !== v.dir) { v.rep = .38; this.nav(dir); } else if ((v.rep -= dt) < 0) { v.rep = .13; this.nav(dir); } } v.dir = dir;
      const edge = (k, on, f) => { if (on && !v[k]) { this.dev = 'pad'; this.any(); f(); } v[k] = on; }; edge('a', p.buttons[0]?.pressed, () => this.nav('ok')); edge('bk', p.buttons[1]?.pressed, () => this.nav('back')); edge('s', p.buttons[9]?.pressed, () => this.nav('pause'));
    }
  }
  /** intents for player i. project(px,py) → ground point for mouse aiming */
  read(i, project, dog) {
    const o = { x: 0, z: 0, bark: false, laser: false }, k = this.k, n = this.players, pads = this.pads, kb = Math.max(0, n - pads.length); let pad = null, keys = '';
    if (kb <= 0) { pad = pads[i]; if (i === 0) keys = 'both'; } else { if (i >= kb) pad = pads[i - kb]; if (kb === 1 && i === 0) keys = 'both'; if (kb > 1) keys = i === 0 ? 'wasd' : i === 1 ? 'arrows' : ''; }
    if (keys === 'both' || keys === 'wasd') { o.x += (k.r ? 1 : 0) - (k.l ? 1 : 0); o.z += (k.d ? 1 : 0) - (k.u ? 1 : 0); this.smartRead('a1', o); } if (keys === 'both' || keys === 'arrows') { o.x += (k.R ? 1 : 0) - (k.L ? 1 : 0); o.z += (k.D ? 1 : 0) - (k.U ? 1 : 0); this.smartRead('a2', o); }
    if (keys === 'both' || keys === 'wasd') { if (k.bark && !this.kb) o.bark = true; this.kb = k.bark; if (k.laser) o.laser = true; }
    if (pad) { const v = this.pv[pad.index] || {}, b = q => pad.buttons[q]?.pressed; o.x += dead(pad.axes[0]) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0); o.z += dead(pad.axes[1]) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0); const bk = b(0) || b(2) || b(5); if (bk && !v.b) o.bark = true; v.b = bk; if (b(1) || b(3) || b(7) || b(6) || b(4)) o.laser = true; if (pad.axes.length >= 4) { o.rx = dead(pad.axes[2]); o.rz = dead(pad.axes[3]); } }
    if (i === 0) {
      const m = this.mouse, T = this.touch; if (T.stick) { o.x += T.stick.x; o.z += T.stick.y; } this.smartRead('t', o); if (T.act && o.laser && Math.hypot(T.act.x, T.act.y) > .15) { o.rx = T.act.x; o.rz = T.act.y; }
      if (m.bark) { o.bark = true; m.bark = false; } if (m.r || (m.on && !o.x && !o.z)) { const p = project(m.x, m.y); if (p) { if (m.r) { o.laser = true; o.ax = p.x; o.az = p.z; } else if (m.on) { const dx = p.x - dog.x, dz = p.z - dog.z, q = Math.hypot(dx, dz); if (q > .9) { const s = Math.min(1, q / 3) / q; o.x = dx * s; o.z = dz * s; } } } }
    }
    return o;
  }
  rumble(i, a, ms) { const kb = Math.max(0, this.players - this.pads.length), p = this.pads[kb <= 0 ? i : i - kb]; try { p?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: a * .7 }); } catch { } }
  hint() { return { keys: [this.players > 1 ? 'WASD / arrows' : 'Arrow keys', this.players > 1 ? 'tap SPACE / ENTER' : 'tap SPACE', this.players > 1 ? 'hold SPACE / ENTER' : 'hold SPACE'], remote: ['Arrows', 'press OK', 'hold OK'], pad: ['Left stick', 'press A', 'hold B or use the right stick'], mouse: ['Move the mouse', 'left click', 'hold right click'], touch: ['Drag on the left', 'tap on the right', 'hold on the right'] }[this.dev]; }
}
