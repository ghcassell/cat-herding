// The whole game as pure logic: no DOM, no three.js, deterministic per seed.
// The presenter reads public state each frame and drains `sim.events` for juice.
import { TYPES, DOGS, endlessWave, catName } from './levels.js';

export const rng = seed => () => {
  seed |= 0; seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const { hypot, min, max, abs, sin, cos, atan2, PI } = Math;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const turn = (a, b, t) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + d * min(1, t); };

export const GOAL_R = 2.3;
export const KIND_R = { tree: .75, pine: .8, sakura: .75, deadtree: .6, rock: 1, hay: 1.3, lantern: .5, snowman: .8, grave: .65, pumpkin: .75, block: 1.2, yarn: 1.3, loop: .9, crater: 0, xmas: 1.5 };
const CLIMB = { tree: 1, pine: 1, sakura: 1, deadtree: 1, xmas: 1 };
export const goldScore = L => Math.round(45 * Object.values(L.cats).reduce((a, b) => a + b, 0) ** 1.75 / 100) * 100;

export class Sim {
  constructor(level, { seed = 1, dogs = ['biscuit'], mods = {} } = {}) {
    this.L = level; this.r = rng(seed); this.events = [];
    this.mods = { bark: 1, speed: 1, batt: 1, charge: 1, pull: 1, chain: 0, luck: 1, calm: 1, ...mods };
    this.grav = level.grav || 1;
    this.t = 0; this.time = level.time; this.score = 0; this.over = null; this.endT = 0;
    this.chain = 0; this.chainT = 0; this.best = 0; this.homeN = 0; this.wave = 1;
    this.goal = { x: level.goal.x, z: level.goal.z, x0: level.goal.x, z0: level.goal.z, vx: 0, vz: 0 };
    this.ponds = (level.ponds || []).map(([x, z, r]) => ({ x, z, r }));
    this.ice = (level.ice || []).map(([x, z, r]) => ({ x, z, r }));
    this.obst = (level.obst || []).map(o => ({ ...o, climb: CLIMB[o.kind], cats: 0, down: 0 }));
    this.dogs = dogs.map((kind, i) => ({
      i, kind, D: DOGS[kind], x: level.start[0] + (i - (dogs.length - 1) / 2) * 2.4, z: level.start[1], vx: 0, vz: 0, yaw: PI, sp: 0,
      barkCd: 0, barkT: 9, batt: 1, flat: false, tuna: 0, stun: 0, wet: false, laser: { on: false, x: 0, z: 0, t: 0 },
    }));
    this.scatter(level.scatter || {});
    this.boxes = []; this.cukes = []; this.beams = []; this.roombas = []; this.picks = []; this.cats = [];
    for (let i = 0; i < (level.boxes || 0); i++) this.boxes.push({ ...this.spot(1.6, 7), vx: 0, vz: 0, cat: null, r: .85, yaw: this.r() * 6 });
    for (let i = 0; i < (level.cukes || 0); i++) this.cukes.push({ ...this.spot(1.4, 5), cd: 0, a: this.r() * 6 });
    for (let i = 0; i < (level.beams || 0); i++) { const s = this.spot(3, 6); this.beams.push({ x0: s.x, z0: s.z, ...s, r: 2.5, p: this.r() * 6 }); }
    for (let i = 0; i < (level.roombas || 0); i++) this.roombas.push({ ...this.spot(2, 5), a: this.r() * 6, cat: null, r: .95 });
    if (level.boss === 'hoover') this.boss = { x: 18, z: 0, yaw: -PI / 2, mode: 'wake', t: 0, hp: 3, belly: [], stun: 0 };
    if (level.boss === 'paw') this.paw = { mode: 'idle', t: -8, x: 0, z: 0, n: 0 };
    this.spawn(level.cats);
    this.pickT = 9; this.pickI = 0; this.zoomAt = level.zoomies || 0; this.goldAt = level.endless || level.id > 2 ? 22 + this.r() * 25 : 0;
    this.gold = goldScore(level);
  }

  ev(t, o = {}) { this.events.push({ t, ...o }); }
  /** 0 at centre, 1 on the arena edge */
  edge(x, z) { return hypot(x / this.L.rx, z / this.L.rz); }
  inPond(x, z) { return this.ponds.find(p => hypot(x - p.x, z - p.z) < p.r - .35); }
  onIce(x, z) { return this.ice.some(p => hypot(x - p.x, z - p.z) < p.r); }

  free(x, z, pad) {
    const g = this.goal, L = this.L;
    if (this.edge(x, z) > .88) return false;
    const gap = GOAL_R + 2.2 + pad + (L.goal.ax || 0) * .25;
    if (hypot(x - g.x, z - g.z) < gap || hypot(x - L.start[0], z - L.start[1]) < 2 + pad) return false;
    if (this.ponds.some(p => hypot(x - p.x, z - p.z) < p.r + pad)) return false;
    return !this.obst.some(o => hypot(x - o.x, z - o.z) < o.r + pad + .9);
  }
  spot(pad = 1, fromGoal = 0) {
    for (let i = 0; i < 300; i++) {
      const a = this.r() * 2 * PI, q = Math.sqrt(this.r()) * .86, x = cos(a) * q * this.L.rx, z = sin(a) * q * this.L.rz;
      if (this.free(x, z, pad * (i < 200 ? 1 : .5)) && hypot(x - this.goal.x, z - this.goal.z) > fromGoal) return { x, z };
    }
    return { x: this.L.start[0], z: this.L.start[1] };
  }
  scatter(s) {
    for (const [kind, n] of Object.entries(s)) for (let i = 0; i < n; i++) {
      const p = this.spot(1.5);
      this.obst.push({ kind, ...p, r: KIND_R[kind], climb: CLIMB[kind], cats: 0, down: 0, solid: kind !== 'crater' });
    }
  }
  spawn(counts) {
    const [sx, sz, sr] = this.L.spawn, list = Object.entries(counts).flatMap(([t, n]) => Array(n).fill(t));
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    list.forEach((type, i) => {
      let p;
      for (let k = 0; k < 80; k++) {
        const a = this.L.ring ? i / list.length * 2 * PI + this.r() * .5 : this.r() * 2 * PI, q = this.L.ring ? .55 + this.r() * .25 : Math.sqrt(this.r()) * sr;
        p = this.L.ring ? { x: cos(a) * q * this.L.rx, z: sin(a) * q * this.L.rz } : { x: sx + cos(a) * q, z: sz + sin(a) * q };
        if (this.free(p.x, p.z, .6)) break; else p = null;
      }
      this.addCat(type, p || this.spot(.6, 5));
    });
  }
  addCat(type, p) {
    const c = {
      id: this.cats.length, type, T: TYPES[type], name: catName(this.r), seed: this.r(), x: p.x, z: p.z, y: 0, vx: 0, vz: 0, vy: 0, yaw: this.r() * 6, spin: 0,
      state: 'free', st: 0, act: 'sit', actT: this.r() * 3, wx: 0, wz: 0, fear: 0, panic: 0, sulk: 0, zoom: 0, laser: 0, nip: 0, side: this.r() < .5 ? -1 : 1, cd: 0, noGoal: 0, sp: 0,
      escapes: TYPES[type].escapes || 0, life: type === 'gold' ? 16 : 1e9,
    };
    this.cats.push(c); return c;
  }
  get left() { return this.cats.filter(c => c.state !== 'home' && c.type !== 'gold').length; }
  get total() { return this.cats.filter(c => c.type !== 'gold').length; }

