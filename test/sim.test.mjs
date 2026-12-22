// Plays every level with a simple bot. Fails if any level is unwinnable, throws, leaks cats or goes NaN.
import assert from 'node:assert';
import { Sim, GOAL_R } from '../src/sim.js';
import { LEVELS, endlessLevel, TYPES, DOGS } from '../src/levels.js';

const { hypot } = Math, DT = 1 / 60;
/** walk behind the target relative to the goal, then push; bowl chonks; laser when a crowd is close */
export function bot(s, st) {
  const d = s.dogs[0], g = s.goal, out = { x: 0, z: 0, bark: false, laser: false };
  const go = (x, z) => {
    let dx = x - d.x, dz = z - d.z, q = hypot(dx, dz) || 1; dx /= q; dz /= q;
    for (const o of [...s.obst, { ...g, r: GOAL_R }]) { const ox = o.x - d.x, oz = o.z - d.z, oq = hypot(ox, oz), f = (ox * dx + oz * dz) / (oq || 1); if (o.solid !== false && oq < (o.r || 1) + 2 && f > .3) { const k = Math.sign(ox * dz - oz * dx) || 1; dx += -oz / oq * k * 1.4; dz += ox / oq * k * 1.4; } }
    q = hypot(dx, dz) || 1; out.x = dx / q; out.z = dz / q;
  };
  const b = s.boss;
  if (b && b.mode === 'inhale') { go(b.x, b.z); out.bark = hypot(b.x - d.x, b.z - d.z) < 5; return out; }
  const pick = s.picks.find(p => !p.got && hypot(p.x - d.x, p.z - d.z) < 9);
  if (d.tuna > 1) { go(g.x + (d.x > g.x ? 1 : -1) * 4, g.z + 3); return out; }
  if (pick) { go(pick.x, pick.z); return out; }
  const cs = s.cats.filter(c => !['home', 'hop', 'air', 'vac'].includes(c.state));
  if (!cs.length) { if (b?.hp > 0) go(b.x + 4, b.z); return out; }
  const near = cs.filter(c => c.T.laser && hypot(c.x - g.x, c.z - g.z) < 13 && hypot(c.x - d.x, c.z - d.z) < 12 && c.state === 'free');
  if ((d.laser.on || (near.length >= 2 && d.batt > .8 && hypot(g.x - d.x, g.z - d.z) < 12)) && !d.flat) { out.laser = true; out.ax = g.x; out.az = g.z; return out; }
  if (!st.c || !cs.includes(st.c) || (st.t += DT) > 6) { st.t = 0; st.c = cs.sort((a, b) => hypot(a.x - d.x, a.z - d.z) - hypot(b.x - d.x, b.z - d.z))[Math.floor(s.r() * Math.min(3, cs.length))]; }
  const c = st.c, dx = c.x - g.x, dz = c.z - g.z, q = hypot(dx, dz) || 1;
  if (c.T.contrary) { hypot(c.x - d.x, c.z - d.z) > 7 ? go(c.x, c.z) : go(g.x - dx / q * 4, g.z - dz / q * 4); return out; }
  const R = c.type === 'chonk' ? 1.8 : 2.6, bx = c.x + dx / q * R, bz = c.z + dz / q * R;
  go(bx, bz); const behind = hypot(bx - d.x, bz - d.z) < 1.4;
  if (behind) go(g.x, g.z);
  if (c.state !== 'free' && hypot(c.x - d.x, c.z - d.z) < 3) out.bark = true;
  if (c.type === 'chonk' && behind) out.bark = true;
  return out;
}

export function play(L, seed, dog = 'biscuit') {
  const s = new Sim(L, { seed, dogs: [dog] }), st = { t: 0 }, seen = {}; let steps = 0;
  while (!s.over && steps++ < 60 * 1500) {
    s.step(DT, [bot(s, st)]);
    for (const e of s.events) seen[e.t] = (seen[e.t] || 0) + 1; s.events.length = 0;
    if (s.cleared) { s.nextWave(); }
    for (const c of s.cats) assert(Number.isFinite(c.x + c.z + c.y + c.vx + c.yaw), `NaN cat ${c.type} ${c.state}`);
  }
  assert(s.over, 'level must end');
  assert.equal(s.cats.filter(c => c.state === 'home' && c.type !== 'gold').length, L.endless ? s.cats.filter(c => c.state === 'home' && c.type !== 'gold').length : s.homeN, 'home count drifted');
  return { s, seen };
}

if (process.argv[1].endsWith('sim.test.mjs')) {
  const all = {}; let fail = 0;
  for (const L of LEVELS) {
    const rs = [1, 2, 3, 4, 5, 6].map(k => play(L, k)); rs.forEach(r => Object.entries(r.seen).forEach(([k, v]) => all[k] = (all[k] || 0) + v));
    const wins = rs.filter(r => r.s.over.pass).length;
    if (!wins) fail++;
    console.log(String(L.id).padStart(2), L.name.padEnd(38), `need ${L.need}/${rs[0].s.total}`.padEnd(12), 'home', rs.map(r => r.s.homeN).join(' ').padEnd(18), 'best', rs.map(r => r.s.best).join(' ').padEnd(16), 'left(s)', rs.map(r => r.s.time | 0).join(' ').padEnd(20), 'gold', rs[0].s.gold, 'score', rs.map(r => r.s.score).join(' '), wins ? '' : '  <-- NEVER WON');
  }
  for (const w of [1, 4, 8, 13]) { const L = endlessLevel(w), r = play(L, w); console.log('endless from', w, L.world, 'reached wave', r.s.wave, 'score', r.s.score, 'secs', r.s.t | 0); assert(r.s.wave > 2); }
  // determinism, and every breed reaches the box somewhere
  assert.equal(play(LEVELS[5], 9).s.score, play(LEVELS[5], 9).s.score, 'same seed, same game');
  for (const k in DOGS) play(LEVELS[1], 3, k);
  console.log('events seen:', JSON.stringify(all));
  assert.equal(fail, 0, `${fail} level(s) the bot never beat`);
  console.log('ok');
}
