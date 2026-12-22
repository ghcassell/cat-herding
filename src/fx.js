// One instanced draw call for every particle in the game.
import * as THREE from 'three';
import { CURVE, canvasTex } from './world.js';

export const S = { puff: 0, heart: 1, star: 2, petal: 3, flake: 4, zed: 5, bang: 6, huh: 7, note: 8, paw: 9, spark: 10, conf: 11, ring: 12, anger: 13, fish: 14, tuft: 15 };
const atlas = () => canvasTex(512, 512, c => {
  const cell = (i, f) => { c.save(); c.translate((i % 4) * 128 + 64, (i >> 2) * 128 + 64); c.fillStyle = c.strokeStyle = '#fff'; c.lineJoin = c.lineCap = 'round'; f(); c.restore(); };
  const rad = (r, a, b) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  const text = (s, z = 100) => { c.font = `900 ${z}px "Titan One", "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 16; c.strokeStyle = 'rgba(40,20,60,.9)'; c.strokeText(s, 0, 4); c.fillText(s, 0, 4); };
  cell(0, () => { for (const [x, y, r] of [[0, 0, 44], [-20, 8, 30], [20, 6, 32], [2, -18, 32]]) { c.fillStyle = (() => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(.6, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); return g; })(); c.fillRect(-64, -64, 128, 128); } });
  cell(1, () => { c.beginPath(); c.moveTo(0, 42); c.bezierCurveTo(-70, -6, -38, -58, 0, -22); c.bezierCurveTo(38, -58, 70, -6, 0, 42); c.fill(); });
  cell(2, () => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i & 1 ? 24 : 54; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.lineWidth = 8; c.stroke(); c.fill(); });
  cell(3, () => { c.beginPath(); c.moveTo(0, 46); c.bezierCurveTo(-46, 14, -34, -40, -8, -44); c.lineTo(0, -32); c.lineTo(8, -44); c.bezierCurveTo(34, -40, 46, 14, 0, 46); c.fill(); });
  cell(4, () => { c.fillStyle = rad(46, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)'); c.fillRect(-64, -64, 128, 128); });
  cell(5, () => text('Z')); cell(6, () => text('!', 112)); cell(7, () => text('?', 108));
  cell(8, () => { c.beginPath(); c.ellipse(-14, 32, 20, 15, -.4, 0, 7); c.fill(); c.fillRect(0, -44, 9, 78); c.beginPath(); c.moveTo(4, -46); c.quadraticCurveTo(40, -26, 32, 6); c.quadraticCurveTo(26, -16, 4, -20); c.fill(); });
  cell(9, () => { c.beginPath(); c.ellipse(0, 18, 30, 25, 0, 0, 7); c.fill(); for (const [x, y] of [[-34, -8], [-13, -32], [13, -32], [34, -8]]) { c.beginPath(); c.ellipse(x, y, 11, 15, x * .012, 0, 7); c.fill(); } });
  cell(10, () => { c.fillStyle = rad(56, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)'); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i & 1 ? 12 : 58; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); });
  cell(11, () => c.fillRect(-30, -44, 60, 88));
  cell(12, () => { c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 52, 0, 7); c.stroke(); });
  cell(13, () => { c.lineWidth = 13; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(10, 40); c.quadraticCurveTo(10, 10, 40, 10); c.stroke(); } });
  cell(14, () => { c.beginPath(); c.ellipse(-8, 0, 36, 20, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(20, 0); c.lineTo(54, -24); c.lineTo(54, 24); c.fill(); });
  cell(15, () => { c.lineWidth = 4; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(-6 + i * 1.5, 34); c.quadraticCurveTo(-20 + i * 5, 0, -38 + i * 9.5, -30 + Math.abs(i - 4) * 5); c.stroke(); } });
});

const MAXP = 2600;
export class Fx {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    const mk = (k, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a.array; };
    this.a = mk('iA', 4); this.b = mk('iB', 4); this.c = mk('iC', 4); this.geo = g; g.instanceCount = 0; this.p = []; this.amb = []; this.kind = '';
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, uniforms: { map: { value: atlas() } },
      vertexShader: `attribute vec4 iA,iB,iC; varying vec2 vU; varying vec4 vC; varying float vAdd; void main(){ vec4 mv=viewMatrix*vec4(iA.xyz,1.); mv.xyz-=(viewMatrix*vec4(0.,1.,0.,0.)).xyz*${CURVE}*dot(mv.xz,mv.xz); float c=cos(iB.x),s=sin(iB.x); vec2 q=position.xy*iA.w*vec2(iB.w,1.); mv.xy+=mat2(c,s,-s,c)*q; float i=iB.y; vU=(vec2(mod(i,4.),3.-floor(i/4.))+uv)/4.; vC=iC; vAdd=iB.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec4 vC; varying float vAdd; void main(){ vec4 t=texture2D(map,vU); float a=t.a*vC.a; if(a<.004) discard; gl_FragColor=vec4(t.rgb*vC.rgb*a,a*(1.-vAdd)); if(vAdd<.5) { gl_FragColor.rgb=pow(max(t.rgb,0.),vec3(1.))*vC.rgb*a; } #include <colorspace_fragment>
      }`.replace('} #include', '}\n#include') });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this.col = new THREE.Color();
  }
  /** o: s sprite, x y z, vx vy vz, g gravity, drag, life, a size, b end size, c colour, add, r rot, vr, al alpha, glow */
  emit(o) { if (this.p.length > MAXP - 420) return; const c = this.col.set(o.c || '#fff'), k = o.glow || 1; this.p.push({ s: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: 1, a: .5, b: 0, add: 0, r: 0, vr: 0, al: 1, t: 0, ...o, cr: c.r * k, cg: c.g * k, cb: c.b * k }); }
  burst(n, x, y, z, sp, o, cols) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(), v = sp * (.4 + .6 * Math.random()); this.emit({ x, y, z, vx: Math.cos(a) * v * (1 - u * .5), vy: v * (.35 + u) * (o.up ?? 1), vz: Math.sin(a) * v * (1 - u * .5), r: Math.random() * 6, vr: (Math.random() - .5) * 8, ...o, a: (o.a || .4) * (.6 + Math.random() * .8), life: (o.life || 1) * (.6 + Math.random() * .7), c: cols ? cols[i % cols.length] : o.c }); } }
  dust(x, y, z, n = 5, c = '#e8dcc0', a = .8, sp = 1.8) { this.burst(n, x, y + .1, z, sp, { s: S.puff, a, b: a * 1.7, life: .7, c, al: .55, drag: 3, up: .5 }); }
  confetti(x, y, z, n = 60, sp = 11) { this.burst(n, x, y, z, sp, { s: S.conf, a: .22, b: .2, life: 2.6, g: 9, drag: 1.1, up: 1.5 }, ['#ff5a7a', '#ffd23f', '#4dd0ff', '#7cf08a', '#c58bff', '#ffffff']); }
  ambient(kind, q) {
    this.kind = kind; this.amb = []; const n = Math.floor({ meadow: 60, sakura: 190, snow: 340, night: 70, room: 120, moon: 90 }[kind] * q), R = Math.random; for (let i = 0; i < n; i++) this.amb.push({ x: (R() - .5) * 70, y: R() * 14, z: (R() - .5) * 50, f: R() * 6.28, k: R(), c: new THREE.Color() });
  }
  update(dt, t, focus) {
    const { a, b, c } = this; let n = 0; const put = (x, y, z, s, r, i, add, asp, cr, cg, cb, al) => { const q = n * 4; a[q] = x; a[q + 1] = y; a[q + 2] = z; a[q + 3] = s; b[q] = r; b[q + 1] = i; b[q + 2] = add; b[q + 3] = asp; c[q] = cr; c[q + 1] = cg; c[q + 2] = cb; c[q + 3] = al; n++; };
    const sin = Math.sin, cos = Math.cos, wrap = (v, m, R) => { const w = ((v - m + R) % (2 * R) + 2 * R) % (2 * R); return m - R + w; };
    for (const p of this.amb) {
      const f = p.f, k = p.k;
      if (this.kind === 'snow') { p.y -= dt * (1.1 + k); p.x += dt * (sin(t * .6 + f) * .7 + .5); }
      else if (this.kind === 'sakura') { p.y -= dt * (.7 + k * .7); p.x += dt * (1.1 + sin(t + f) * 1.1); p.z += dt * cos(t * .8 + f) * .5; }
      else if (this.kind === 'night') { p.x += dt * sin(t * .5 + f) * 1.1; p.z += dt * cos(t * .4 + f * 2) * 1.1; p.y += dt * sin(t * .9 + f) * .35; if (p.y > 4) p.y = .4; }
      else { p.x += dt * (.35 + sin(t * .3 + f) * .5); p.y += dt * sin(t * .5 + f) * .3; }
      if (p.y < 0) p.y += 14; if (p.y > 14) p.y = 1;
      const x = wrap(p.x, focus.x, 35), z = wrap(p.z, focus.z, 27), y = p.y;
      if (this.kind === 'snow') put(x, y, z, .10 + k * .13, 0, S.flake, 0, 1, 1, 1, 1, .95);
      else if (this.kind === 'sakura') put(x, y, z, .17 + k * .12, t * (1 + k) + f, S.petal, 0, .55 + .45 * abs1(sin(t * 2 + f)), 1, .62 + k * .22, .74 + k * .14, .95);
      else if (this.kind === 'night') { const g = Math.max(0, sin(t * 1.6 + f * 3)); put(x, y, z, .34, 0, S.flake, 1, 1, 1.3 * g, 1.9 * g, .4 * g, .8); }
      else if (this.kind === 'moon') { const g = .5 + .5 * sin(t * 2 + f * 5); put(x, y, z, .18 + k * .16, t * .3 + f, S.spark, 1, 1, .8 * g, .75 * g, 1.3 * g, .8); }
      else put(x, y, z, .07 + k * .09, 0, S.flake, 1, 1, .9, .75, .45, .55 * (.5 + .5 * sin(t + f)));
    }
    let w = 0; for (const p of this.p) { p.t += dt; if (p.t >= p.life) continue; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .05 && p.g) { p.y = .05; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } p.r += p.vr * dt; this.p[w++] = p; const k = p.t / p.life, al = p.al * Math.min(1, (1 - k) * 3) * Math.min(1, k * 14 + .25); if (n < MAXP) put(p.x, p.y, p.z, p.a + (p.b - p.a) * k, p.r, p.s, p.add, p.s === S.conf ? .25 + .75 * abs1(sin(p.t * 9 + p.r)) : 1, p.cr, p.cg, p.cb, al); }
    this.p.length = w; for (const k of ['iA', 'iB', 'iC']) { const at = this.geo.attributes[k]; at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true; } this.geo.instanceCount = n;
  }
}
const abs1 = Math.abs;