  step(dt, inputs = []) {
    this.t += dt;
    if (this.over) this.endT += dt;
    else {
      const was = this.time; this.time -= dt;
      if (was > 20 && this.time <= 20) this.ev('hurry');
      if (this.time <= 10 && Math.ceil(was) !== Math.ceil(this.time) && this.time > 0) this.ev('tick', { n: Math.ceil(this.time) });
      if (this.time <= 0) { this.time = 0; this.finish(); }
    }
    const g = this.goal, G = this.L.goal;
    if (G.ax) {
      const px = g.x, pz = g.z, k = this.t * G.sp;
      g.x = g.x0 + sin(k) * G.ax; g.z = g.z0 + sin(k * 2) * G.az; g.vx = (g.x - px) / dt; g.vz = (g.z - pz) / dt;
    }
    this.dogs.forEach((d, i) => this.stepDog(d, inputs[i] || {}, dt));
    this.stepThings(dt);
    if (this.boss) this.stepBoss(this.boss, dt);
    if (this.paw) this.stepPaw(this.paw, dt);
    for (const c of this.cats) this.stepCat(c, dt);
    this.separate();
    if (this.chain && (this.chainT -= dt) <= 0) this.endChain();
    this.cats = this.cats.filter(c => !(c.type === 'gold' && (c.life -= dt) <= 0 && c.state === 'free' && (this.ev('goldgone', { x: c.x, z: c.z }), true)));
    if (!this.over && !this.left && this.t > 1 && !(this.boss?.hp > 0)) {
      if (this.L.endless) { if (!this.cleared) { this.cleared = true; this.ev('wave', { n: this.wave }); } } else this.finish();
    }
  }

  finish() {
    if (this.over) return;
    if (this.chain) this.endChain();
    const all = !this.left, bonus = all && !this.L.endless ? Math.ceil(this.time) * 10 : 0;
    this.score += bonus;
    const pass = this.homeN >= this.L.need;
    this.over = { pass, all, bonus, homeN: this.homeN, total: this.total, best: this.best, score: this.score, paws: pass ? 1 + (all ? 1 : 0) + (this.score >= this.gold ? 1 : 0) : 0 };
    this.dogs.forEach(d => d.laser.on = false);
    this.ev('over', this.over);
  }
  /** endless only: next group of cats joins the same arena */
  nextWave() {
    this.wave++; this.cleared = false;
    this.cats = []; this.boxes.forEach(b => b.cat = null); this.roombas.forEach(b => b.cat = null); this.obst.forEach(o => o.cats = 0);
    this.time += max(2, 22 - this.wave * 1.5);
    this.spawn(endlessWave(this.wave));
  }

  // ---------------------------------------------------------------- dogs
  stepDog(d, inp, dt) {
    const S = 8.6 * d.D.speed * this.mods.speed, l = d.laser;
    d.barkCd -= dt; d.barkT += dt; d.tuna = max(0, d.tuna - dt);
    let mx = inp.x || 0, mz = inp.z || 0; const m = hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
    if (d.stun > 0) { d.stun -= dt; mx = mz = 0; }
    const aiming = inp.ax != null, stick = hypot(inp.rx || 0, inp.rz || 0) > .25;
    const want = (inp.laser || stick) && !d.stun && !this.over;
    if (d.flat && d.batt > .25) d.flat = false;
    if (want && !d.flat) {
      if (!l.on) { l.on = true; l.t = 0; l.x = d.x + sin(d.yaw) * 2.6; l.z = d.z + cos(d.yaw) * 2.6; this.ev('laseron', { d: d.i }); }
      l.t += dt;
      if (aiming) { const dx = inp.ax - l.x, dz = inp.az - l.z, q = hypot(dx, dz), s = min(q, 19 * dt); if (q > .01) { l.x += dx / q * s; l.z += dz / q * s; } }
      else if (stick) { l.x += inp.rx * 13 * dt; l.z += inp.rz * 13 * dt; }
      else { l.x += mx * 11.5 * dt; l.z += mz * 11.5 * dt; mx = mz = 0; }
      const dx = l.x - d.x, dz = l.z - d.z, q = hypot(dx, dz); if (q > 14) { l.x = d.x + dx / q * 14; l.z = d.z + dz / q * 14; }
      const e = this.edge(l.x, l.z); if (e > .97) { l.x *= .97 / e; l.z *= .97 / e; }
      d.batt -= dt / (3.8 * d.D.batt * this.mods.batt);
      if (d.batt <= 0) { d.batt = 0; d.flat = true; l.on = false; this.ev('flat', { d: d.i }); }
    } else {
      if (l.on) { l.on = false; this.ev('laseroff', { d: d.i }); }
      d.batt = min(1, d.batt + dt / 7.5 * this.mods.charge);
    }
    const pond = this.inPond(d.x, d.z), ice = this.onIce(d.x, d.z);
    if (pond && !d.wet) this.ev('dogsplash', { x: d.x, z: d.z });
    d.wet = !!pond;
    const sp = S * (pond ? .55 : 1), acc = ice ? 9 : 48;
    const ddx = mx * sp - d.vx, ddz = mz * sp - d.vz, q = hypot(ddx, ddz), k = q > acc * dt ? acc * dt / q : 1;
    d.vx += ddx * k; d.vz += ddz * k; d.x += d.vx * dt; d.z += d.vz * dt; d.sp = hypot(d.vx, d.vz);
    if (hypot(mx, mz) > .1) d.yaw = turn(d.yaw, atan2(mx, mz), dt * 13);
    else if (l.on) d.yaw = turn(d.yaw, atan2(l.x - d.x, l.z - d.z), dt * 9);
    for (const o of this.obst) if (o.solid !== false && !(o.down > 0)) this.push(d, o.x, o.z, o.r + .5);
    this.push(d, this.goal.x, this.goal.z, GOAL_R + .35);
    const e = this.edge(d.x, d.z); if (e > .985) { d.x *= .985 / e; d.z *= .985 / e; }
    if (inp.bark && d.barkCd <= 0 && !d.stun && !this.over) this.bark(d);
    for (const p of this.picks) if (!p.got && hypot(p.x - d.x, p.z - d.z) < 1.7) this.collect(p, d);
  }
  push(o, x, z, r) {
    const dx = o.x - x, dz = o.z - z, q = hypot(dx, dz); if (q >= r) return false;
    const n = q || 1; o.x = x + dx / n * r; o.z = z + dz / n * r;
    const v = (o.vx * dx + o.vz * dz) / n; if (v < 0) { o.vx -= dx / n * v; o.vz -= dz / n * v; }
    return true;
  }

