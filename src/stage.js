// Turns Sim state into pictures: poses creatures, moves props, reacts to events with particles.
import * as THREE from 'three';
import { Creatures, catLook, DOG_LOOK, HAT_FOR, WORLD_HAT, TITAN } from './creature.js';
import { World, Builder, G, LOOK, canvasTex, bend } from './world.js';
import { Fx, S } from './fx.js';
import { Post } from './post.js';

const { hypot, sin, cos, atan2, PI, min, max, abs, random: R } = Math;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, sst = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const ang = d => { d %= 2 * PI; return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d; }, C = h => new THREE.Color(h);
const lam = () => new THREE.MeshLambertMaterial({ vertexColors: true });

const cardTex = big => canvasTex(512, 256, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d9a869'); g.addColorStop(1, '#bf8a4c'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = .10; for (let i = 0; i < w; i += 7) { c.fillStyle = i % 14 ? '#fff' : '#7a4a1c'; c.fillRect(i, 0, 3, h); } c.globalAlpha = 1;
  c.fillStyle = 'rgba(214,190,150,.75)'; c.fillRect(w / 2 - 34, 0, 68, big ? 60 : 90); c.fillStyle = c.strokeStyle = '#4a2c14'; c.lineJoin = 'round';
  c.font = '900 84px "Titan One", "Arial Black", sans-serif'; c.textAlign = 'center'; c.fillText(big ? 'CATS' : 'BOX', w * .36, h * .74); c.font = '700 24px "Fredoka", sans-serif'; c.fillText(big ? 'THIS WAY UP (GOOD LUCK)' : 'NOT FOR CATS', w * .36, h * .9);
  c.save(); c.translate(w * .81, h * .62); c.beginPath(); c.ellipse(0, 14, 28, 23, 0, 0, 7); c.fill(); for (const [x, y] of [[-32, -10], [-12, -32], [12, -32], [32, -10]]) { c.beginPath(); c.ellipse(x, y, 10.5, 14, x * .012, 0, 7); c.fill(); } c.restore();
});

/** open cardboard box, w x h x d, with floppy flaps */
function carton(w, h, d, tex) {
  const g = new THREE.Group(), side = new THREE.MeshLambertMaterial({ map: tex }), plain = new THREE.MeshLambertMaterial({ color: '#c99655' }), ins = new THREE.MeshLambertMaterial({ color: '#a87a42' }), t = .07;
  const wall = (x, z, len, ry) => { const m = new THREE.Mesh(new THREE.BoxGeometry(len, h, t), [plain, plain, plain, plain, side, ins]); m.position.set(x, h / 2, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); };
  wall(0, d / 2, w, 0); wall(0, -d / 2, w, PI); wall(w / 2, 0, d, PI / 2); wall(-w / 2, 0, d, -PI / 2);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(w, t, d), ins); fl.position.y = .05; fl.receiveShadow = true; g.add(fl); g.flaps = [];
  for (const [x, z, l, ry] of [[0, -d / 2, w, PI], [w / 2, 0, d, PI / 2], [-w / 2, 0, d, -PI / 2]]) { const p = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(l * .98, t * .8, .62 * min(1.4, h)), plain); m.position.z = .31 * min(1.4, h); m.castShadow = true; p.add(m); p.position.set(x, h, z); p.rotation.order = 'YXZ'; p.rotation.y = ry; p.rotation.x = .6; g.add(p); g.flaps.push(p); }
  return g;
}
const glowMat = (frag, uni = {}, o = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, col: { value: C('#fff') }, k: { value: 1 }, ...uni }, vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec3 transformed=position; vW=(modelMatrix*vec4(position,1.)).xyz;\n#include <project_vertex>\n }', fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float uTime,k; uniform vec3 col; void main(){ float a=0.; vec3 c=col; ${frag} gl_FragColor=vec4(c*a*k,a*k);\n#include <colorspace_fragment>\n }`, ...o });