  bark(d) {
    d.barkCd = .5; d.barkT = 0;
    const R = 7 * d.D.bark * this.mods.bark; let hit = 0;
    this.ev('bark', { d: d.i, x: d.x, z: d.z, r: R });
    for (const c of this.cats) {
      const dx = c.x - d.x, dz = c.z - d.z, q = hypot(dx, dz) || .01; if (q > R || c.state === 'home' || c.state === 'hop' || c.state === 'vac') continue;
      const s = 1 - q / R, nx = dx / q, nz = dz / q; hit++;
      if (c.state === 'nap') { c.state = 'free'; c.cd = 5; this.ev('wake', { x: c.x, z: c.z }); }
      if (c.state === 'tree') { this.untree(c, nx, nz); continue; }
      if (c.state === 'box' || c.state === 'ride') { this.unseat(c); this.launch(c, nx * 5, nz * 5, 5); c.cd = 4; continue; }
      if (c.state !== 'free') continue;
      if (c.T.contrary && q > 2.6) { if (!c.sulk) this.ev('sulk', { x: c.x, z: c.z }); c.sulk = 2.6; continue; }
      if (c.type === 'chonk') { if (s > .3) { c.state = 'roll'; c.st = 0; c.hits = 0; c.vx = nx * (7 + 9 * s); c.vz = nz * (7 + 9 * s); this.ev('roll', { x: c.x, z: c.z, id: c.id }); } continue; }
      if (c.T.blink) {
        for (let i = 0; i < 12; i++) {
          const a = atan2(nx, nz) + (this.r() - .5) * (.6 + i * .25), D = 4 + this.r() * 2, x = c.x + sin(a) * D, z = c.z + cos(a) * D;
          if (this.edge(x, z) < .93 && !this.inPond(x, z) && !this.obst.some(o => hypot(o.x - x, o.z - z) < o.r + .4)) { this.ev('blink', { x: c.x, z: c.z, x2: x, z2: z }); c.x = x; c.z = z; c.vx = c.vz = 0; c.panic = .5; break; }
        }
        continue;
      }
      if (this.grav < .7) { this.launch(c, nx * (3 + 5 * s), nz * (3 + 5 * s), 2.6 + 2.4 * s); c.panic = .5; continue; }
      c.panic = (.45 + 1.1 * s) * this.mods.calm; c.px = nx; c.pz = nz; c.vx += nx * 9 * s; c.vz += nz * 9 * s;
    }
    const b = this.boss;
    if (b && b.hp > 0 && hypot(b.x - d.x, b.z - d.z) < 5.6) {
      if (b.mode === 'inhale') this.hurtBoss(b); else this.ev('clank', { x: b.x, z: b.z });
    }
    if (hit) d.batt = min(1, d.batt + .02 * hit);
  }

  collect(p, d) {
    p.got = true; this.ev('pick', { kind: p.kind, x: p.x, z: p.z, d: d.i }); this.score += 50;
    const k = this.mods.luck > 1 ? 1.4 : 1;
    if (p.kind === 'tuna') { d.tuna = 7 * k; this.ev('tuna'); }
    if (p.kind === 'clock') this.time += 15;
    if (p.kind === 'nip') {
      this.ev('nip', { x: p.x, z: p.z });
      for (const c of this.cats) if (hypot(c.x - d.x, c.z - d.z) < 15 && c.state !== 'home') { c.nip = 7 * k; c.sulk = 0; if (c.state === 'nap') c.state = 'free'; if (c.state === 'tree') this.untree(c, 0, 1); }
    }
  }

  // ---------------------------------------------------------------- props that live
  stepThings(dt) {
    const g = this.goal;
    for (const o of this.obst) if (o.kind === 'xmas') {
      if (o.down > 0 && (o.down -= dt) <= 0) this.ev('treeup', { x: o.x, z: o.z });
      if (o.cats >= 3 && !(o.down > 0)) {
        o.down = 9; o.cats = 0; this.ev('topple', { x: o.x, z: o.z }); this.score += 250;
        for (const c of this.cats) if (c.state === 'tree' && c.tree === o) { const a = this.r() * 6.3; this.launch(c, cos(a) * 6, sin(a) * 6, 5); c.cd = 12; }
      }
    }
    for (const b of this.boxes) {
      const f = this.onIce(b.x, b.z) ? .6 : 4; b.vx -= b.vx * min(1, f * dt); b.vz -= b.vz * min(1, f * dt); b.x += b.vx * dt; b.z += b.vz * dt;
      for (const d of this.dogs) if (hypot(b.x - d.x, b.z - d.z) < b.r + .75) {
        const dx = b.x - d.x, dz = b.z - d.z, q = hypot(dx, dz) || 1, s = max(d.sp, 2.5); b.x = d.x + dx / q * (b.r + .75); b.z = d.z + dz / q * (b.r + .75); b.vx = dx / q * s * 1.05; b.vz = dz / q * s * 1.05;
        if (!b.pushT) this.ev('push', { x: b.x, z: b.z }); b.pushT = .4;
      }
      b.pushT = max(0, (b.pushT || 0) - dt);
      for (const o of this.obst) if (o.solid !== false) this.push(b, o.x, o.z, o.r + b.r * .8);
      for (const p of this.ponds) this.push(b, p.x, p.z, p.r + .3);
      const e = this.edge(b.x, b.z); if (e > .93) { b.x *= .93 / e; b.z *= .93 / e; b.vx *= -.4; b.vz *= -.4; }
      if (hypot(b.x - g.x, b.z - g.z) < GOAL_R + 1.5) {
        if (b.cat) { const c = b.cat; this.unseat(c); this.hop(c); this.score += 200; this.ev('express', { x: b.x, z: b.z, pts: 200 }); }
        this.push(b, g.x, g.z, GOAL_R + .9);
      }
      if (b.cat) { b.cat.x = b.x; b.cat.z = b.z; }
    }
    for (const c of this.cukes) c.cd -= dt;
    for (const b of this.beams) { b.x = b.x0 + sin(this.t * .13 + b.p) * 4; b.z = b.z0 + cos(this.t * .1 + b.p) * 2; }
    for (const b of this.roombas) {
      const e = this.edge(b.x, b.z), nx = b.x + sin(b.a) * 2.7 * dt, nz = b.z + cos(b.a) * 2.7 * dt;
      const near = hypot(b.x - g.x, b.z - g.z);
      const hit = this.obst.some(o => hypot(o.x - nx, o.z - nz) < o.r + b.r) || this.dogs.some(d => hypot(d.x - nx, d.z - nz) < b.r + .6) || hypot(g.x - nx, g.z - nz) < GOAL_R + b.r;
      if (b.cat && near < GOAL_R + b.r + 1.2) { const c = b.cat; this.unseat(c); this.hop(c); this.score += 200; this.ev('chauffeur', { x: b.x, z: b.z, pts: 200 }); }
      b.cd = max(0, (b.cd || 0) - dt);
      if (!b.cd && (hit || this.edge(nx, nz) > .94)) { b.cd = .5; b.a = (e > .8 ? atan2(-b.x, -b.z) : b.a + PI) + (this.r() - .5) * 2; this.ev('bonk', { x: b.x, z: b.z }); if (e > .94) { b.x *= .93 / e; b.z *= .93 / e; } }
      else { b.x = nx; b.z = nz; for (const o of this.obst) if (hypot(o.x - b.x, o.z - b.z) < o.r + b.r - .1) { const q = hypot(o.x - b.x, o.z - b.z) || 1; b.x = o.x + (b.x - o.x) / q * (o.r + b.r - .1); b.z = o.z + (b.z - o.z) / q * (o.r + b.r - .1); } }
      if (b.cat) { b.cat.x = b.x; b.cat.z = b.z; b.cat.yaw = turn(b.cat.yaw, b.a, dt * 4); }
    }
    if (this.L.pickups && !this.over && (this.pickT -= dt) <= 0) {
      this.pickT = 17 / this.mods.luck; const s = this.spot(1, 5);
      if (this.picks.filter(p => !p.got).length < 3) { this.picks.push({ kind: this.L.pickups[this.pickI++ % this.L.pickups.length], ...s, got: false }); this.ev('spawnpick', s); }
    }
    if (this.zoomAt && this.t > this.zoomAt && !this.over) {
      this.zoomAt += 38; this.ev('zoomies');
      for (const c of this.cats) if (c.state === 'free' || c.state === 'nap') { c.state = 'free'; c.zoom = 3.2 + this.r(); }
    }
    if (this.goldAt && this.t > this.goldAt && !this.over) { this.goldAt = this.L.endless ? this.t + 45 : 0; const c = this.addCat('gold', this.spot(1, 9)); this.ev('gold', { x: c.x, z: c.z }); }
  }