export class Stage {
  constructor(renderer, q) {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 16 / 9, .5, 400); this.q = q; this.r = renderer;
    this.world = new World(this.scene, q); this.cre = new Creatures(this.scene, q); this.fx = new Fx(this.scene); this.props = new THREE.Group(); this.scene.add(this.props);
    this.post = new Post(renderer, q); this.t = 0; this.shake = 0; this.focus = new THREE.Vector3(); this.look = new THREE.Vector3(0, 0, 0); this.dist = 24; this.texBig = cardTex(1); this.texSm = cardTex(0); this.kick = 0; this.titan = { lid: 1, hy: 0, wake: 0 };
  }

  load(sim) {
    this.sim = sim; const L = sim.L, kind = this.kind = L.world; this.world.build(kind, sim); this.fx.ambient(kind, this.q.low ? .4 : 1); this.fx.p.length = 0;
    const cu = this.cre.u, K = LOOK[kind]; cu.uRim.value.set(K.rim[0]).multiplyScalar(K.rim[1]); cu.uGlow.value = K.glow || 0;
    this.props.traverse(o => o.geometry?.dispose()); this.props.clear(); this.dyn = {}; const add = o => (this.props.add(o), o), D = this.dyn;
    // The Box
    D.goal = add(carton(3.8, 1.6, 2.9, this.texBig)); D.pop = 0;
    if (kind === 'snow') { const b = new Builder(); for (const s of [-1, 1]) { b.add(G.box(4.6, .12, .16), '#c22a2a', [0, .06, s * 1.2]).add(G.tor(.5, .08, 8, 14, PI * .8), '#c22a2a', [2.3, .55, s * 1.2], [0, 0, -PI / 2]); for (const q of [-1.3, 0, 1.3]) b.add(G.box(.1, .4, .1), '#ffd23f', [q, .25, s * 1.2]); } D.goal.add(b.mesh(lam())); D.lift = .35; } else D.lift = 0;
    if (L.ufo) { const b = new Builder(); b.add(G.cyl(3.1, 2.1, .5, 32), '#8d97c9', [0, -.25, 0], [0, 0, 0], 1, '#dfe6ff').add(G.tor(3.05, .22, 10, 40), '#b8c2ee', [0, 0, 0], [PI / 2, 0, 0]).add(G.cyl(1.4, .8, .5, 24), '#5a6399', [0, -.7, 0]); D.goal.add(b.mesh(lam())); D.ufo = add(new THREE.Group()); const e = new Builder(); for (let i = 0; i < 14; i++) e.add(G.sph(.17, 8, 6), C(i & 1 ? '#ff5fd0' : '#5ff0ff').multiplyScalar(3), [cos(i * .449) * 3.1, 0, sin(i * .449) * 3.1]); D.ufo.add(e.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false)); D.lift = 1.5; }
    D.pillar = add(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.5, 13, 40, 1, true), glowMat('float y=vUv.y; a=pow(max(0.,1.-y),2.2)*(.16+.07*sin(vUv.x*50.+uTime*1.3)*sin(vUv.x*23.-uTime))*smoothstep(0.,.02,y);'))); D.pillar.material.uniforms.col.value.set(kind === 'night' || kind === 'moon' ? '#a8c8ff' : '#fff0b0');
    D.ringM = add(new THREE.Mesh(new THREE.CircleGeometry(6, 64).rotateX(-PI / 2), glowMat('float r=length(vUv-.5)*2.; float s=fract(r*2.-uTime*-.35); a=smoothstep(1.,.9,r)*smoothstep(.42,.5,r)*(smoothstep(.93,.985,r)*smoothstep(1.,.985,r)*.8+pow(s,6.)*.16);'))); D.ringM.position.y = .1; D.ringM.material.uniforms.col.value.set('#ffe28a'); D.ringM.renderOrder = 2;
    D.boxes = sim.boxes.map(() => add(carton(1.5, .85, 1.3, this.texSm)));
    D.cukes = sim.cukes.map(k => { const b = new Builder(); b.add(G.cyl(.2, .2, .9, 14), '#2f7d32', [0, 0, 0], [0, 0, PI / 2], 1, '#4caf50').add(G.sph(.2), '#3c8f3e', [.45, 0, 0], [0, 0, 0], [1.3, 1, 1]).add(G.sph(.2), '#57b85a', [-.45, 0, 0], [0, 0, 0], [1.3, 1, 1]).add(G.cyl(.03, .05, .14, 6), '#6b8f3a', [.74, 0, 0], [0, 0, PI / 2]); for (let i = 0; i < 26; i++) { const a = i * 2.4, u = (i / 26 - .5) * 1.05; b.add(G.sph(.028, 5, 4), '#9be08a', [u, cos(a) * .195, sin(a) * .195]); } const m = add(b.mesh(lam())); m.position.set(k.x, .2, k.z); m.rotation.y = k.a; return m; });
    D.roombas = sim.roombas.map((_, i) => { const b = new Builder(); b.add(G.cyl(.92, .97, .24, 32), '#26282f', [0, .18, 0], [0, 0, 0], 1, '#3c404a').add(G.cyl(.7, .7, .05, 28), ['#e8ebf2', '#ffd0dc', '#c9e6ff'][i % 3], [0, .32, 0]).add(G.cyl(.2, .22, .12, 16), '#26282f', [0, .37, -.1]).add(G.tor(.93, .06, 8, 32, PI), '#6c7280', [0, .18, 0], [PI / 2, 0, 0]); const g = add(b.mesh(lam())), e = new Builder(); e.add(G.sph(.06, 8, 6), C('#4dff9a').multiplyScalar(3), [0, .36, .45]).add(G.box(.05, .03, .16), C('#4dc3ff').multiplyScalar(2), [.2, .35, .4]).add(G.box(.05, .03, .16), C('#4dc3ff').multiplyScalar(2), [-.2, .35, .4]); g.add(e.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false)); return g; });
    D.beams = sim.beams.map(() => { const g = add(new THREE.Group()), sh = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.7, 15, 32, 1, true), glowMat('float y=vUv.y; a=(.10+.05*sin(vUv.x*60.+uTime*.4))*smoothstep(0.,.1,y)*smoothstep(1.,.3,y);')); sh.position.set(-3.2, 7.2, -.6); sh.rotation.z = .43; sh.material.uniforms.col.value.set('#ffd98a'); const f = new THREE.Mesh(new THREE.CircleGeometry(2.8, 40).rotateX(-PI / 2), glowMat('float r=length(vUv-.5)*2.; a=smoothstep(1.,.75,r)*.42;')); f.position.y = .14; f.material.uniforms.col.value.set('#ffcf78'); g.add(sh, f); return g; });
    D.picks = new Map();
    D.xmas = sim.obst.filter(o => o.kind === 'xmas').map(o => { const g = add(new THREE.Group()), b = new Builder(), e = new Builder(), cols = ['#ff3b3b', '#ffd23f', '#4da6ff', '#ff7ad9', '#5dff8f']; b.add(G.cyl(.3, .4, 1.1), '#5a3d2b', [0, .5, 0]).add(G.cyl(.85, .7, .5, 16), '#b3262e', [0, .25, 0]); for (let i = 0; i < 6; i++) { const q = 2.25 - i * .34; b.add(G.cone(q, 1.5, 18), '#145a3c', [0, 1.55 + i * .82, 0], [0, i, 0], 1, '#2f9a62'); for (let k = 0; k < 9 - i; k++) { const a = k / (9 - i) * 6.28 + i * .7, y = .98 + i * .82; e.add(G.sph(.095, 8, 6), C(cols[(k + i) % 5]).multiplyScalar(2.8), [cos(a) * q * .97, y + .06, sin(a) * q * .97]); if (k & 1) b.add(G.sph(.17, 12, 9), cols[(k + i + 2) % 5], [cos(a + .3) * q * .9, y + .02, sin(a + .3) * q * .9]); } } const st = G.cyl(.5, .5, .16, 5); e.add(G.ico(.36, 0), C('#ffd84a').multiplyScalar(3.4), [0, 6.65, 0], [0, .4, 0]).add(G.cone(.16, .7, 4), C('#ffd84a').multiplyScalar(3), [0, 7.05, 0]); void st; for (let i = 0; i < 6; i++) { const a = i * 1.05, c = cols[i % 5]; b.add(G.box(.7, .55, .6), c, [cos(a) * 2.5, .27, sin(a) * 2.5], [0, a, 0]).add(G.box(.72, .57, .12), '#fff', [cos(a) * 2.5, .27, sin(a) * 2.5], [0, a, 0]).add(G.sph(.11, 8, 6), '#fff', [cos(a) * 2.5, .6, sin(a) * 2.5], [0, a, 0], [1.6, .8, .8]); } g.add(b.mesh(lam()), e.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false)); g.position.set(o.x, 0, o.z); g.o = o; g.fall = 0; return g; });
    if (sim.boss) D.boss = add(this.hoover()); if (sim.paw) D.paw = add(this.paw()), D.pawS = add(new THREE.Mesh(new THREE.CircleGeometry(4.6, 48).rotateX(-PI / 2), glowMat('float r=length(vUv-.5)*2.; a=smoothstep(1.,.93,r)*(.4+.6*smoothstep(.75,.97,r)+.4*step(.0,sin(atan(vUv.y-.5,vUv.x-.5)*10.+uTime*5.))*smoothstep(.6,.7,r));'))), D.pawS.material.uniforms.col.value.set('#ff3355'), D.pawS.position.y = .16;
    D.lasers = sim.dogs.map(() => { const g = add(new THREE.Group()), dot = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-PI / 2), glowMat('float r=length(vUv-.5)*2.; a=smoothstep(.17,.10,r)*2.+exp(-r*5.)*.9*smoothstep(1.,.6,r); c=mix(col,vec3(1.,.85,.8),smoothstep(.17,.05,r));')); dot.material.uniforms.col.value.setRGB(5, .12, .1); dot.material.depthTest = false; dot.renderOrder = 6; const beam = new THREE.Mesh(new THREE.CylinderGeometry(.028, .028, 1, 6, 8, true), glowMat('a=.75;')); beam.material.uniforms.col.value.setRGB(3, .1, .1); g.add(dot, beam); g.dot = dot; g.beam = beam; return g; });
    D.auras = sim.dogs.map(() => { const m = add(new THREE.Mesh(new THREE.CircleGeometry(3, 40).rotateX(-PI / 2), glowMat('float r=length(vUv-.5)*2.; a=(smoothstep(.85,.97,r)*smoothstep(1.,.97,r)+.22*pow(r,3.)*step(r,.97))*.8;'))); m.material.uniforms.col.value.set('#ffb13d'); m.visible = false; return m; });
    for (const c of sim.cats) c.v = null; for (const d of sim.dogs) d.v = null; this.titan.wake = 0; this.focus.set(sim.dogs[0].x * .6, 0, sim.dogs[0].z * .6); this.snap = true;
  }

  hoover() {
    const g = new THREE.Group(), b = new Builder(), e = new Builder(); b.add(G.sph(1.9, 28, 20), '#7d1226', [0, 2, -.5], [0, 0, 0], [1, .95, 1.15], '#e2354f').add(G.tor(1.93, .16, 10, 40), '#2a2d38', [0, 2, -.5], [PI / 2, 0, 0], [1, 1.15, 1]).add(G.cyl(.95, .95, .5, 24), '#2a2d38', [0, 3.75, -.6]).add(G.tor(.7, .13, 8, 20, PI), '#2a2d38', [0, 3.9, -.6]);
    for (const s of [-1, 1]) { b.add(G.cyl(1, 1, .45, 26), '#20222b', [s * 1.75, 1, -1.1], [0, 0, PI / 2]).add(G.cyl(.45, .45, .5, 18), '#ffcb3d', [s * 1.76, 1, -1.1], [0, 0, PI / 2]).add(G.cyl(.35, .35, .3, 16), '#20222b', [s * 1.0, .35, 1.0], [0, 0, PI / 2]).add(G.box(.95, .22, .3), '#20222b', [s * .62, 3.22, 1.22], [.2, 0, s * -.5]); e.add(G.sph(.34, 16, 12), C('#ffe14d').multiplyScalar(2.2), [s * .62, 2.75, 1.32], [0, 0, 0], [1, .85, .6]); b.add(G.sph(.13, 10, 8), '#1a0508', [s * .58, 2.72, 1.54]); }
    const body = new THREE.Group(); body.add(b.mesh(lam()), e.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false)); g.add(body); g.body = body;
    g.hose = []; for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(G.tor(.42 - i * .008, .17, 8, 18), new THREE.MeshLambertMaterial({ color: i & 1 ? '#3b3f4d' : '#5b6072' })); m.castShadow = true; g.add(m); g.hose.push(m); }
    const n = new Builder(); n.add(G.cyl(.5, 1.35, 1.2, 24, true), '#2a2d38', [0, 0, 0], [PI / 2, 0, 0], [1, 1, .55], '#555b6e').add(G.tor(1.33, .13, 8, 28), '#ffcb3d', [0, 0, .6], [0, 0, 0], [1, .55, 1]); for (let i = 0; i < 9; i++) n.add(G.cone(.11, .34, 6), '#fff', [(i - 4) * .27, .55 - abs(i - 4) * .055, .62], [PI, 0, 0]); const nz = n.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); g.add(nz); g.nz = nz;
    const maw = new THREE.Mesh(new THREE.CircleGeometry(1.2, 28), new THREE.MeshBasicMaterial({ color: '#12060a' })); maw.scale.y = .55; maw.position.z = .2; nz.add(maw); g.maw = maw;
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(4.6, .9, 9, 32, 1, true).rotateX(PI / 2), glowMat('float y=vUv.y; a=(.20+.25*pow(abs(sin(vUv.x*18.85+y*7.+uTime*9.)),6.))*(1.-y)*smoothstep(0.,.1,y);')); cone.material.uniforms.col.value.set('#ff5a4a'); cone.scale.y = .4; cone.position.set(0, .95, 7.6); g.add(cone); g.cone = cone; return g;
  }
  paw() { const b = new Builder(), a = '#3a2484', c = '#7a4fd0'; b.add(G.cyl(2.3, 2.7, 40, 28), a, [0, 21.4, -1], [0, 0, 0], 1, '#2a1a66').add(G.sph(3.3, 32, 22), a, [0, 1.7, 0], [0, 0, 0], [1.05, .62, 1.15], c); for (let i = 0; i < 4; i++) { const t = (i - 1.5) * .5; b.add(G.sph(1.15, 20, 14), a, [sin(t) * 3.3, 1.05, cos(t) * 3.2], [0, t, 0], [1, .85, 1.15], c).add(G.cone(.2, .8, 8), '#f4ecff', [sin(t) * 4.35, .75, cos(t) * 4.3], [PI / 2 + .5, 0, -t]); } const m = b.mesh(lam()); const e = new Builder(); for (let i = 0; i < 90; i++) { const u = R() * 6.28, y = 3 + R() * 26; e.add(G.ico(.05 + R() * .07, 0), C(i % 3 ? '#cfe0ff' : '#ffb7f0').multiplyScalar(2.2), [cos(u) * 2.52, y, sin(u) * 2.52 - 1]); } m.add(e.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false)); return m; }
  pickMesh(kind) {
    const b = new Builder(); if (kind === 'tuna') { b.add(G.cyl(.62, .62, .36, 26), '#3f8cff', [0, 0, 0], [0, 0, 0], 1, '#6fb0ff').add(G.tor(.61, .05, 8, 28), '#dfe6f0', [0, .19, 0], [PI / 2, 0, 0]).add(G.tor(.61, .05, 8, 28), '#dfe6f0', [0, -.19, 0], [PI / 2, 0, 0]).add(G.cyl(.55, .55, .06, 24), '#ff9d86', [0, .18, 0]).add(G.sph(.2, 10, 8), '#fff', [0, .0, .58], [0, 0, 0], [1.4, .7, .3]).add(G.cone(.13, .2, 3), '#fff', [.3, 0, .58], [0, 0, PI / 2], [1, 1, .3]); }
    if (kind === 'nip') { b.add(G.cyl(.05, .07, .8, 6), '#4c8f34', [0, -.1, 0]); for (let i = 0; i < 7; i++) { const a = i * .9 + .3, t = i < 6 ? 1 : 0; b.add(G.sph(.3, 10, 8), '#3f9a3a', [cos(a) * .32 * t, .1 + (i % 3) * .2 + (t ? 0 : .4), sin(a) * .32 * t], [0, -a, .5 * t], [1.3, .22, .75], '#8fe06a'); } b.add(G.cone(.16, .42, 8), '#b98cff', [0, .72, 0], [0, 0, 0], 1, '#e2c8ff'); }
    if (kind === 'clock') { b.add(G.cyl(.56, .56, .24, 26), '#e8453c', [0, 0, 0], [PI / 2, 0, 0]).add(G.cyl(.46, .46, .26, 26), '#fffaf0', [0, 0, 0], [PI / 2, 0, 0]).add(G.box(.06, .34, .3), '#222', [0, .13, 0]).add(G.box(.26, .06, .3), '#222', [.1, 0, 0]); for (const s of [-1, 1]) b.add(G.sph(.2, 12, 8), '#ffcf3f', [s * .36, .55, 0], [0, 0, s * -.6], [1, .7, 1]).add(G.cyl(.05, .04, .25, 6), '#ffcf3f', [s * .32, -.6, 0], [0, 0, s * .4]); }
    const g = new THREE.Group(), m = b.mesh(lam()); g.add(m); const h = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32).rotateX(-PI / 2), glowMat('float r=length(vUv-.5)*2.; a=exp(-r*3.)*smoothstep(1.,.5,r)*.8+smoothstep(.62,.7,r)*smoothstep(.78,.7,r)*.7;')); h.material.uniforms.col.value.set({ tuna: '#6fb8ff', nip: '#9dff7a', clock: '#ffd05a' }[kind]); h.position.y = .12; g.add(h); g.m = m; g.age = 0; this.props.add(g); return g;
  }

  // ------------------------------------------------------------ event → sparkle
  react(e) {
    const fx = this.fx, y = this.world.height(e.x || 0, e.z || 0), x = e.x, z = e.z, sno = { snow: '#ffffff', moon: '#cbb6ff', room: '#e8b0a0', night: '#6a5a8a' }[this.kind] || '#e6d8b4';
    switch (e.t) {
      case 'bark': this.world.ring(x, z, 1); this.shake = max(this.shake, .22); fx.emit({ s: S.ring, x, y: y + 1, z, a: 1, b: e.r * 2, life: .42, c: '#fff', al: .8, add: 1 }); fx.dust(x, y, z, 6, sno, .7, 4); break;
      case 'bank': { const c = catLook(e.type, .5); this.dyn.pop = 1; fx.burst(12, x, 1.8 + this.dyn.lift, z, 6, { s: S.star, a: .4, life: .9, g: 10, add: 1, glow: 1.6 }, ['#ffe14d', '#fff', '#' + c.A.getHexString()]); if (e.chain > 2) fx.burst(e.chain * 2, x, 2 + this.dyn.lift, z, 6 + e.chain * .5, { s: S.heart, a: .42, life: 1.2, g: 5 }, ['#ff5a8a', '#ff9ac6']); if (e.chain > 4) this.shake = max(this.shake, .12 + e.chain * .015); break; }
      case 'chain': if (e.n > 2) fx.confetti(this.sim.goal.x, 2.5, this.sim.goal.z, 20 + e.n * 7, 9 + e.n * .4); break;
      case 'launch': fx.dust(x, y, z, 4, sno, .5, 2.5); fx.emit({ s: S.bang, x, y: y + 2, z, vy: 1.5, a: .9, b: .7, life: .7, c: '#ffdf4d' }); break;
      case 'land': fx.dust(x, y, z, 6, sno, .6, 2.4); this.world.stamp(x, z, 1.1, 1); break;
      case 'pin': fx.burst(5, x, y + .8, z, 5, { s: S.star, a: .4, life: .6, add: 1 }, ['#fff', '#ffe14d']); break;
      case 'strike': this.shake = .5; fx.confetti(x, y + 1, z, 50); break;
      case 'splash': case 'dogsplash': fx.burst(22, x, 0, z, 7, { s: S.flake, a: .4, b: .12, life: .9, g: 15, c: '#d8f4ff', up: 1.5 }); fx.emit({ s: S.ring, x, y: .1, z, a: .6, b: 4, life: .7, c: '#fff', al: .7 }); break;
      case 'cuke': this.shake = max(this.shake, .25); fx.burst(10, x, .6, z, 6, { s: S.bang, a: .7, life: .8, g: 4 }, ['#7dff6a', '#fff']); break;
      case 'blink': for (const [a, b] of [[x, z], [e.x2, e.z2]]) fx.burst(12, a, .7, b, 3, { s: S.puff, a: .8, b: 1.6, life: .7, drag: 3, al: .8 }, ['#3a1f66', '#7a4bd0', '#1c1030']); break;
      case 'sulk': fx.emit({ s: S.anger, x: x + .3, y: y + 1.9, z, vy: .4, a: .8, b: .7, life: 1.3, c: '#ff4d5e' }); break;
      case 'tree': fx.burst(10, x, 3, z, 3, { s: S.petal, a: .28, life: 1.6, g: 3, drag: 1 }, this.kind === 'sakura' ? ['#ffb3cc', '#ff8fb0'] : ['#8cc34a', '#5f9a34', '#c8e06a']); break;
      case 'topple': this.shake = .7; fx.confetti(x, 3, z, 90, 12); fx.dust(x, 0, z, 26, '#fff', 1.4, 7); break;
      case 'pick': fx.burst(18, x, 1, z, 6, { s: S.spark, a: .6, life: .8, add: 1, glow: 1.5 }, ['#fff', '#ffe14d', '#7df']); break;
      case 'nip': fx.burst(40, x, 1, z, 9, { s: S.heart, a: .45, life: 1.4, g: 2, drag: 1.5 }, ['#ff7ab8', '#a7ff7a', '#d9a0ff']); this.world.ring(x, z, 1); break;
      case 'express': case 'chauffeur': case 'dunk': fx.confetti(x, 2, z, 40); break;
      case 'escape': fx.burst(14, x, 2, z, 7, { s: S.conf, a: .25, life: 1, g: 9 }, ['#d9a869', '#bf8a4c']); break;
      case 'gold': fx.burst(40, x, 1, z, 8, { s: S.spark, a: .8, life: 1.2, add: 1, glow: 2 }, ['#ffd23f', '#fff2a8']); break;
      case 'goldgone': fx.burst(20, x, .8, z, 4, { s: S.spark, a: .6, life: .8, add: 1 }, ['#ffd23f']); break;
      case 'suck': fx.burst(8, x, 1, z, 3, { s: S.tuft, a: .5, life: .8 }, ['#fff', '#f29a3f']); break;
      case 'bosshit': this.shake = .9; fx.burst(40, x, 2.5, z, 12, { s: S.puff, a: 1.4, b: 2.6, life: 1.3, drag: 2, al: .8 }, ['#b9a894', '#d8cbb8', '#8f8172']); fx.burst(20, x, 2.5, z, 10, { s: S.star, a: .6, life: 1, g: 8, add: 1 }, ['#ffe14d']); break;
      case 'bossdead': this.shake = 1.3; fx.confetti(x, 3, z, 200, 17); fx.burst(60, x, 2.5, z, 15, { s: S.puff, a: 1.8, b: 3.6, life: 1.8, drag: 1.6, al: .85 }, ['#b9a894', '#d8cbb8', '#8f8172']); break;
      case 'slam': this.shake = 1.1; this.world.ring(x, z, 1.4); this.world.stamp(x, z, 4.5, 1); fx.dust(x, .2, z, 34, '#cbb6ff', 1.8, 11); fx.emit({ s: S.ring, x, y: .4, z, a: 4, b: 18, life: .5, c: '#d9c2ff', add: 1 }); break;
      case 'squash': fx.burst(8, x, 1, z, 4, { s: S.star, a: .5, life: 1.2, add: 1 }, ['#ffe14d']); break;
      case 'zoomies': this.shake = .5; break;
      case 'bonk': fx.burst(3, x, .8, z, 3, { s: S.star, a: .3, life: .5, add: 1 }, ['#fff']); break;
      case 'over': if (e.pass) { const g = this.sim.goal; for (let i = 0; i < 3; i++) fx.confetti(g.x + (i - 1) * 4, 3, g.z, 90, 15); } break;
    }
  }

  slot(i) { // cat pile: fills the box, then heaps up into a wobbling pyramid
    const N = [7, 7, 10, 8, 6, 4, 2, 1]; let l = 0, k = Math.floor(i); while (l < 7 && k >= N[l]) k -= N[l++]; const n = N[l], a = k * 2.39996 + l * .9, q = Math.sqrt((k + .5) / n) * (1 - l * .105); const s = l < 2 ? .72 : 1.12; return [cos(a) * 1.4 * q * s, .72 + l * .56, sin(a) * (l < 2 ? .78 : 1) * q * s, a]; // bottom two layers stay inside the cardboard
  }

  // ------------------------------------------------------------ creatures
  cat(c, dt, t) {
    const v = c.v ||= { ph: R() * 6, amp: 0, sit: 0, loaf: 0, hy: 0, hp: 0, pup: .3, lid: .2, fl: 0, air: 0, gal: 0, sq: 1, spin: 0, blink: R() * 4, look: catLook(c.type, c.seed, c.T.size), y: 0, tail: .5, home: 0 };
    if (c.state === 'vac') return; const k = min(1, dt * 9), ap = (n, x, q = k) => v[n] += (x - v[n]) * q, night = this.kind === 'night', gy = this.world.height(c.x, c.z);
    let x = c.x, z = c.z, y = gy + c.y, yaw = c.yaw, pitch = 0, roll = 0, sit = 0, loaf = 0, lid = c.type === 'chonk' ? .36 : .2, pup = night ? .8 : .28, air = 0, sp = c.sp || 0, hp = 0, fl = 0, hy = null, tail = .55, tilt = 0, wag = 0, amp = 0;
    const S1 = c.T.size;
    switch (c.state) {
      case 'free': {
        amp = cl(sp / 2.4); fl = max(c.panic > 0 ? 1 : 0, cl(c.fear * 1.5) * .7, c.zoom > 0 ? .5 : 0); if (fl > .5 || c.laser > .3) { lid = 0; pup = .95; } if (sp < .4) { sit = c.act === 'sit' || c.act === 'groom' || c.act === 'sulk' ? 1 : 0; loaf = c.act === 'loaf' ? 1 : 0; } tail = sp > 4 ? .15 : .75;
        if (c.act === 'groom' && sp < .4) { hp = .55 + sin(t * 7) * .14; tilt = .3; lid = .8; } if (c.act === 'sulk') { lid = .55; hy = PI * .5; tail = .1; hp = -.15; }
        const tg = this.sim.dogs.reduce((b, d) => { const q = hypot(d.x - c.x, d.z - c.z); return d.laser.on && hypot(d.laser.x - c.x, d.laser.z - c.z) < 11 ? { q: 0, x: d.laser.x, z: d.laser.z } : q < b.q ? { q, x: d.x, z: d.z } : b; }, { q: 10 }); if (tg.x != null && hy == null && !(c.act === 'groom' && sp < .4)) hy = cl(ang(atan2(tg.x - c.x, tg.z - c.z) - yaw), -1.15, 1.15);
        if (c.laser > .3 && sp < 2) wag = 1; if (c.nip > 0) { lid = .6; pup = 1; roll = sp < 1.2 ? PI * .92 + sin(t * 3 + c.id) * .3 : sin(t * 5 + c.id) * .25; tilt = sin(t * 4 + c.id) * .3; fl = 0; if (R() < dt * 2) this.fx.emit({ s: S.heart, x, y: y + 1.2, z, vy: 1.2, a: .3, life: 1, c: '#ff7ab8' }); }
        if (sp > 3 && R() < dt * 7) this.fx.dust(x, gy, z, 1, { snow: '#fff', moon: '#cbb6ff', room: '#d89a8a', night: '#5a4a7a' }[this.kind] || '#d9c69a', .45, .8); if (sp > .5) this.world.stamp(c.x, c.z, .55 * S1, .75);
        if (this.sim.onIce(c.x, c.z) && sp > 2) { yaw += sin(t * 9 + c.id) * .5; air = .35; } break;
      }
      case 'air': air = 1; v.spin += c.spin * dt; pitch = v.spin; roll = v.spin * .4; lid = 0; pup = 1; fl = 1; break;
      case 'hop': air = .8; pitch = -cos(c.st * 2 * PI) * .5; lid = 0; pup = 1; break;
      case 'roll': v.spin += hypot(c.vx, c.vz) * dt / .62; pitch = v.spin; loaf = 1; lid = .7; yaw = c.yaw = atan2(c.vx, c.vz); y += .08; if (R() < dt * 14) this.fx.dust(x, gy, z, 1, '#e8dcc0', .7, 1); this.world.stamp(c.x, c.z, 1, 1); break;
      case 'nap': loaf = 1; lid = 1; hp = .5; hy = .5; if (R() < dt * .9) this.fx.emit({ s: S.zed, x: x + .3, y: y + 1, z, vx: .3, vy: .9, a: .28, b: .65, life: 1.7, c: '#fff' }); break;
      case 'tree': sit = .7; lid = 0; pup = .9; hp = .35; tail = -.6; yaw += sin(t * .8 + c.id) * .3; break;
      case 'box': y = gy + .12; sit = .35; hy = sin(t * .9 + c.id) * .8; lid = .3 + .2 * sin(t * .5 + c.id); y += max(0, sin(t * 1.2 + c.id)) * .12; break;
      case 'ride': y = gy + .34; sit = 1; lid = .42; hy = sin(t * .7) * .4; break;
      case 'home': {
        const g = this.sim.goal, [sx, sy, sz, a] = this.slot(c.slot), D = this.dyn; v.home = min(1, v.home + dt * 3.2); x = g.x + sx; z = g.z + sz; y = D.y + sy + sin(v.home * PI) * .7 + sin(t * 2.2 + c.id * 1.7) * .018; const pose = this.mode === 'win' || this.mode === 'title'; yaw = pose ? atan2(this.cam.position.x - x, this.cam.position.z - z) + sin(c.id * 5) * .3 : atan2(sx, sz + 1.1) + sin(c.id * 5) * .5; hp = pose ? -.2 : 0; loaf = pose ? .3 : .85; sit = pose ? .6 : 0; lid = pose ? .3 + .3 * sin(t * .6 + c.id) : .45 + .3 * sin(t * .6 + c.id); hy = sin(t * .5 + c.id * 2) * .5; roll = sin(c.id * 3.3) * .16; tail = .9; v.sq = .82 + .18 * v.home + sin(v.home * 12) * (1 - v.home) * .3;
        if (R() < dt * .05) this.fx.emit({ s: this.sim.over ? S.note : S.heart, x, y: y + 1, z, vy: 1, a: .3, life: 1.3, c: '#ff9ac6' }); break;
      }
    }
    if (this.beat > .02 && (c.state === 'home' || c.sp < .4)) { hp -= this.beat * .42; tilt += sin(c.id * 3) * this.beat * .2; if (this.mode !== 'play') lid = max(lid, this.beat * .75); }
    if (c.state !== 'home') v.home = 0; if (c.state !== 'air' && c.state !== 'roll') v.spin = 0;
    v.ph += dt * (5 + sp * 1.9) / Math.sqrt(S1) * (v.amp > .05 ? 1 : 0); ap('amp', amp); ap('gal', sst(3.4, 6, sp)); ap('sit', sit); ap('loaf', loaf); ap('air', air, min(1, dt * 14)); ap('fl', fl); ap('pup', pup); ap('hy', hy ?? 0); ap('hp', hp); ap('tail', tail); v.blink -= dt; if (v.blink < 0) v.blink = 2 + R() * 4; ap('lid', v.blink < .12 ? 1 : lid, min(1, dt * 22));
    if (c.state !== 'home') v.sq += ((c.state === 'air' ? 1.12 : 1) - v.sq) * min(1, dt * 12); if (c.state === 'free' && c.st < .12) v.sq = .72;
    const hat = c.type === 'gold' ? null : HAT_FOR[c.type] || (this.kind === 'moon' || (WORLD_HAT[this.kind] && c.seed < .55) ? WORLD_HAT[this.kind] : c.type === 'kitten' && c.seed > .7 ? 'prop' : c.seed > .93 ? 'party' : null);
    this.cre.put('cat', v.look, { x, y, z, yaw, pitch, roll, scale: 1.22, squash: v.sq, phase: v.ph, amp: v.amp, gallop: v.gal, tail: v.tail, hy: v.hy, hp: v.hp, sit: v.sit, loaf: v.loaf, pupil: v.pup, lid: v.lid, fluff: v.fl, tilt, air: v.air, wag, dens: this.mode === 'title' ? 1.45 : 1 }, this.kind === 'moon' ? 'bubble' : hat);
    if (c.type === 'gold' && R() < dt * 16) this.fx.emit({ s: S.spark, x: x + R() - .5, y: y + R(), z: z + R() - .5, a: .4, life: .6, c: '#ffd23f', add: 1, glow: 2 });
  }
  dog(d, dt, t) {
    const v = d.v ||= { ph: 0, amp: 0, sit: 0, gal: 0, air: 0, hp: 0, hy: 0, y: 0, idle: 0, sq: 1 }, k = min(1, dt * 10), ap = (n, x, q = k) => v[n] += (x - v[n]) * q, gy = this.world.height(d.x, d.z), over = this.sim.over;
    v.idle = d.sp < .4 ? v.idle + dt : 0; const party = over?.pass, b = max(0, 1 - d.barkT * 4), L = d.laser.on; v.ph += dt * (5 + d.sp * 1.65); ap('amp', cl(d.sp / 3)); ap('gal', sst(3, 6.5, d.sp)); ap('sit', L || (v.idle > 1.6 && !party) ? 1 : 0); ap('hp', L ? .12 : -b * .5 + sin(t * 9) * .03); ap('y', d.wet ? -.42 : 0); ap('sq', d.stun > 0 ? .18 : 1 + b * .12, min(1, dt * 16));
    const near = this.sim.cats.reduce((m, c) => { const q = hypot(c.x - d.x, c.z - d.z); return c.state !== 'home' && q < m.q ? { q, c } : m; }, { q: 8 }); ap('hy', L ? 0 : near.c ? cl(ang(atan2(near.c.x - d.x, near.c.z - d.z) - d.yaw), -.8, .8) : 0);
    let y = gy + v.y + max(0, b) * .25, yaw = d.yaw; if (party) { y += abs(sin(t * 7)) * .8; yaw += sin(t * 3.5) * 1.2; }
    const steve = d.kind === 'steve', o = { x: d.x, y, z: d.z, yaw, scale: 1.24, squash: v.sq, phase: v.ph, amp: v.amp, gallop: v.gal, tail: .85, hy: v.hy, hp: v.hp, sit: v.sit, pupil: .3, lid: b > .3 ? .5 : (t % 3.7 < .12 ? 1 : .05), wag: .55 + .45 * cl(d.sp / 5) + (party ? .4 : 0), pitch: -b * .16, tilt: L ? .28 : sin(t * .7) * .06, air: party ? .4 : 0, dens: this.mode === 'title' ? 1.45 : 1 };
    if (steve) o.lid = .3; this.cre.put(steve ? 'cat' : 'dog', DOG_LOOK[d.kind], o, steve ? 'dogears' : this.kind === 'snow' ? null : null);
    if (d.sp > 1) this.world.stamp(d.x, d.z, .8, .9); if (d.sp > 4 && R() < dt * 11) this.fx.dust(d.x, gy, d.z, 1, { snow: '#fff', moon: '#cbb6ff', room: '#d89a8a', night: '#5a4a7a' }[this.kind] || '#d9c69a', .6, 1); if (d.wet && R() < dt * 8) this.fx.emit({ s: S.ring, x: d.x, y: 0, z: d.z, a: .5, b: 2.2, life: .7, c: '#fff', al: .5 });
    const l = this.dyn.lasers[d.i]; l.visible = L; if (L) { const lx = d.laser.x + sin(t * 31) * .07, lz = d.laser.z + cos(t * 27) * .07, ly = this.world.height(lx, lz) + .1; l.dot.position.set(lx, ly + .05, lz); l.dot.scale.setScalar(1 + .15 * sin(t * 22)); const a = new THREE.Vector3(d.x + sin(d.yaw) * .55, gy + .95, d.z + cos(d.yaw) * .55), q = new THREE.Vector3(lx, ly, lz), m = q.clone().sub(a), n = m.length(); l.beam.position.copy(a).addScaledVector(m, .5); l.beam.scale.y = n; l.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), m.normalize()); if (R() < dt * 30) this.fx.emit({ s: S.spark, x: lx, y: ly + .1, z: lz, vx: (R() - .5) * 3, vy: 2 * R(), vz: (R() - .5) * 3, a: .28, life: .3, c: '#ff5040', add: 1, glow: 2 }); }
    const au = this.dyn.auras[d.i]; au.visible = d.tuna > 0; if (au.visible) { au.position.set(d.x, gy + .15, d.z); au.scale.setScalar(1 + .07 * sin(t * 6)); if (R() < dt * 9) this.fx.emit({ s: S.fish, x: d.x + (R() - .5) * 2, y: gy + 1, z: d.z + (R() - .5) * 2, vy: 1.6, a: .4, life: 1, c: '#ffb68a' }); }
  }

  things(dt, t) {
    const s = this.sim, D = this.dyn, g = s.goal, q = min(1, dt * 10); D.pop = max(0, D.pop - dt * 3.2); const wob = sin(D.pop * 18) * D.pop * .1, gy = s.L.goal.ax ? this.world.height(g.x, g.z) * .3 : 0; D.y = gy + D.lift + (D.ufo ? sin(t * 1.7) * .16 : 0); D.goal.position.set(g.x, D.y, g.z); D.goal.scale.set(1 + wob, 1 - wob * 1.3, 1 + wob); D.goal.rotation.z = sin(t * 23) * D.pop * .03 - g.vx * .03; D.goal.rotation.x = g.vz * .03; D.goal.flaps.forEach((f, i) => f.rotation.x = .62 + sin(t * 1.4 + i) * .05 + D.pop * .45 * sin(D.pop * 9 + i));
    if (D.ufo) { D.ufo.position.set(g.x, D.y, g.z); D.ufo.rotation.y = t * 1.2; } D.pillar.position.set(g.x, D.y + 6.4, g.z); D.ringM.position.set(g.x, gy + .13, g.z); D.ringM.scale.setScalar(s.mods.pull);
    this.world.u.uGoal.value.x = s.L.goal.ax ? 999 : g.x; const stp = m => m.traverse(o => { if (o.material?.uniforms?.uTime) o.material.uniforms.uTime.value = t; });[D.pillar, D.ringM, ...D.beams, D.boss, D.pawS].forEach(o => o && stp(o));
    s.boxes.forEach((b, i) => { const m = D.boxes[i]; m.position.set(b.x, this.world.height(b.x, b.z), b.z); m.rotation.y = b.yaw; this.world.stamp(b.x, b.z, 1.1, .9); const jig = b.cat ? sin(t * 9 + i) * .02 : 0; m.rotation.z = jig; m.flaps.forEach(f => f.rotation.x = b.cat ? .8 : .35); });
    s.cukes.forEach((k, i) => { const m = D.cukes[i], j = max(0, k.cd - 1.6); m.position.y = .2 + abs(sin(j * 12)) * j * 1.4; m.rotation.x = j * 9; }); s.roombas.forEach((b, i) => { const m = D.roombas[i]; m.position.set(b.x, 0, b.z); m.rotation.y = b.a; this.world.stamp(b.x, b.z, .95, .8); }); s.beams.forEach((b, i) => D.beams[i].position.set(b.x, 0, b.z));
    for (const p of s.picks) { let m = D.picks.get(p); if (p.got) { if (m) { this.props.remove(m); D.picks.delete(p); } continue; } if (!m) D.picks.set(p, m = this.pickMesh(p.kind)); m.age += dt; const u = this.world.height(p.x, p.z), a = min(1, m.age * 2.5); m.position.set(p.x, u, p.z); m.m.position.y = 1.05 + sin(t * 2.6) * .16 + (1 - a) * 7; m.m.rotation.set(.3 * sin(t * 1.3), t * 1.9, 0); m.scale.setScalar(.6 + .4 * a + sin(min(1, m.age) * 9) * .1 * (1 - min(1, m.age))); }
    for (const x of D.xmas) { const down = x.o.down > 0; x.fall += ((down ? min(1, x.o.down * 1.2) : 0) - x.fall) * min(1, dt * (down ? 5 : 3)); x.rotation.z = -x.fall * 1.42 + sin(t * (3 + x.o.cats * 4)) * .015 * (1 + x.o.cats * 2.4); x.children[1].material.color.setScalar(.75 + .4 * sin(t * 3)); }
    if (D.boss) this.bossPose(s.boss, D.boss, dt, t);
    if (D.paw) { const p = s.paw, m = D.paw, tele = p.mode === 'tele'; D.pawS.visible = tele; if (p.mode !== 'idle') { m.position.x = p.x; m.position.z = p.z; } const h = tele ? 26 - 12 * sst(0, 1.4, p.t) - 14 * Math.pow(cl((p.t - 1.45) / .25), 2) : p.mode === 'hold' ? 0 : 34 * sst(0, .9, p.t); m.position.y = p.mode === 'idle' && !p.n ? 60 : h; m.visible = m.position.y < 33; D.pawS.position.set(p.x, .2, p.z); D.pawS.scale.setScalar(.45 + .55 * sst(0, 1.5, p.t)); D.pawS.material.uniforms.k.value = .6 + .4 * sin(p.t * 16); }
  }
  bossPose(b, m, dt, t) {
    m.v ||= { stretch: 0, die: 0, y: 0 }; const v = m.v, inh = b.mode === 'inhale', st = b.mode === 'stun', sleep = b.mode === 'wake'; if (b.hp <= 0) { v.die = min(1, v.die + dt * 1.5); m.scale.setScalar(max(.001, 1 + sin(v.die * 9) * .3 - v.die * 1.3)); m.visible = v.die < .95; }
    m.position.set(b.x, sleep ? max(0, 1 - b.t) * 12 : 0, b.z); m.rotation.y = b.yaw; v.stretch += ((inh ? 1 : 0) - v.stretch) * min(1, dt * 6); const pu = .03 * sin(t * (inh ? 44 : 11)); m.body.scale.set(1 + pu + v.stretch * .12, 1 - pu + (st ? sin(t * 26) * .05 : 0) + v.stretch * .06, 1 + pu); m.body.rotation.z = st ? sin(t * 10) * .16 : sin(t * 5) * .025; m.body.children[1].visible = !st || sin(t * 20) > 0; m.cone.visible = inh; m.maw.material.color.set(inh ? '#ff3a24' : '#12060a').multiplyScalar(inh ? 2.2 + sin(t * 30) : 1);
    const sway = st ? sin(t * 7) * .9 : sin(t * 1.9) * .5 * (1 - v.stretch), ex = sway * 1.6, ez = 3.2 + v.stretch * .5, ey = .95 + (st ? 1.6 + sin(t * 9) * .3 : 0); m.hose.forEach((h, i) => { const u = i / 10; h.position.set(ex * u * u, 1.7 + sin(u * PI) * 1.7 * (1 - v.stretch * .4) + (ey - 1.7) * u, 1.35 + (ez - 1.35) * u); const u2 = u + .06; h.lookAt(m.localToWorld(new THREE.Vector3(ex * u2 * u2, 1.7 + sin(u2 * PI) * 1.7 * (1 - v.stretch * .4) + (ey - 1.7) * u2, 1.35 + (ez - 1.35) * u2))); h.scale.setScalar(1 + (inh ? .18 * max(0, sin(u * 9 + t * 16)) : 0)); }); m.nz.position.set(ex, ey, ez + .4); m.nz.rotation.set(st ? -.7 : .05, ex * .25, 0);
    if (inh) for (let i = 0; i < 2; i++) { const a = b.yaw + (R() - .5) * .9, q = 5 + R() * 5, x = b.x + sin(a) * q, z = b.z + cos(a) * q, dx = b.x + sin(b.yaw) * 3 - x, dz = b.z + cos(b.yaw) * 3 - z; this.fx.emit({ s: S.puff, x, y: .3 + R() * 1.4, z, vx: dx * 2.6, vz: dz * 2.6, a: .5, b: .12, life: .36, c: '#e8d8c8', al: .7 }); } if (st && R() < dt * 9) this.fx.emit({ s: S.star, x: b.x + (R() - .5) * 2, y: 4.4, z: b.z + (R() - .5) * 2, vy: .6, a: .5, life: .7, c: '#ffe14d', add: 1 });
  }

  // ------------------------------------------------------------ camera + frame
  camera(dt, mode) {
    const s = this.sim, c = this.cam, D = s.dogs, g = s.goal, t = this.t; let fx = 0, fz = 0, spread = 0; for (const d of D) { fx += d.x / D.length; fz += d.z / D.length; } for (const d of D) spread = max(spread, hypot(d.x - fx, (d.z - fz) * 1.6)); const asp = min(1.9, c.aspect);
    let tx, ty = .5, tz, dist, el, az = 0;
    if (mode === 'title') { tx = .5 + sin(t * .11) * .8; tz = 4; ty = 2.1; dist = 13.5; el = .16 + sin(t * .17) * .015; az = sin(t * .09) * .16; }
    else if (mode === 'story') { tx = 0; tz = -14; ty = 7.5; dist = 30; el = .1; az = sin(t * .12) * .1; }
    else if (mode === 'preview') { az = t * .1; tx = 0; tz = 0; dist = 33; el = .5; }
    else if (mode === 'win') { dist = 12.5 + min(6, s.homeN * .13); el = .34; az = sin(t * .35) * .42; const o = c.aspect > 1.2 ? dist * .17 : 0; tx = g.x - cos(az) * o; tz = g.z + sin(az) * o; ty = 1.6 + min(2, s.homeN * .05); } // offset leaves room for the results panel
    else if (mode === 'intro') { const k = sst(0, 2.6, this.introT || 0); this.introT = (this.introT || 0) + dt; tx = g.x + (fx - g.x) * k; tz = g.z + (fz - g.z) * k; dist = 17 + 8 * k; el = .42 + .2 * k; az = (1 - k) * .5; }
    else { const lx = cl(fx * .76 + g.x * .2, -s.L.rx * .62, s.L.rx * .62), lz = cl(fz * .76 + g.z * .08, -s.L.rz * .6, s.L.rz * .5); tx = lx; tz = lz - .8; dist = 24.5 + spread * 1.05; el = .57; for (const d of D) if (d.laser.on) { tx += (d.laser.x - d.x) * .22; tz += (d.laser.z - d.z) * .2; } }
    if (asp < 1.5) dist *= 1.5 / asp * .9 + .1; this.focusT ||= new THREE.Vector3(); this.focusT.set(tx, ty, tz); const k = this.snap ? 1 : 1 - Math.exp(-dt * (mode === 'play' ? 3.6 : 2.4)); this.look.lerp(this.focusT, k); this.dist += (dist - this.dist) * k; this.el = (this.el ?? el) + (el - (this.el ?? el)) * k; this.az = (this.az || 0) + (az - (this.az || 0)) * k; this.snap = false;
    this.shake = max(0, this.shake - dt * 1.7); const sh = this.noShake ? 0 : this.shake ** 2 * .9, sx = (sin(t * 71) + sin(t * 43)) * sh * .5, sy = (sin(t * 59) + cos(t * 83)) * sh * .5; c.position.set(this.look.x + sin(this.az) * cos(this.el) * this.dist + sx, this.look.y + sin(this.el) * this.dist + sy, this.look.z + cos(this.az) * cos(this.el) * this.dist); c.lookAt(this.look.x + sx, this.look.y + sy * .5, this.look.z); c.updateMatrixWorld();
  }
  /** @param extra lounging cats for the title screen */
  frame(dt, mode, extra) {
    const s = this.sim; if (!s) return; this.t += dt; const t = this.t; this.mode = mode; this.beat = max(0, (this.beat || 0) - dt / max(.18, this.beatD || .3)); if (mode === 'play' || mode === 'intro') this.beat = 0; this.things(dt, t); this.camera(dt, mode); const cre = this.cre; cre.begin();
    for (const d of s.dogs) this.dog(d, dt, t); for (const c of s.cats) this.cat(c, dt, t); if (extra) extra(cre, t, dt);
    this.colossus(dt, t, mode); cre.end(t); this.world.update(dt, t, this.cam); if (this.kind === 'night') { const d = s.dogs[0], k = mode === 'win' ? .3 : 1; this.world.lamp.intensity = 46 * k; this.world.lamp2.intensity = 60 * k; this.world.lamp.position.set(d.x, 3.2, d.z + .4); this.world.lamp2.position.set(s.goal.x, 4.2, s.goal.z + 2.6); } this.world.u.uDogs.value.forEach((v, i) => { const d = i === 4 ? s.goal : s.dogs[i]; d ? v.set(d.x, i === 4 ? 1.4 : .8, d.z) : v.set(0, -99, 0); }); this.fx.update(dt, t, this.look); const P = this.post.u, K = LOOK[this.kind]; P.bloom.value = K.bloom; P.expo.value = K.expo; P.time.value = t % 7; P.hit.value = this.noShake ? 0 : max(0, this.shake - .35) * 2; P.tilt.value = mode === 'title' ? .8 : 1; this.post.render(this.scene, this.cam);
  }
  colossus(dt, t, mode) { // Big Mitts sleeps on every horizon
    const c = this.cam.position, w = this.titan, k = this.kind, fin = !!this.sim.paw, dg = this.sim.dogs[0], dist = k === 'room' ? 33 : 104, open = fin ? (this.sim.over?.pass ? 1 : .06) : k === 'night' ? .3 : k === 'room' ? .32 : t % 23 < 1.6 ? .55 : 1; w.lid += ((this.storyLid ?? open) - w.lid) * min(1, dt * 2.2); w.hy += (cl(-(dg.x - (k === 'room' ? -10 : 0)) * -.022, -.6, .6) - w.hy) * min(1, dt * 1.2);
    const br = 1 + .012 * sin(t * .8); if (k === 'room') { this.cre.put('cat', TITAN.room, { x: -10, y: 1, z: -this.sim.L.rz - 6.5, yaw: .12, scale: 6.4, squash: br, sit: 0, loaf: 1, hy: w.hy, hp: .1, lid: w.lid, pupil: .35, tail: .5 }); return; }
    const hor = this.world.hor || .4, far = mode === 'title' || mode === 'win' ? 1.65 : 1, sc = (fin ? 24 : k === 'night' ? 22 : 18) * far, x = k === 'night' ? 22 : k === 'moon' ? 12 : mode === 'title' ? 21 : 11, z = c.z - dist, y = c.y - dist * hor + (fin ? -1 : k === 'night' ? 3 : 2.5) * far; this.cre.put('cat', TITAN[k], { x: x + c.x * .6, y, z, yaw: k === 'meadow' || k === 'snow' ? -.5 : -.12, scale: sc, squash: br, loaf: fin ? .35 : 1, sit: fin ? .55 : 0, hy: fin || k === 'night' ? w.hy : .25, hp: fin ? .22 : .12, lid: w.lid, pupil: fin ? .6 : .3, tail: .7 }, null);
  }
  /** world → css pixels, with planet curvature. off = behind camera */
  screen(x, y, z, W, H) { const v = bend(new THREE.Vector3(x, y, z), this.cam).project(this.cam); return { x: (v.x * .5 + .5) * W, y: (-v.y * .5 + .5) * H, off: v.z > 1 }; }
}