  stepBoss(b, dt) {
    b.t += dt; if (b.hp <= 0) return;
    if (b.mode === 'wake') { if (b.t > 4) { b.mode = 'chase'; b.t = 0; this.ev('bosswake', { x: b.x, z: b.z }); } return; }
    if (b.mode === 'stun') { if (b.t > 4.5) { b.mode = 'chase'; b.t = 0; } return; }
    const prey = this.cats.filter(c => c.state === 'free' && hypot(c.x - this.goal.x, c.z - this.goal.z) > 5).sort((p, q) => hypot(p.x - b.x, p.z - b.z) - hypot(q.x - b.x, q.z - b.z))[0] || (this.homeN ? { x: this.goal.x, z: this.goal.z } : this.dogs[0]);
    const a = atan2(prey.x - b.x, prey.z - b.z);
    if (b.mode === 'chase') {
      b.yaw = turn(b.yaw, a, dt * 1.6); const s = 3.1 + (3 - b.hp) * .5; b.x += sin(b.yaw) * s * dt; b.z += cos(b.yaw) * s * dt;
      if (b.t > 4.5 && hypot(prey.x - b.x, prey.z - b.z) < 9) { b.mode = 'inhale'; b.t = 0; this.ev('inhale', { x: b.x, z: b.z }); }
    } else if (b.mode === 'inhale') {
      b.yaw = turn(b.yaw, a, dt * .7);
      for (const c of this.cats) if (c.state === 'free' || c.state === 'nap' || c.state === 'roll') {
        const dx = c.x - b.x, dz = c.z - b.z, q = hypot(dx, dz), f = (dx * sin(b.yaw) + dz * cos(b.yaw)) / (q || 1);
        if (q < 10 && f > .55) { if (c.state === 'nap') c.state = 'free'; const k = (c.type === 'chonk' ? 16 : 34) * (1.15 - q / 10); c.vx -= dx / q * k * dt; c.vz -= dz / q * k * dt; c.sucked = .2; }
        if (q < 2.5) { c.state = 'vac'; b.belly.push(c); this.ev('suck', { x: c.x, z: c.z }); }
      }
      // no loose prey left? he raids The Box
      const gx = this.goal.x - b.x, gz = this.goal.z - b.z, gq = hypot(gx, gz);
      if (gq < 10 && (gx * sin(b.yaw) + gz * cos(b.yaw)) / gq > .8 && (b.raid = (b.raid || 0) + dt) > .8) {
        b.raid = 0; const c = this.cats.find(c => c.state === 'home' && c.type !== 'gold');
        if (c) { this.evict(c); this.launch(c, -gx / gq * 5, -gz / gq * 5, 7); c.y = 1.5; c.noGoal = 1.5; this.ev('escape', { x: this.goal.x, z: this.goal.z }); }
      }
      if (b.t > 3.6) { b.mode = 'chase'; b.t = 0; this.ev('exhale'); }
    }
    this.push(b, this.goal.x, this.goal.z, 6);
    for (const o of this.obst) this.push(b, o.x, o.z, o.r + 1.4);
    const e = this.edge(b.x, b.z); if (e > .88) { b.x *= .88 / e; b.z *= .88 / e; }
    for (const d of this.dogs) this.push(d, b.x, b.z, 2.3);
  }
  hurtBoss(b) {
    b.hp--; b.mode = 'stun'; b.t = 0; this.score += 500; this.ev(b.hp ? 'bosshit' : 'bossdead', { x: b.x, z: b.z, hp: b.hp });
    b.belly.forEach((c, i) => { const a = i / b.belly.length * 6.28 + this.r(); c.x = b.x; c.z = b.z; this.launch(c, sin(a) * 7, cos(a) * 7, 8); c.y = 3; });
    b.belly = [];
  }

  stepPaw(p, dt) {
    if (this.over) { p.mode = 'idle'; return; }
    p.t += dt;
    const rate = lerp(6.5, 3.6, min(1, this.t / 150));
    if (p.mode === 'idle' && p.t > rate) {
      const f = this.cats.filter(c => c.state === 'free' && hypot(c.x - this.goal.x, c.z - this.goal.z) > 6), t = this.r() < .45 || !f.length ? this.dogs[Math.floor(this.r() * this.dogs.length)] : f[Math.floor(this.r() * f.length)];
      p.x = t.x + t.vx * .6; p.z = t.z + t.vz * .6; this.push(p, this.goal.x, this.goal.z, 6.8); p.vx = p.vz = 0;
      const e = this.edge(p.x, p.z); if (e > .9) { p.x *= .9 / e; p.z *= .9 / e; }
      p.mode = 'tele'; p.t = 0; this.ev('tele', { x: p.x, z: p.z });
    } else if (p.mode === 'tele' && p.t > 1.7) {
      p.mode = 'hold'; p.t = 0; p.n++; this.ev('slam', { x: p.x, z: p.z });
      for (const c of this.cats) { const dx = c.x - p.x, dz = c.z - p.z, q = hypot(dx, dz) || .1; if (q < 6 && (c.state === 'free' || c.state === 'nap' || c.state === 'roll')) this.launch(c, dx / q * (9 - q), dz / q * (9 - q), 6.5 - q * .5); }
      for (const d of this.dogs) if (hypot(d.x - p.x, d.z - p.z) < 3.2) { d.stun = 1.6; this.ev('squash', { d: d.i, x: d.x, z: d.z }); }
    } else if (p.mode === 'hold' && p.t > 1.1) { p.mode = 'idle'; p.t = 0; }
  }

  // ---------------------------------------------------------------- cats
  launch(c, vx, vz, vy) { c.state = 'air'; c.st = 0; c.vx = vx; c.vz = vz; c.vy = vy; c.spin = (this.r() - .5) * 14; this.ev('launch', { x: c.x, z: c.z, type: c.type }); }
  unseat(c) { for (const b of [...this.boxes, ...this.roombas]) if (b.cat === c) b.cat = null; c.state = 'free'; }
  untree(c, nx, nz) { if (c.tree) c.tree.cats = max(0, c.tree.cats - 1); c.tree = null; c.cd = 6; this.launch(c, nx * 5, nz * 5, 2.5); }
  hop(c) {
    c.state = 'hop'; c.st = 0; c.hx = c.x; c.hz = c.z; c.hy = c.y; c.fear = c.panic = c.zoom = c.nip = 0;
    if (c.noGoal > 0) c.noGoal = 0;
  }
  bank(c) {
    c.state = 'home'; c.st = 0; c.y = 0; c.vx = c.vz = 0; c.slot = this.homeN + (c.type === 'gold' ? .5 : 0);
    if (c.type !== 'gold') this.homeN++;
    this.chain++; this.chainT = 2.8 + this.mods.chain; this.best = max(this.best, this.chain);
    const pts = Math.round(100 * this.chain * c.T.pts); this.score += pts;
    if (this.L.endless) this.time += c.type === 'gold' ? 10 : max(.12, 1.4 - this.wave * .1) + min(.6, this.chain * .05) * max(.2, 1 - this.wave * .05);
    this.dogs.forEach(d => { d.batt = min(1, d.batt + .06); if (d.batt > .3) d.flat = false; });
    this.ev('bank', { x: this.goal.x, z: this.goal.z, id: c.id, type: c.type, chain: this.chain, pts, left: this.left, name: c.name });
    if (this.left === 1 && !this.over) this.ev('last');
  }
  evict(c) { this.homeN--; for (const o of this.cats) if (o.state === 'home' && o.slot > c.slot) o.slot--; }
  endChain() { if (this.chain > 1) this.ev('chain', { n: this.chain }); this.chain = 0; }

  stepCat(c, dt) {
    const T = c.T, g = this.goal, r = this.r;
    c.st += dt; c.cd = max(0, c.cd - dt); c.noGoal = max(0, c.noGoal - dt); c.sulk = max(0, c.sulk - dt); c.sucked = max(0, (c.sucked || 0) - dt);
    switch (c.state) {
      case 'vac': return;
      case 'home':
        c.x = g.x; c.z = g.z;
        if (c.escapes && c.st > 9 && !this.over && this.left > 0) {
          c.escapes--; this.evict(c); const a = atan2(this.L.start[0] - g.x, this.L.start[1] - g.z) + (r() - .5) * 2.5;
          this.launch(c, sin(a) * 7, cos(a) * 7, 8.5 * Math.sqrt(this.grav)); c.y = 1.5; c.noGoal = 5; this.ev('escape', { x: g.x, z: g.z });
        }
        return;
      case 'hop': {
        const k = min(1, c.st / .5); c.x = lerp(c.hx, g.x, k); c.z = lerp(c.hz, g.z, k); c.y = lerp(c.hy, 1.2, k) + sin(k * PI) * 2.6; c.yaw = atan2(g.x - c.hx, g.z - c.hz);
        if (k >= 1) this.bank(c); return;
      }
      case 'air': {
        c.vy -= 22 * this.grav * dt; c.y += c.vy * dt; c.x += c.vx * dt; c.z += c.vz * dt; const dx = g.x - c.x, dz = g.z - c.z;
        if (c.vy < 0 && c.y < 3 && !c.noGoal && hypot(dx, dz) < GOAL_R + .3) { this.hop(c); this.ev('dunk', { x: g.x, z: g.z }); this.score += 150; return; }
        const e = this.edge(c.x, c.z); if (e > .96) { c.x *= .96 / e; c.z *= .96 / e; c.vx *= -.5; c.vz *= -.5; }
        if (c.y <= 0) { c.y = 0; c.vy = 0; c.state = 'free'; c.st = 0; c.vx *= .3; c.vz *= .3; this.ev('land', { x: c.x, z: c.z }); }
        return;
      }
      case 'roll': {
        const sp = hypot(c.vx, c.vz), f = this.onIce(c.x, c.z) ? .15 : 1.15; c.vx -= c.vx * f * dt; c.vz -= c.vz * f * dt; c.x += c.vx * dt; c.z += c.vz * dt;
        const dx = g.x - c.x, dz = g.z - c.z, q = hypot(dx, dz); if (q < GOAL_R + 1.2) { this.hop(c); return; }
        if (q < 7 * this.mods.pull && sp > 2) { c.vx += dx / q * 16 * dt; c.vz += dz / q * 16 * dt; }
        for (const o of this.cats) if (o !== c && o.state === 'free' && hypot(o.x - c.x, o.z - c.z) < 1.25) {
          const n = hypot(o.x - c.x, o.z - c.z) || 1; c.hits++; this.score += 25;
          this.launch(o, c.vx * .75 + (o.x - c.x) / n * 2.5, c.vz * .75 + (o.z - c.z) / n * 2.5, 4.2 * Math.sqrt(this.grav)); this.ev(c.hits === 4 ? 'strike' : 'pin', { x: o.x, z: o.z, n: c.hits });
        }
        for (const o of this.obst) if (o.solid !== false && this.bounce(c, o.x, o.z, o.r + .7)) this.ev('bonk', { x: c.x, z: c.z });
        this.bounds(c, .5); this.pondCheck(c);
        if (hypot(c.vx, c.vz) < 1.6) { c.state = 'free'; c.act = 'sit'; c.actT = 2; } return;
      }
      case 'nap': {
        const b = this.beams.find(b => hypot(b.x - c.x, b.z - c.z) < b.r + .8);
        if (this.dogs.some(d => hypot(d.x - c.x, d.z - c.z) < 1.3 && d.sp > 4) || c.nip > 0 || (c.st > 6 && !b)) { c.state = 'free'; c.cd = 4; this.ev('wake', { x: c.x, z: c.z }); }
        return;
      }
      case 'tree':
        c.y = lerp(c.y, c.tree?.kind === 'xmas' ? 1.6 + (c.id % 3) * 1.1 : 2.7, dt * 6);
        if (c.st > 13 || this.lure(c)) this.untree(c, r() - .5, 1); return;
      case 'box': case 'ride':
        c.nip = max(0, c.nip - dt);
        if (this.lure(c) || (c.state === 'ride' && c.st > 14)) { this.unseat(c); c.cd = 5; } return;
    }

    // ---- free roaming: gather urges, then steer
    let ax = 0, az = 0, want = 0;
    const urge = (dx, dz, w, s) => { const n = hypot(dx, dz); if (n < .001) return; ax += dx / n * w; az += dz / n * w; if (s > want) want = s; };
    c.panic = max(0, c.panic - dt); c.zoom = max(0, c.zoom - dt); c.nip = max(0, c.nip - dt);

    const L = this.lure(c); c.laser = L ? min(1, c.laser + dt * 5) : max(0, c.laser - dt * 1.5);
    const tuna = this.dogs.find(d => d.tuna > 0 && hypot(d.x - c.x, d.z - c.z) < 15 * this.mods.luck);
    const calm = tuna || c.nip > 0, dg = hypot(g.x - c.x, g.z - c.z), pull = 5.6 * this.mods.pull;

    if (c.sulk > 0 && !calm) { c.vx *= .8; c.vz *= .8; c.act = 'sulk'; c.fear = 0; this.integrate(c, 0, 0, 0, dt); return; }

    if (L) {
      const dx = L.x - c.x, dz = L.z - c.z, q = hypot(dx, dz);
      urge(dx, dz, 3, q < .8 ? 1 : T.run * 1.12);
      if (q < .75 && !c.cd) { c.cd = .7; c.vy = 3.6; this.ev('pounce', { x: c.x, z: c.z }); }
    }
    if (tuna) { const dx = tuna.x - c.x, dz = tuna.z - c.z, q = hypot(dx, dz); if (q > 1.7) urge(dx, dz, 3, min(max(T.run, 4), 2 + q * 1.6)); }

    let fear = 0;
    if (!calm) for (const d of this.dogs) {
      const dx = c.x - d.x, dz = c.z - d.z, q = hypot(dx, dz), R = T.fearR;
      if (T.contrary && q > R && q < 11) {   // reverse psychology: leave her alone and she follows
        const closing = (d.vx * dx + d.vz * dz) / q; if (closing < 3 && q > 3.1) urge(-dx, -dz, 1.6, min(T.run, 1.5 + (q - 2.6) * 1.5)); continue;
      }
      if (q < R) {
        const k = (1 - q / R) * (.6 + .4 * min(1, d.sp / 6)); fear = max(fear, k);
        const a = T.dodge && d.sp > 3 ? c.side * .75 : 0, ca = cos(a), sa = sin(a), w = (1 + 3 * k) * (L ? .3 : 1);
        urge(dx * ca - dz * sa, dx * sa + dz * ca, w, lerp(T.walk * 1.3, T.run, min(1, k * 2.3)));
      }
    }
    if (T.dodge && r() < dt * .7) c.side *= -1;
    c.fear = fear;
    if (c.panic > 0 && !calm) { urge(c.px || 0, c.pz || 0, 2.4, T.run * 1.3); if (r() < dt * 1.5 && !c.cd) this.tryTree(c); }
    if (T.zoomy && !c.zoom && r() < dt * .11 && !L && !calm && dg > pull) c.zoom = .9;
    if (c.zoom > 0 && !calm) { if (r() < dt * 3.2 || !c.zx) { const a = r() * 6.3; c.zx = sin(a); c.zz = cos(a); } urge(c.zx, c.zz, 2.2, T.run * 1.35); }

    // company: a reluctant flock. Moving together makes clowders possible.
    let cx = 0, cz = 0, vx = 0, vz = 0, n = 0, queen = null;
    for (const o of this.cats) if (o !== c && o.state === 'free') {
      const dx = o.x - c.x, dz = o.z - c.z, q = dx * dx + dz * dz;
      if (q < 25) { cx += dx; cz += dz; vx += o.vx; vz += o.vz; n++; }
      if (o.T.lead && !T.lead && q < 90 && (!queen || q < queen.q)) queen = { o, q };
    }
    if (c.nip > 0) { if (n) urge(cx / n, cz / n, .8, T.walk * 1.6); const d = this.dogs[0]; if (hypot(d.x - c.x, d.z - c.z) > 2.4) urge(d.x - c.x, d.z - c.z, 1.5, 4.6); }
    else if (n && want > T.walk) { const s = T.social; urge(cx / n, cz / n, .55 * s * min(1, hypot(cx, cz) / n / 2), 0); urge(vx / n, vz / n, .6 * s * min(1, hypot(vx, vz) / n / 4), 0); }
    if (queen && !T.contrary && queen.q > 4 && !L) urge(queen.o.x - c.x, queen.o.z - c.z, fear > .3 ? .8 : 1.5, min(T.run, max(queen.o.sp * 1.15, 2.2)));

    if (dg < pull && !c.noGoal) { const k = 1 - dg / pull; urge(g.x - c.x, g.z - c.z, 1.1 + 3.6 * k, max(2.8, want * .9, hypot(g.vx, g.vz) + 2)); if (dg < GOAL_R + .95) { this.hop(c); return; } }

    // idle whims
    if (want < .3) {
      const x = this.obst.find(o => o.kind === 'xmas' && !(o.down > 0) && hypot(o.x - c.x, o.z - c.z) < 7);
      const bx = !c.cd && this.boxes.find(b => !b.cat && hypot(b.x - c.x, b.z - c.z) < 4.5 && hypot(b.vx, b.vz) < 1);
      const bm = !c.cd && this.beams.find(b => hypot(b.x - c.x, b.z - c.z) < b.r + 3);
      if (x && !c.cd && c.type !== 'chonk') { urge(x.x - c.x, x.z - c.z, 1, T.walk * 1.8); if (hypot(x.x - c.x, x.z - c.z) < x.r + 1) this.climb(c, x); }
      else if (bx && c.type !== 'chonk') urge(bx.x - c.x, bx.z - c.z, 1, T.walk * 1.5);
      else if (bm) { const q = hypot(bm.x - c.x, bm.z - c.z); if (q > bm.r * .7) urge(bm.x - c.x, bm.z - c.z, 1, T.walk * 1.3); else if (c.st > 1.2) { c.state = 'nap'; c.st = 0; c.vx = c.vz = 0; this.ev('nap', { x: c.x, z: c.z }); return; } }
      else {
        if ((c.actT -= dt) <= 0) {
          const k = r(); c.act = k < .5 ? 'walk' : k < .7 ? 'sit' : k < .86 ? 'loaf' : 'groom'; c.actT = c.act === 'walk' ? 1 + r() * 2.5 : 2 + r() * 4;
          const a = r() * 6.3; c.wx = sin(a) - c.x / this.L.rx * .8; c.wz = cos(a) - c.z / this.L.rz * .8; if (r() < .2) this.ev('mew', { x: c.x, z: c.z, type: c.type });
        }
        if (c.act === 'walk') urge(c.wx, c.wz, 1, T.walk);
      }
    } else c.act = 'walk', c.actT = .4 + r() * .4;

    // cardboard gravity
    if (!c.cd && c.type !== 'chonk') for (const b of this.boxes) if (!b.cat && want < 4 && !c.panic && hypot(b.x - c.x, b.z - c.z) < 1.15) { b.cat = c; c.state = 'box'; c.st = 0; c.vx = c.vz = 0; this.ev('boxed', { x: b.x, z: b.z }); return; }
    if (!c.cd && want < 5 && !c.panic) for (const b of this.roombas) if (!b.cat && hypot(b.x - c.x, b.z - c.z) < 1.25) { b.cat = c; c.state = 'ride'; c.st = 0; c.vx = c.vz = 0; this.ev('roomba', { x: b.x, z: b.z }); return; }
    for (const k of this.cukes) if (k.cd <= 0 && hypot(k.x - c.x, k.z - c.z) < 1.35) {
      k.cd = 2.2; const a = atan2(c.x - k.x, c.z - k.z) + (r() - .5); this.ev('cuke', { x: k.x, z: k.z });
      for (const o of this.cats) if (o.state === 'free' && hypot(o.x - k.x, o.z - k.z) < 3) { const b = o === c ? a : atan2(o.x - k.x, o.z - k.z); this.launch(o, sin(b) * 6.5, cos(b) * 6.5, o === c ? 10 : 6); }
      return;
    }

    let q = hypot(ax, az); if (q > .001) { ax /= q; az /= q; } else want = 0;
    // steer round things rather than into them
    if (want) for (const o of [...this.obst, ...this.ponds]) {
      if (o.solid === false || o.down > 0 || (o.kind === 'xmas' && !fear && !c.panic && !L)) continue;
      const dx = o.x - c.x, dz = o.z - c.z, d = hypot(dx, dz), R = o.r + (o.kind ? 1.2 : 1.7), f = (dx * ax + dz * az) / (d || 1);
      if (d < R && f > 0) { const s = Math.sign(dx * az - dz * ax) || 1, k = (R - d) / (R - o.r + .01) * f; ax += (-dz / d * s * 1.6 - dx / d) * k; az += (dx / d * s * 1.6 - dz / d) * k; }
    }
    // slide along the hedge, never into it
    const e = this.edge(c.x, c.z);
    if (e > .84 && want) {
      let nx = c.x / this.L.rx ** 2, nz = c.z / this.L.rz ** 2; const m = hypot(nx, nz); nx /= m; nz /= m; const o = ax * nx + az * nz, k = min(1, (e - .84) / .1);
      if (o > -.2) { ax -= nx * (o + .55) * k; az -= nz * (o + .55) * k; }
    }
    q = hypot(ax, az) || 1; this.integrate(c, ax / q * want, az / q * want, want, dt);
  }

  /** nearest live laser dot this cat cares about */
  lure(c) {
    let best = null, bd = 10.5 * c.T.laser;
    if (c.type === 'siamese' && c.sulk > 0) return null;
    for (const d of this.dogs) if (d.laser.on) { const q = hypot(d.laser.x - c.x, d.laser.z - c.z); if (q < bd) { bd = q; best = d.laser; } }
    return best;
  }
  integrate(c, tx, tz, want, dt) {
    const acc = (this.onIce(c.x, c.z) ? 5 : 34) * (this.grav < .7 ? .5 : 1) * (c.sucked ? .5 : 1), dx = tx - c.vx, dz = tz - c.vz, q = hypot(dx, dz), k = q > acc * dt ? acc * dt / q : 1;
    c.vx += dx * k; c.vz += dz * k; c.x += c.vx * dt; c.z += c.vz * dt; c.sp = hypot(c.vx, c.vz);
    if (c.vy || c.y > 0) { c.vy -= 22 * this.grav * dt; c.y = max(0, c.y + c.vy * dt); if (!c.y) c.vy = 0; }
    if (want > .2) c.yaw = turn(c.yaw, atan2(tx, tz), dt * 11);
    for (const o of this.obst) if (o.solid !== false && !(o.down > 0)) this.push(c, o.x, o.z, o.r + .4 * c.T.size);
    this.bounds(c, .3); this.pondCheck(c);
  }
  bounds(c, m) { const e = this.edge(c.x, c.z), M = 1 - m / 20; if (e > M) { c.x *= M / e; c.z *= M / e; if (c.state === 'roll') { let nx = c.x / this.L.rx ** 2, nz = c.z / this.L.rz ** 2; const q = hypot(nx, nz), v = (c.vx * nx + c.vz * nz) / q; if (v > 0) { c.vx -= nx / q * v * 1.7; c.vz -= nz / q * v * 1.7; } } } }
  bounce(c, x, z, r) { const dx = c.x - x, dz = c.z - z, q = hypot(dx, dz); if (q >= r) return false; const n = q || 1, v = (c.vx * dx + c.vz * dz) / n; c.x = x + dx / n * r; c.z = z + dz / n * r; if (v < 0) { c.vx -= dx / n * v * 1.7; c.vz -= dz / n * v * 1.7; } return v < -2; }
  pondCheck(c) {
    const p = this.inPond(c.x, c.z); if (!p) return; const dx = c.x - p.x, dz = c.z - p.z, q = hypot(dx, dz) || 1;
    this.ev('splash', { x: c.x, z: c.z }); this.launch(c, dx / q * 6, dz / q * 6, 9); c.panic = .6; c.px = dx / q; c.pz = dz / q; c.x = p.x + dx / q * (p.r - .2); c.z = p.z + dz / q * (p.r - .2);
  }
  tryTree(c) { if (c.type === 'chonk' || c.T.contrary) return; const o = this.obst.find(o => o.climb && o.kind !== 'xmas' && !o.cats && hypot(o.x - c.x, o.z - c.z) < o.r + 2); if (o) this.climb(c, o); }
  climb(c, o) { o.cats++; c.tree = o; c.state = 'tree'; c.st = 0; c.vx = c.vz = 0; const a = o.kind === 'xmas' ? c.id * 2.1 : atan2(c.x - o.x, c.z - o.z), R = o.kind === 'xmas' ? .95 : .35; c.x = o.x + sin(a) * R; c.z = o.z + cos(a) * R; c.yaw = a; this.ev('tree', { x: o.x, z: o.z, kind: o.kind }); }

  separate() {
    const cs = this.cats;
    for (let i = 0; i < cs.length; i++) if (cs[i].state === 'free' || cs[i].state === 'nap') for (let j = i + 1; j < cs.length; j++) if (cs[j].state === 'free' || cs[j].state === 'nap') {
      const a = cs[i], b = cs[j], dx = b.x - a.x, dz = b.z - a.z, R = .55 * (a.T.size + b.T.size), q = hypot(dx, dz);
      if (q < R && q > 0) { const p = (R - q) * .25, m = b.T.size / (a.T.size + b.T.size); a.x -= dx / q * p * m * 2; a.z -= dz / q * p * m * 2; b.x += dx / q * p * (1 - m) * 2; b.z += dz / q * p * (1 - m) * 2; }
    }
  }
}
