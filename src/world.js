// Terrain, grass, foliage, sky, water and set dressing for the six worlds.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './sim.js';

export const CURVE = .0034;
// The whole planet bends away from the camera (skipped for shadow cameras, which are orthographic).
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('gl_Position =', `
#ifndef CURVE_MUL
#define CURVE_MUL 1.
#endif
if (projectionMatrix[3][3] < .5) mvPosition.xyz -= (viewMatrix * vec4(0., 1., 0., 0.)).xyz * ${CURVE} * CURVE_MUL * dot(mvPosition.xz, mvPosition.xz);
gl_Position =`);
/** same bend for CPU-side projection of labels and arrows */
export const bend = (v, cam) => { const dx = v.x - cam.position.x, dz = v.z - cam.position.z; const f = v.clone().applyMatrix4(cam.matrixWorldInverse); v.y -= CURVE * (f.x * f.x + f.z * f.z); return v; };

const { hypot, sin, cos, PI, max, min, floor, abs, atan2 } = Math;
const sst = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const C = h => new THREE.Color(h), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const h2 = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
const n2 = (x, y) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };

export const LOOK = {
  meadow: { sky: ['#2f86e0', '#8fd0f5', '#ffe9c4'], sun: '#ffe2b0', sunI: 3.4, dir: [-14, 20, 9], hemi: ['#bfe3ff', '#7c9a3f', 1.5], fog: ['#ffe6c2', 42, 105], g: ['#5f9a35', '#86b540', '#477f30', '#c08f56'], grass: { h: .36, n: 1, tip: '#e6ea78' }, rim: ['#fff0c8', .75], clouds: 1, bloom: .32, expo: 1.0 },
  sakura: { sky: ['#7a6fd0', '#ff9fb8', '#ffd9b8'], sun: '#ffc79a', sunI: 3.1, dir: [15, 16, 8], hemi: ['#ffd0e2', '#8a8f5a', 1.55], fog: ['#ffcdbb', 40, 100], g: ['#6f9a48', '#8fae58', '#537f42', '#ecdabb'], grass: { h: .3, n: .85, tip: '#dbe87a' }, rim: ['#ffd9e6', .8], clouds: .8, bloom: .38, expo: 1.0 },
  snow: { sky: ['#0f1c52', '#3b62b4', '#ff9f8a'], sun: '#ffd2b0', sunI: 2.3, dir: [-15, 13, 10], hemi: ['#9dc0ff', '#8296cc', 1.75], fog: ['#c79cba', 38, 100], g: ['#e9f1ff', '#cfdefa', '#ffffff', '#b9cdf0'], grass: { h: .3, n: .16, tip: '#f2f7ff' }, rim: ['#cfe0ff', .9], stars: .7, aurora: 1, bloom: .5, expo: .98 },
  night: { sky: ['#0b0722', '#2b1a5c', '#7a3f9a'], sun: '#a9b4ff', sunI: 2.0, dir: [12, 18, -9], hemi: ['#8a80f0', '#3c3260', 1.75], fog: ['#45296f', 26, 84], g: ['#35504a', '#46624a', '#283a40', '#5d4c66'], grass: { h: .36, n: .85, tip: '#9fc0b4' }, rim: ['#a99cff', 1.25], stars: 1, moon: 1, bloom: .8, expo: 1.08, glow: 2.6 },
  room: { sky: ['#c9875a', '#e8b98a', '#f7dcb4'], sun: '#ffdca8', sunI: 3.0, dir: [-17, 17, 5], hemi: ['#ffe6cc', '#a8684a', 1.35], fog: ['#e9bd92', 60, 170], g: ['#96383a', '#23405f', '#ecd9b2', '#94623c'], grass: { h: .17, n: 1.15, tip: '#fff' }, rim: ['#fff0d8', .6], bloom: .3, expo: .98 },
  moon: { sky: ['#04031a', '#140a3c', '#4a2a8c'], sun: '#fff2dc', sunI: 3.3, dir: [-12, 16, 9], hemi: ['#8f7fe8', '#5a4a9a', 1.15], fog: ['#2e1a66', 40, 100], g: ['#cfc0f2', '#a994e6', '#efe6ff', '#8d78d4'], grass: { h: .15, n: .4, tip: '#ffffff' }, rim: ['#c4b0ff', 1.15], stars: 1.6, earth: 1, bloom: .5, expo: 1.0 },
};

const NOISE = /* glsl */`
float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float nn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return nn(p)*.5+nn(p*2.03+7.)*.28+nn(p*4.1+3.)*.15+nn(p*8.2)*.07; }`;
const GROUND = kind => /* glsl */`
#define W_${kind.toUpperCase()}
uniform vec3 gA,gB,gC,gD,uPonds[6],uIce[4]; uniform vec4 uGoal, uRing[4]; uniform vec2 uArena; uniform sampler2D tTr; uniform float uTime;
${NOISE}
float pondD(vec2 p){ float d=99.; for(int i=0;i<6;i++) if(uPonds[i].z>0.) d=min(d,length(p-uPonds[i].xy)-uPonds[i].z); return d; }
float iceD(vec2 p){ float d=99.; for(int i=0;i<4;i++) if(uIce[i].z>0.) d=min(d,length(p-uIce[i].xy)-uIce[i].z); return d; }
float tramp(vec2 p){ return texture2D(tTr,p/76.+.5).r; }
float cloudSh(vec2 p){
#if defined(W_ROOM)||defined(W_MOON)
  return 1.;
#else
  return mix(.66,1.,smoothstep(.36,.56,nn(p*.05+uTime*.05)*.65+nn(p*.13+uTime*.07)*.35));
#endif
}
float sandM(vec2 p){ return smoothstep(.50,.54,fbm(p*.075+3.7)+.35*smoothstep(4.5,2.5,length(p-uGoal.xy))+.3*smoothstep(1.6,.2,pondD(p))); }
vec2 yarnDir(vec2 p, out float edge, out float id){ vec2 q=p*.085, i=floor(q); float m=9.,m2=9.; vec2 b=i; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){ vec2 o=i+vec2(x,y); float d=length(o+vec2(hh(o),hh(o+5.))-q); if(d<m){m2=m;m=d;b=o;} else m2=min(m2,d);} edge=m2-m; id=hh(b+3.); float a=id*6.283; return vec2(cos(a),sin(a)); }
float bump(vec2 p){
#if defined(W_SAKURA)
  float r=min(pondD(p),length(p-uGoal.xy)-2.); return sandM(p)*sin(r*8.5)*.045*(1.-tramp(p));
#elif defined(W_SNOW)
  float ic=smoothstep(.2,-.3,iceD(p)); return mix(fbm(p*.9)*.5-tramp(p)*.4, nn(p*3.)*.02, ic);
#elif defined(W_MOON)
  float e,id; vec2 d=yarnDir(p,e,id); float ac=dot(p,vec2(-d.y,d.x))*4.6, al=dot(p,d); return abs(sin(ac))*.13+sin(al*9.+ac*2.)*.018-smoothstep(.12,.0,e)*.12-tramp(p)*.10;
#elif defined(W_ROOM)
  return 0.;
#else
  return fbm(p*1.3)*.2;
#endif
}
vec3 groundCol(vec2 p){
  float a=fbm(p*.13), b=fbm(p*.5+11.), tr=tramp(p), gd=length(p-uGoal.xy), pd=pondD(p); vec3 c;
#if defined(W_SAKURA)
  c=mix(gA,gB,smoothstep(.3,.7,a)); c=mix(c,gC,smoothstep(.45,.75,b)*.6); float s=sandM(p); float r=min(pd,gd-2.); c=mix(c,gD*(.93+.1*sin(r*8.5)*(1.-tr)),s); c=mix(c,c*.86,tr*.5); c+=vec3(.35,.12,.18)*smoothstep(.80,.9,nn(p*5.))*smoothstep(.4,.7,nn(p*.3+4.))*.7;
#elif defined(W_SNOW)
  c=mix(gA,gB,smoothstep(.3,.75,a)); c=mix(c,gC,smoothstep(.5,.8,b)); c=mix(c,gD*.86,tr*.75); float ic=iceD(p)+(nn(p*1.2)-.5)*.6, k=smoothstep(.15,-.1,ic); float cr=smoothstep(.035,.0,abs(nn(p*.9+2.)-.5))*.5+smoothstep(.02,.0,abs(nn(p*2.1+6.)-.5))*.35; c=mix(c,mix(vec3(.30,.58,.85),vec3(.55,.80,.96),b)+cr*.5+smoothstep(.35,.0,abs(ic+.25))*.25,k); c+=step(.9965,hh(floor(p*22.)))*(1.-k)*.9*(.5+.5*sin(uTime*3.+hh(floor(p*22.)+3.)*60.));
#elif defined(W_NIGHT)
  c=mix(gA,gB,smoothstep(.3,.7,a)); c=mix(c,gC,smoothstep(.4,.8,b)*.8); c=mix(c,gD,smoothstep(.56,.62,fbm(p*.09+8.))*.8); c=mix(c,gD*.8,smoothstep(4.6,2.6,gd+(b-.5)*2.)); c*=1.-.25*tr;
#elif defined(W_ROOM)
  vec2 q=p/uArena; float e=length(q); float an=atan(q.y,q.x);
  if(e<1.07){ c=gA*(.9+.2*b); float pet=.62+.07*cos(an*8.); c=mix(c,gB,smoothstep(.012,.0,abs(e-pet)-.05)); c=mix(c,gC,smoothstep(.008,.0,abs(e-pet)-.012)); c=mix(c,gC,smoothstep(.0,-.02,e-.25-.05*cos(an*12.))); c=mix(c,gB,smoothstep(.0,-.02,e-.19-.03*cos(an*6.))); c=mix(c,gC,smoothstep(.01,.0,abs(e-.93)-.055)); c=mix(c,gA*.8,smoothstep(.02,.0,abs(e-.93)-.02)*step(.0,sin(an*44.))); c=mix(c,gB*.9,smoothstep(.99,1.,e));
    vec2 m=fract(p*.32)-.5; float dm=abs(m.x)+abs(m.y); c=mix(c,gC*.95,smoothstep(.02,.0,abs(dm-.2)-.02)*smoothstep(.70,.74,e)*step(e,.86)); c*=1.-.18*tr; }
  else { vec2 w=vec2(p.x*.09,p.y*.42); float pl=floor(w.y); w.x+=hh(vec2(pl,1.)); float bd=hh(vec2(pl,floor(w.x))); c=gD*(.72+.5*bd)*(.85+.25*nn(vec2(p.x*.7,p.y*7.)+bd*30.)); c*=smoothstep(.0,.04,min(fract(w.y),1.-fract(w.y)))*.35+.65; c*=mix(.45,1.,smoothstep(1.06,1.2,e)); }
#elif defined(W_MOON)
  float ed,id; vec2 d=yarnDir(p,ed,id); float ac=dot(p,vec2(-d.y,d.x))*4.6, al=dot(p,d); c=mix(gA,gB,id); c=mix(c,gC,smoothstep(.55,.8,a)*.6); c*=.55+.5*abs(sin(ac)); c*=.9+.16*sin(al*9.+ac*2.); c*=mix(.5,1.,smoothstep(.0,.14,ed)); c=mix(c,c*.72,tr*.6);
#else
  c=mix(gA,gB,smoothstep(.3,.7,a)); c=mix(c,gC,smoothstep(.42,.75,b)*.75); c=mix(c,gD,smoothstep(4.4,2.5,gd+(b-.5)*2.4)*.9); c=mix(c,gD*1.15,smoothstep(.9,.1,pd+(b-.5))); c=mix(c,c*1.12,tr*.4);
#endif
#if defined(W_SNOW)||defined(W_SAKURA)||defined(W_NIGHT)
  c=mix(c,c*.55,smoothstep(.0,-.8,pd));
#endif
  return c;
}`;

/** Collects primitives into one vertex-coloured mesh. */
export class Builder {
  constructor() { this.g = []; }
  add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1, grad) {
    const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); const S = Array.isArray(s) ? s : [s, s, s];
    g.computeBoundingBox(); const bb = g.boundingBox, P = g.attributes.position, n = P.count, col = new Float32Array(n * 3), a = color.isColor ? color : C(color), b = grad ? (grad.isColor ? grad : C(grad)) : a, t = new THREE.Color();
    for (let i = 0; i < n; i++) { const k = (P.getY(i) - bb.min.y) / (bb.max.y - bb.min.y || 1); t.copy(a).lerp(b, k); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(new THREE.Matrix4().compose(V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V3(...S))); this.g.push(g); return this;
  }
  mesh(mat, shadow = true) { if (!this.g.length) return new THREE.Group(); const m = new THREE.Mesh(mergeGeometries(this.g), mat); m.castShadow = shadow; m.receiveShadow = shadow; return m; }
}
export const G = {
  box: (x = 1, y = 1, z = 1) => new THREE.BoxGeometry(x, y, z), sph: (r = 1, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b), ico: (r = 1, d = 1) => new THREE.IcosahedronGeometry(r, d),
  cyl: (a = 1, b = 1, h = 1, s = 14, o = false) => new THREE.CylinderGeometry(a, b, h, s, 1, o), cone: (r = 1, h = 1, s = 12) => new THREE.ConeGeometry(r, h, s), tor: (r = 1, t = .2, a = 10, b = 26, arc = 2 * PI) => new THREE.TorusGeometry(r, t, a, b, arc),
  /** pebbled box with soft corners */
  soft: (x, y, z, r = .12) => { const g = new THREE.BoxGeometry(x, y, z, 5, 5, 5), p = g.attributes.position, v = V3(), q = V3(), n = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); q.set(max(-x / 2 + r, min(x / 2 - r, v.x)), max(-y / 2 + r, min(y / 2 - r, v.y)), max(-z / 2 + r, min(z / 2 - r, v.z))); v.sub(q).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(q); p.setXYZ(i, v.x, v.y, v.z); } return g; },
  rock: (r, seed) => { let g = new THREE.IcosahedronGeometry(r, 3); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); const p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = .78 + .4 * n2(v.x * 1.7 / r + seed, v.y * 1.7 / r + v.z * 1.3 / r + seed * 3); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; },
};

export function canvasTex(w, h, draw, opt = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = opt.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

const leafTex = kind => canvasTex(128, 128, (c, w) => {
  const r = rng(kind === 'sakura' ? 5 : 9);
  for (let i = 0; i < (kind === 'sakura' ? 26 : 34); i++) {
    const a = r() * 6.3, d = Math.sqrt(r()) * w * .38, x = w / 2 + cos(a) * d, y = w / 2 + sin(a) * d, v = 175 + floor(r() * 80); c.save(); c.translate(x, y); c.rotate(r() * 6.3); c.fillStyle = `rgb(${v},${v},${v})`;
    if (kind === 'sakura') for (let k = 0; k < 5; k++) { c.rotate(1.2566); c.beginPath(); c.ellipse(0, -7, 5, 7.5, 0, 0, 7); c.fill(); }
    else if (kind === 'wool') { c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill(); }
    else { c.beginPath(); c.moveTo(0, -14); c.quadraticCurveTo(10, -2, 0, 14); c.quadraticCurveTo(-10, -2, 0, -14); c.fill(); }
    c.restore();
  }
});

export class World {
  constructor(scene, q) {
    this.scene = scene; this.q = q; this.root = new THREE.Group(); scene.add(this.root);
    this.TN = 256; this.tr = new Uint8Array(this.TN ** 2); this.trF = new Float32Array(this.TN ** 2);
    this.trTex = new THREE.DataTexture(this.tr, this.TN, this.TN, THREE.RedFormat); this.trTex.magFilter = this.trTex.minFilter = THREE.LinearFilter;
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(q.shadow, q.shadow); const s = this.sun.shadow.camera; s.left = -34; s.right = 34; s.top = 26; s.bottom = -26; s.near = 1; s.far = 90; this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .045; this.sun.shadow.radius = 3;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1); this.lamp = new THREE.PointLight('#ffb45a', 0, 15, 1.4);
    this.lamp2 = new THREE.PointLight('#ffd08a', 0, 17, 1.3); scene.add(this.sun, this.sun.target, this.hemi, this.lamp, this.lamp2);
    this.u = { uTime: { value: 0 }, tTr: { value: this.trTex }, uGoal: { value: new THREE.Vector4() }, uRing: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uArena: { value: new THREE.Vector2(26, 16) }, uPonds: { value: [] }, uIce: { value: [] }, uDogs: { value: [0, 1, 2, 3, 4].map(() => V3(0, -99, 0)) }, uTip: { value: C('#fff') }, uH: { value: .5 }, uSunC: { value: C('#fff') }, uSunV: { value: V3(0, 1, 0) } };
    for (const k of 'ABCD') this.u['g' + k] = { value: C('#fff') };
    this.anim = []; this.ringI = 0; this.leaf = { tree: leafTex('leaf'), sakura: leafTex('sakura'), wool: leafTex('wool') };
    this.sky = this.makeSky(); scene.add(this.sky);
  }

  height(x, z) {
    const L = this.L; let h = (n2(x * .11 + 4, z * .11 + 9) - .5) * .55;
    const e = hypot(x / L.rx, z / L.rz), out = sst(1.12, 2.6, e);
    if (this.kind === 'room') h = 0;
    else h += out * (n2(x * .05 + 9, z * .05 + 2) * 5.5 + n2(x * .16, z * .16) * 1.4) * sst(16, -6, z) * (this.kind === 'moon' ? .7 : 1);
    for (const p of this.ponds) h -= sst(p.r + .5, p.r - 1.1, hypot(x - p.x, z - p.z)) * 1.25;
    for (const p of this.icy) h = h + (-.06 - h) * sst(p.r + 1.5, p.r - .5, hypot(x - p.x, z - p.z));
    return h * (1 - sst(4.2, 2.6, hypot(x - this.g0.x, z - this.g0.z)));
  }

  clear() { this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); }); this.root.clear(); this.anim = []; }

  build(kind, sim) {
    this.clear(); const L = this.L = sim.L, K = this.K = LOOK[kind], r = this.r = rng(77 + (L.id | 0)); this.kind = kind; this.sim = sim;
    this.ponds = sim.ponds; this.icy = sim.ice; this.g0 = L.goal.ax ? { x: 999, z: 999 } : sim.goal; this.tr.fill(0); this.trF.fill(0);
    const u = this.u, pad = (a, n) => Array.from({ length: n }, (_, i) => a[i] ? V3(a[i].x, a[i].z, a[i].r) : V3(0, 0, -1));
    u.uPonds.value = pad(this.ponds, 6); u.uIce.value = pad(this.icy, 4); u.uArena.value.set(L.rx, L.rz); u.uGoal.value.set(L.goal.ax ? 999 : sim.goal.x, L.goal.ax ? 999 : sim.goal.z, 0, 0); 'ABCD'.split('').forEach((k, i) => u['g' + k].value.set(K.g[i])); u.uTip.value.set(K.grass.tip); u.uH.value = K.grass.h; u.uRing.value.forEach(v => v.set(0, 0, 0, 0));
    this.sun.color.set(K.sun); this.sun.intensity = K.sunI; this.sun.position.set(...K.dir).multiplyScalar(1.7); this.hemi.color.set(K.hemi[0]); this.hemi.groundColor.set(K.hemi[1]); this.hemi.intensity = K.hemi[2]; u.uSunC.value.set(K.sun);
    this.scene.fog = new THREE.Fog(K.fog[0], K.fog[1], K.fog[2]); this.lamp.intensity = kind === 'night' ? 46 : 0; this.lamp2.intensity = kind === 'night' ? 60 : 0;
    const s = this.sky.material.uniforms; ['top', 'mid', 'hor'].forEach((k, i) => s[k].value.set(K.sky[i])); s.opt.value.set(K.clouds || 0, K.stars || 0, K.aurora || 0, (K.moon ? 1 : 0) + (K.earth ? 2 : 0)); s.sunC.value.set(K.sun); this.sky.visible = true;
    this.ground(); this.grass(); this.B = new Builder(); this.E = new Builder(); this.cards = { tree: [], sakura: [], wool: [] };
    for (const o of sim.obst) this.prop(o.kind, o.x, o.z, o.r, r); this.scenery(kind, r);
    this.matL = new THREE.MeshLambertMaterial({ vertexColors: true }); const m = this.B.mesh(this.matL), e = this.E.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }), false); this.root.add(m, e);
    for (const k in this.cards) if (this.cards[k].length) this.root.add(this.foliage(this.cards[k], this.leaf[k])); if (this.ponds.length) this.water();
  }

  patch(mat, vert, frag, key) { mat.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); vert(s); frag(s); }; mat.customProgramCacheKey = () => key + this.kind; return mat; }

  ground() {
    const S = this.q.low ? 110 : 190, g = new THREE.PlaneGeometry(190, 170, S, S); g.rotateX(-PI / 2); g.translate(0, 0, -18); const p = g.attributes.position, n = g.attributes.normal, e = .25;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = this.height(x, z); p.setY(i, h); const v = V3(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    const kind = this.kind, m = this.patch(new THREE.MeshLambertMaterial(), s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=transformed;'); }, s => {
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform vec3 uSunC, uSunV;\n' + GROUND(kind)).replace('#include <color_fragment>', 'vec3 gc=groundCol(vW.xz)*cloudSh(vW.xz); diffuseColor.rgb=gc;')
        .replace('#include <normal_fragment_maps>', `{ vec2 p=vW.xz; float b0=bump(p), e=.05; vec2 gr=vec2(bump(p+vec2(e,0.))-b0,bump(p+vec2(0.,e))-b0)/e; normal=normalize(normal-(viewMatrix*vec4(gr.x,0.,gr.y,0.)).xyz); }`)
        .replace('#include <emissivemap_fragment>', `#ifdef W_SNOW
          { float k=smoothstep(.1,-.2,iceD(vW.xz)); vec3 v=normalize(vViewPosition), h=normalize(v+uSunV); totalEmissiveRadiance+=k*(pow(max(dot(normal,h),0.),90.)*uSunC*1.6+pow(1.-max(dot(v,normal),0.),3.)*vec3(.5,.5,.7)); }
        #endif
        #ifdef W_ROOM
          { if(length(vW.xz/uArena)>1.07){ vec3 v=normalize(vViewPosition), h=normalize(v+uSunV); totalEmissiveRadiance+=pow(max(dot(normal,h),0.),40.)*uSunC*.35; } }
        #endif`);
    }, 'gnd'); const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false; this.root.add(mesh);
  }

  grass() {
    const K = this.K.grass, L = this.L, r = rng(5), N = floor(this.q.grass * K.n), pos = [], rnd = [], blade = [], up = [], idx = [], fine = this.kind === 'room' || this.kind === 'moon';
    for (let b = 0, nb = this.q.low ? 3 : 5; b < nb; b++) {
      const a = b / nb * 6.28 + b, w = fine ? .035 : .045, lean = .16 + .1 * (b % 3), hh = .7 + .3 * ((b * 7 % 5) / 4), ox = cos(a) * .09, oz = sin(a) * .09, dx = -sin(a) * w, dz = cos(a) * w, o = blade.length / 3;
      for (const [t, k] of [[0, 1], [.5, .8], [1, 0]]) { const y = t * hh, q = lean * t * t; blade.push(ox + dx * k + cos(a) * q, y, oz + dz * k + sin(a) * q, ox - dx * k + cos(a) * q, y, oz - dz * k + sin(a) * q); }
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
    }
    for (let i = 0; i < N; i++) {
      let x, z; const inn = r() < .8; if (inn) { const a = r() * 6.2832, q = Math.sqrt(r()) * 1.12; x = cos(a) * q * L.rx; z = sin(a) * q * L.rz; } else { x = (r() - .5) * 100; z = -r() * 52 + 22; }
      const e = hypot(x / L.rx, z / L.rz); if (this.kind === 'room' && e > 1.05) continue; if (this.ponds.some(p => hypot(x - p.x, z - p.z) < p.r + .1) || this.icy.some(p => hypot(x - p.x, z - p.z) < p.r + .3)) continue;
      pos.push(x, this.height(x, z) - .02, z, .65 + r() * .6 + (e > 1.02 && !fine ? .35 : 0)); rnd.push(r() * 6.28, r());
    }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(blade.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(pos), 4)); g.setAttribute('iR', new THREE.InstancedBufferAttribute(new Float32Array(rnd), 2)); g.instanceCount = pos.length / 4;
    const kind = this.kind, m = this.patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iP; attribute vec2 iR; varying vec3 vG; varying float vT; uniform float uH;\n' + GROUND(kind))
        .replace('#include <begin_vertex>', /* glsl */`float c0=cos(iR.x), s0=sin(iR.x); vec3 q=position; q.xz=mat2(c0,s0,-s0,c0)*q.xz; float t=position.y; q*=vec3(1.,uH,1.)*iP.w; vec2 bp=iP.xz;
          float tr=tramp(bp); float sm=1.;
          #ifdef W_SAKURA
          sm=1.-sandM(bp); 
          #endif
          #if defined(W_MEADOW)||defined(W_NIGHT)
          sm=smoothstep(2.4,4.6,length(bp-uGoal.xy)+nn(bp)*1.5);
          #endif
          float wind=(nn(bp*.16+vec2(uTime*.9,uTime*.4))-.35)*.9+sin(uTime*3.+iR.y*20.+bp.x)*.09;
          #if defined(W_ROOM)||defined(W_MOON)
          wind*=.12;
          #endif
          q.y*=(1.-.72*tr)*sm; q.xz*=1.+tr*.9; q.xz+=vec2(wind,wind*.4)*t*t*uH*iP.w;
          for(int i=0;i<4;i++) if(uRing[i].w>0.){ vec2 d=bp-uRing[i].xy; float l=length(d)+.01; float w=exp(-pow((l-uRing[i].z)*.9,2.))*uRing[i].w; q.xz+=d/l*w*t*uH*1.7; q.y*=1.-.45*w; }
          vG=groundCol(bp)*cloudSh(bp)*(.86+.28*iR.y); vT=t; vec3 transformed=iP.xyz+q;`);
    }, s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG; varying float vT; uniform vec3 uTip;').replace('#include <color_fragment>', `diffuseColor.rgb=mix(vG*.62, vG*mix(vec3(1.),uTip,.55)*1.32, vT);`).replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); }, 'grs');
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false; this.root.add(mesh);
  }

  foliage(list, tex) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('normal', q.attributes.normal); g.setAttribute('uv', q.attributes.uv);
    g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(o => [o.x, o.y, o.z, o.s])), 4)); g.setAttribute('iN', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(o => o.n)), 3)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(o => [o.c.r, o.c.g, o.c.b])), 3)); g.instanceCount = list.length;
    const v = (s, d) => { s.uniforms.uTime = this.u.uTime; s.uniforms.uDogs = this.u.uDogs; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iC; attribute vec3 iN, iK; uniform float uTime; varying vec3 vK, vWP;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=iN; vK=iK;')
      .replace('#include <begin_vertex>', `vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); float a=iC.x*7.+iC.y*5.+sin(uTime*1.3+iC.x+iC.z)*.09, ca=cos(a), sa=sin(a); vec2 q=mat2(ca,sa,-sa,ca)*position.xy*iC.w; vec3 transformed=iC.xyz+R*q.x+U*q.y+iN*.0; transformed.x+=sin(uTime*1.1+iC.y+iC.z)*.05*iC.y*.3; vWP=transformed;`); };
    const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .5 }); m.onBeforeCompile = s => { v(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vK, vWP; uniform vec3 uDogs[5];').replace('#include <color_fragment>', `diffuseColor.rgb*=vK; { float ho=1.; for(int i=0;i<5;i++){ vec3 a=cameraPosition, ab=uDogs[i]-a, ap=vWP-a; float k=dot(ap,ab)/dot(ab,ab), w=i==4?1.7:0.; if(k<.985&&uDogs[i].y>-9.) ho=min(ho,smoothstep(1.1+w,2.5+w,length(ap-ab*k))); } if(ho<.98){ float dz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(dz>ho+.12) discard; } }`).replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*pow(1.-abs(dot(normalize(vViewPosition),normal)),2.)*.22;'); }; m.customProgramCacheKey = () => 'fol';
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; const d = mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .5 }); d.onBeforeCompile = s => v(s, 1); d.customProgramCacheKey = () => 'fold'; return mesh;
  }
  blob(set, x, y, z, R, c1, c2, r, n = 46, sy = .8, size = 1) {
    n = floor(n * (this.q.low ? .5 : 1)); const a = C(c1), b = C(c2);
    for (let i = 0; i < n; i++) { const u = 1 - 2 * (i + .5) / n, f = i * 2.39996, q = Math.sqrt(1 - u * u), nx = cos(f) * q, ny = u, nz = sin(f) * q, k = .78 + r() * .28; this.cards[set].push({ x: x + nx * R * k, y: y + ny * R * sy * k, z: z + nz * R * k, s: R * (.85 + r() * .4) * size * (this.q.low ? 1.3 : 1), n: [nx, ny * .8 + .35, nz], c: a.clone().lerp(b, sst(-1, 1, ny) * .85 + r() * .15) }); }
  }

  water() {
    const g = mergeGeometries(this.ponds.map(p => { const c = new THREE.CircleGeometry(p.r + .7, 40); c.rotateX(-PI / 2); c.translate(p.x, -.3, p.z); return c; })), K = this.K;
    const m = new THREE.ShaderMaterial({ transparent: true, uniforms: { ...this.u, skyC: { value: C(K.sky[1]) }, deep: { value: C(this.kind === 'night' ? '#141a4a' : '#1c6f86') }, shal: { value: C(this.kind === 'night' ? '#3a4a8c' : '#6fd3cb') } }, vertexShader: `varying vec3 vW; varying vec3 vV; void main(){ vec3 transformed=position; vW=position; vec4 mvPosition=modelViewMatrix*vec4(position,1.); mvPosition.xyz-=(viewMatrix*vec4(0.,1.,0.,0.)).xyz*${CURVE}*dot(mvPosition.xz,mvPosition.xz); vV=cameraPosition-position; gl_Position=projectionMatrix*mvPosition; }`,
      fragmentShader: `varying vec3 vW; varying vec3 vV; uniform vec3 skyC, deep, shal, uSunC, uPonds[6]; uniform vec4 uRing[4]; uniform float uTime; ${NOISE}
      float wv(vec2 p){ return nn(p*1.6+uTime*.35)*.5+nn(p*3.1-uTime*.5)*.3; }
      void main(){ vec2 p=vW.xz; float d=99.; for(int i=0;i<6;i++) if(uPonds[i].z>0.) d=min(d,length(p-uPonds[i].xy)-uPonds[i].z); float e=.08,b=wv(p); vec3 n=normalize(vec3((b-wv(p+vec2(e,0.)))*1.6,1.*e*6.,(b-wv(p+vec2(0.,e)))*1.6)); vec3 v=normalize(vV); float fr=pow(1.-max(dot(n,v),0.),2.6);
      vec3 c=mix(shal,deep,smoothstep(-.2,-2.2,d)); c=mix(c,skyC*1.1,clamp(fr*1.1+.12,0.,.85)); vec3 h=normalize(v+normalize(vec3(-.5,.75,.35))); c+=uSunC*pow(max(dot(n,h),0.),120.)*2.2; float caus=smoothstep(.08,.0,abs(nn(p*2.4+uTime*.3)-nn(p*2.4-uTime*.25+9.))); c+=caus*.10; float fo=smoothstep(.10,.0,abs(d+.32+.12*sin(uTime*1.4+nn(p*2.)*6.)))+smoothstep(.16,.0,abs(d+.02)); c=mix(c,vec3(1.),clamp(fo*.75,0.,.85)); gl_FragColor=vec4(c,mix(.95,.72,smoothstep(-1.5,0.,d))); }` });
    const w = new THREE.Mesh(g, m); w.renderOrder = 1; this.root.add(w);
  }

  makeSky() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { top: { value: C('#fff') }, mid: { value: C('#fff') }, hor: { value: C('#fff') }, sunC: { value: C('#fff') }, opt: { value: new THREE.Vector4() }, uTime: this.u?.uTime || { value: 0 }, uHor: { value: .3 } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); }',
      fragmentShader: `varying vec3 vD; uniform vec3 top, mid, hor, sunC; uniform vec4 opt; uniform float uTime, uHor; ${NOISE}
      void main(){ vec3 d=normalize(vD); float el=d.y/length(d.xz)+uHor, az=atan(d.x,-d.z); vec3 c=mix(hor,mid,smoothstep(-.01,.17,el)); c=mix(c,top,smoothstep(.12,.75,el)); vec2 q=vec2(az,el);
        if(opt.x>0.){ vec2 u=vec2(az*2.6+uTime*.006,el*7.); float f0=fbm(u*1.1), f=f0+.35*nn(u*.6+3.); float cl=smoothstep(.68,.80,f)*smoothstep(.0,.05,el); float lit=smoothstep(-.14,.12,f0-fbm(u*1.1+vec2(.08,.34))+.02); c=mix(c,mix(mix(mid,hor,.55)*1.05,vec3(1.75)*mix(vec3(1.),sunC,.45),lit),cl*.92*opt.x); }
        if(opt.y>0.){ vec2 g=q*vec2(46.,46.), i=floor(g); float s=hh(i); vec2 o=vec2(hh(i+3.),hh(i+7.))*.7+.15; float st=smoothstep(.09,.0,length(fract(g)-o))*step(.80,s)*(.5+.5*sin(uTime*(1.+s*3.)+s*90.)); c+=st*opt.y*smoothstep(.02,.16,el)*mix(vec3(1.,.8,.6),vec3(.7,.85,1.),hh(i+9.))*1.6; }
        if(opt.z>0.){ for(int k=0;k<3;k++){ float fk=float(k); float w=.16+fk*.09+.07*sin(az*2.3+fk*2.+uTime*.11)+.035*sin(az*6.1-uTime*.17+fk); float h=el-w; float ray=.55+.45*nn(vec2(az*22.+fk*9.,uTime*.35)); c+=mix(vec3(.12,1.,.58),vec3(.65,.25,1.),smoothstep(.0,.22,h)+.2*fk)*smoothstep(-.012,.02,h)*exp(-h*9.)*ray*.62*opt.z; } }
        if(mod(opt.w,2.)>.5){ vec2 m=(q-vec2(.34,.19))*vec2(1.,1.); float r=length(m); float cr=fbm(m*22.+4.); vec3 mc=vec3(1.35,1.22,.92)*(.74+.42*cr); float ears=min(length((m-vec2(-.075,.095))*vec2(1.,1.)),length((m-vec2(.075,.095)))); c=mix(c,mc,smoothstep(.125,.120,r)); c+=vec3(.55,.42,.75)*exp(-max(r-.12,0.)*13.)*.6; float cl=smoothstep(.5,.75,fbm(vec2(az*3.+uTime*.012,el*13.))); c=mix(c,vec3(.10,.06,.2),cl*.62*smoothstep(.5,.0,abs(el-.13))); }
        if(opt.w>1.5){ float nb=fbm(q*vec2(2.2,3.6)+2.); c+=mix(vec3(.5,.1,.5),vec3(.1,.25,.7),nn(q*3.+7.))*smoothstep(.45,.85,nb)*.6; vec2 m=q-vec2(-.46,.22); float r=length(m); float z=sqrt(max(0.,1.-r*r/.0145)); vec2 sp=m/.12/(.6+z*.5)+vec2(uTime*.012,0.); float land=smoothstep(.50,.54,fbm(sp*1.7+1.)); vec3 ec=mix(vec3(.05,.24,.62),vec3(.16,.5,.2),land); ec=mix(ec,vec3(1.),smoothstep(.52,.68,fbm(sp*2.6+vec2(uTime*.02,5.)))*.85); ec*=smoothstep(-.6,.7,dot(normalize(vec3(m,z*.12)),normalize(vec3(-.7,.5,.5))))*1.25; c=mix(c,ec,smoothstep(.121,.118,r)); c+=vec3(.25,.55,1.)*exp(-abs(r-.12)*46.)*.65*step(.117,r); }
        gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace('gl_FragColor=vec4(c,1.); #include', 'gl_FragColor=vec4(c,1.);\n#include') });
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10; return s;
  }

  // ------------------------------------------------------------ props
  trunk(x, z, h, r0, c1, c2, r, lean = .3) { let px = x, py = this.height(x, z) - .1, pz = z; const a = r() * 6.3, n = 5; for (let i = 0; i < n; i++) { const k = (i + 1) / n, nx = x + cos(a) * lean * k * k, ny = this.height(x, z) - .1 + h * k, nz = z + sin(a) * lean * k * k; this.limb(px, py, pz, nx, ny, nz, r0 * (1 - .13 * i), r0 * (1 - .13 * (i + 1)), c1, c2); px = nx; py = ny; pz = nz; } return [px, py, pz]; }
  limb(ax, ay, az, bx, by, bz, r0, r1, c1, c2 = c1) { const a = V3(ax, ay, az), b = V3(bx, by, bz), d = b.clone().sub(a), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q); this.B.add(G.cyl(r1, r0, l * 1.06, 9), c1, a.add(b).multiplyScalar(.5).toArray(), [e.x, e.y, e.z], 1, c2); }
  prop(kind, x, z, R, r, S = 1) {
    const B = this.B, y = this.height(x, z), T = r() * 6.3;
    switch (kind) {
      case 'tree': { const [a, b, c] = this.trunk(x, z, 2.1 * S, .3 * S, '#6b4a2f', '#8a6440', r); for (let i = 0; i < 6; i++) { const t = i / 5 * 6.28 + T, q = i ? .95 * S : 0; this.blob('tree', a + cos(t) * q, b + (i ? .35 + r() * .5 : 1.25) * S, c + sin(t) * q, (i ? .95 : 1.1) * S, '#2f7a2c', '#a6d848', r, 34); } break; }
      case 'sakura': { const [a, b, c] = this.trunk(x, z, 1.9 * S, .27 * S, '#4a3230', '#6e4c45', r, .7); for (let i = 0; i < 7; i++) { const t = i / 6 * 6.28 + T, q = i ? 1.25 * S : 0, bx = a + cos(t) * q, by = b + (i ? .3 + r() * .5 : 1.0) * S, bz = c + sin(t) * q; if (i) this.limb(a, b - .3, c, bx, by - .2, bz, .1 * S, .05 * S, '#5a3e3a'); this.blob('sakura', bx, by, bz, (i ? .9 : 1.05) * S, '#d8567f', '#ffd3e0', r, 32, .7); } break; }
      case 'pine': { B.add(G.cyl(.16 * S, .24 * S, 1 * S), '#5a3d2b', [x, y + .4 * S, z]); for (let i = 0; i < 4; i++) { const q = (1.35 - i * .29) * S, h = 1.25 * S; const g = G.cone(q, h, 14), p = g.attributes.position; for (let j = 0; j < p.count; j++) if (p.getY(j) < -h * .4) { const a = atan2(p.getX(j), p.getZ(j)), k = 1 + .13 * sin(a * 7 + i); p.setX(j, p.getX(j) * k); p.setZ(j, p.getZ(j) * k); p.setY(j, p.getY(j) - .12 * sin(a * 7 + i) * S); } B.add(g, '#1f5a48', [x, y + (1.15 + i * .72) * S, z], [0, T + i, 0], 1, '#4c9478'); B.add(G.cone(q * .74, h * .62, 14), '#e3edff', [x, y + (1.15 + i * .72 + .235) * S, z], [0, T + i, 0], 1, '#ffffff'); } break; }
      case 'deadtree': { const [a, b, c] = this.trunk(x, z, 2.2 * S, .3 * S, '#241b33', '#3b2d50', r, .8); const br = (px, py, pz, an, l, t, d) => { const nx = px + cos(an) * l * .8, ny = py + l * .62, nz = pz + sin(an) * l * .8; this.limb(px, py, pz, nx, ny, nz, t, t * .55, '#33274a'); if (d) for (let i = 0; i < 2; i++) br(nx, ny, nz, an + (r() - .5) * 2.4, l * .68, t * .55, d - 1); }; for (let i = 0; i < 4; i++) br(a, b - r() * .7, c, i * 1.57 + T, 1.0 * S, .13 * S, 2); break; }
      case 'rock': { const c = { snow: ['#7f8cab', '#ffffff'], night: ['#3c3654', '#6a628c'], sakura: ['#6f7468', '#a9b08e'] }[this.kind] || ['#83878c', '#b9bfae']; B.add(G.rock(R * 1.12, T), c[0], [x, y + R * .3, z], [0, T, 0], [1, .8, 1], c[1]); B.add(G.rock(R * .5, T + 2), c[0], [x + cos(T) * R, y + R * .1, z + sin(T) * R], [0, T, 0], [1, .8, 1], c[1]); break; }
      case 'hay': { const ha = (r() - .5) * 1.2, dx = sin(ha), dz = cos(ha), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(dx, 0, dz))), er = [e.x, e.y, e.z]; B.add(G.cyl(1, 1, 1.5, 26), '#d8a63f', [x, y + .92, z], er, 1, '#eec05a'); for (const s of [-1, 1]) for (let i = 1; i < 5; i++) B.add(G.tor(i * .22, .04, 6, 24), i & 1 ? '#b9852c' : '#f3d27a', [x + dx * s * .76, y + .92, z + dz * s * .76], [0, ha, 0]); for (const s of [-.4, .4]) B.add(G.tor(1.01, .035, 6, 28), '#8a6420', [x + dx * s, y + .92, z + dz * s], [0, ha, 0]); break; }
      case 'lantern': B.add(G.cyl(.3, .4, .25, 6), '#8d8f8a', [x, y + .1, z]).add(G.cyl(.13, .17, .9, 6), '#9a9c96', [x, y + .65, z]).add(G.cyl(.38, .24, .18, 6), '#8d8f8a', [x, y + 1.15, z]).add(G.cone(.58, .42, 6), '#6f736c', [x, y + 1.88, z], [0, 0, 0], 1, '#a3a79c').add(G.sph(.1), '#8d8f8a', [x, y + 2.12, z]); this.E.add(G.box(.4, .4, .4), C('#ffb85c').multiplyScalar(2.2), [x, y + 1.44, z], [0, T, 0]); for (let i = 0; i < 4; i++) B.add(G.box(.07, .46, .07), '#7c807a', [x + cos(i * 1.57 + T) * .3, y + 1.44, z + sin(i * 1.57 + T) * .3]); break;
      case 'snowman': { const t = r() - .5; B.add(G.sph(.85), '#dfe9fb', [x, y + .6, z], [0, 0, 0], [1, .9, 1], '#fff').add(G.sph(.6), '#e6eefc', [x, y + 1.6, z], [0, 0, 0], 1, '#fff').add(G.sph(.43), '#e9f0fd', [x, y + 2.4, z], [0, 0, 0], 1, '#fff').add(G.cone(.08, .5, 8), '#ff8a2b', [x + sin(t) * .55, y + 2.4, z + cos(t) * .55], [PI / 2, 0, -t]).add(G.cyl(.32, .32, .42, 16), '#23232e', [x, y + 2.98, z], [.1, 0, .1]).add(G.cyl(.52, .52, .06, 18), '#23232e', [x, y + 2.76, z], [.1, 0, .1]).add(G.cyl(.33, .33, .1, 16), '#d8232a', [x, y + 2.84, z], [.1, 0, .1]).add(G.tor(.42, .1, 8, 20), '#d8232a', [x, y + 2.03, z], [PI / 2, 0, 0]).add(G.box(.16, .6, .08), '#d8232a', [x + .25, y + 1.75, z + .52], [.2, .3, .1]); for (const s of [-1, 1]) { B.add(G.sph(.055, 8, 6), '#15151c', [x + sin(t + s * .35) * .4, y + 2.52, z + cos(t + s * .35) * .4]); this.limb(x + s * .5, y + 1.7, z, x + s * 1.25, y + 2.25, z + .1, .045, .03, '#5a3d2b'); } for (let i = 0; i < 3; i++) B.add(G.sph(.055, 8, 6), '#15151c', [x + sin(t) * .6, y + 1.35 + i * .25, z + cos(t) * (.6 - i * .02)]); break; }
      case 'grave': { const t = (r() - .5) * .8, l = (r() - .5) * .25, k = r(), col = '#6d6a86', top = '#a5a2c0'; if (k < .3) B.add(G.soft(.26, 1.5, .22, .05), col, [x, y + .7, z], [l, t, l], 1, top).add(G.soft(.9, .26, .22, .05), col, [x, y + .98, z], [l, t, l], 1, top); else B.add(G.soft(.95, 1.1, .26, .1), col, [x, y + .45, z], [l, t, l], 1, top).add(G.cyl(.46, .46, .25, 20), top, [x, y + 1.0, z], [PI / 2 + l, 0, -t]); B.add(G.ico(.5, 2), '#3a3350', [x, y - .15, z + .7], [0, t, 0], [1.1, .4, 1.4]); break; }
      case 'pumpkin': { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; B.add(G.sph(.42, 12, 10), '#c9510f', [x + cos(a) * .3, y + .45, z + sin(a) * .3], [0, -a, 0], [.85, 1.05, .62], '#ff962e'); } B.add(G.cyl(.05, .09, .3, 8), '#4e6b2a', [x, y + .98, z], [.2, 0, .3]); const t = (r() - .5) * .9, g = C('#ffb02e').multiplyScalar(3.2), f = (u, v, s, sh) => this.E.add(sh, g, [x + sin(t + u) * .665, y + v, z + cos(t + u) * .665], [0, t + u, 0], s); for (const s of [-1, 1]) f(s * .34, .6, [.13, .15, .13], G.cone(1, 1.6, 3)); f(0, .46, [.06, .07, .1], G.cone(1, 1.4, 3)); for (let i = -3; i < 4; i++) f(i * .15, .28 + abs(i) * .035, [.055, .065 + (i & 1) * .03, .1], G.box(1.9, 1.7, 1)); break; }
      case 'block': { const c = ['#e5484d', '#3d8bf2', '#f2b632', '#43b56a', '#a45de0'], k = floor(r() * 5), t = r() * 1.5; B.add(G.soft(1.9, 1.9, 1.9, .16), c[k], [x, y + .95, z], [0, t, 0]); for (let i = 0; i < 4; i++) { const a = t + i * PI / 2; B.add(G.soft(1.35, 1.35, .1, .05), '#fff4dc', [x + sin(a) * .93, y + .95, z + cos(a) * .93], [0, a, 0]).add([G.cyl(.38, .38, .1, 20), G.box(.65, .65, .1), G.cone(.45, .1, 3), G.tor(.3, .09, 6, 20)][(i + k) % 4], c[(k + i + 1) % 5], [x + sin(a) * .97, y + .95, z + cos(a) * .97], [(i + k) % 4 % 2 ? 0 : PI / 2, (i + k) % 4 % 2 ? a : 0, (i + k) % 4 % 2 ? 0 : -a], 1); } if (r() < .5) B.add(G.soft(1.3, 1.3, 1.3, .12), c[(k + 2) % 5], [x + .1, y + 2.55, z], [0, t + .6, 0]); break; }
      case 'yarn': { const c = ['#ff7eb6', '#6fd6c9', '#b995ff', '#ffb35c'][floor(r() * 4)], d = C(c).multiplyScalar(.6); B.add(G.sph(1.2, 20, 16), d, [x, y + 1.15, z]); for (let i = 0; i < 26; i++) B.add(G.tor(1.19, .065, 5, 30), C(c).offsetHSL(0, 0, (r() - .5) * .12), [x, y + 1.15, z], [r() * 6, r() * 6, r() * 6]); for (let i = 0; i < 18; i++) { const u = i / 18; B.add(G.sph(.075, 6, 5), c, [x + 1.2 + u * 3, y + .06, z + sin(u * 8) * .6], [0, 0, 0], [1.9, 1, 1]); } break; }
      case 'loop': { const c = ['#d9caff', '#ff9fd0', '#8fe3ff'][floor(r() * 3)]; for (let i = 0; i < 3; i++) B.add(G.tor(.75 + i * .07, .13, 8, 22, PI), C(c).offsetHSL(0, 0, -.04 * i), [x, y - .05, z + (i - 1) * .27], [0, T * .2 + .2 * i, 0]); break; }
      case 'crater': { const c = ['#ff8f6b', '#6fb7ff', '#ffd166', '#8be28b'][floor(r() * 4)]; B.add(G.cyl(1.7, 1.75, .16, 30), c, [x, y + .02, z]).add(G.tor(1.55, .14, 8, 34), C(c).multiplyScalar(1.1), [x, y + .1, z], [PI / 2, 0, 0]); for (let i = 0; i < 4; i++) B.add(G.cyl(.23, .23, .03, 14), '#2a1a4a', [x + cos(i * 1.57 + T) * .55, y + .115, z + sin(i * 1.57 + T) * .55]); break; }
      case 'xmas': break; // animated, lives in actors.js
    }
  }
  ringXZ(k, n, f) { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, x = cos(a) * this.L.rx * k, z = sin(a) * this.L.rz * k; f(x, z, atan2(-(this.L.rz * k) * 0 + this.L.rz * cos(a), -this.L.rx * sin(a)), i, a); } }

  scenery(kind, r) {
    const B = this.B, E = this.E, L = this.L, H = (x, z) => this.height(x, z);
    const outside = (n, f, k0 = 1.18, k1 = 2, back = 1) => { for (let i = 0, t = 0; i < n && t < n * 9; t++) { const a = r() * 6.28, k = k0 + r() * (k1 - k0), x = cos(a) * L.rx * k, z = sin(a) * L.rz * k; if (z > L.rz * .75 && back) continue; if (z < 0 && abs(x - 9) < 9 && back) continue; f(x, z, i++); } };
    const fence = (post, rail, h, n, k = 1.045) => { const P = []; this.ringXZ(k, n, (x, z) => P.push([x, H(x, z), z])); P.forEach(([x, y, z], i) => { post(x, y, z, i); const q = P[(i + 1) % n]; rail(x, y, z, ...q, i); }); };
    if (kind === 'meadow') {
      fence((x, y, z) => B.add(G.soft(.2, 1.15, .2, .05), '#b98b5b', [x, y + .5, z], [0, r(), (r() - .5) * .08], 1, '#e8c79a'), (x, y, z, a, b, c) => { for (const h of [.45, .85]) this.limb(x, y + h, z, a, b + h + (r() - .5) * .06, c, .06, .06, '#d9b384'); }, 1, 54);
      outside(this.q.low ? 14 : 34, (x, z) => this.prop('tree', x, z, 1, r, 1 + r() * .7), 1.22, 2.3);
      const fl = ['#ff6b8b', '#ffffff', '#ffd23f', '#b88cff', '#ff9d3f']; for (let i = 0; i < (this.q.low ? 90 : 260); i++) { const cl = i % 26, a = h2(cl, 1) * 6.28, k = .3 + h2(cl, 2) * .75, x = cos(a) * L.rx * k + (r() - .5) * 4.5, z = sin(a) * L.rz * k + (r() - .5) * 3.5; if (hypot(x - this.g0.x, z - this.g0.z) < 4) continue; const y = H(x, z), h = .34 + r() * .24, c = fl[cl % 5]; B.add(G.cyl(.012, .015, h, 4), '#4f8a2c', [x, y + h / 2, z]); for (let p = 0; p < 5; p++) B.add(G.ico(.075, 0), c, [x + cos(p * 1.257) * .075, y + h, z + sin(p * 1.257) * .075], [0, 0, 0], [1, .4, 1]); B.add(G.ico(.05, 0), '#ffcf3f', [x, y + h + .025, z]); }
      // the sheep Biscuit trained for. They have come to watch.
      for (const [i, a] of [-1.95, -1.78, -1.5, -1.05].entries()) { const x = cos(a) * L.rx * 1.14, z = sin(a) * L.rz * 1.17, y = H(x, z); this.blob('wool', x, y + .85, z, .72, '#cfc6bb', '#fffdf6', r, 40, .85, .8); B.add(G.sph(.26, 12, 10), '#2f2a2c', [x, y + 1.15, z + .75], [.4, 0, 0], [.85, .95, 1.25]); this.blob('wool', x, y + 1.42, z + .62, .22, '#e8e0d6', '#fff', r, 10); for (const s of [-1, 1]) { B.add(G.sph(.12, 8, 6), '#3a3335', [x + s * .3, y + 1.2, z + .62], [0, 0, s * -.5], [1.5, .5, .8]).add(G.sph(.055, 8, 6), '#fff', [x + s * .12, y + 1.24, z + .98]).add(G.sph(.03, 6, 5), '#111', [x + s * .12, y + 1.24, z + 1.03]); for (const q of [-.3, .3]) B.add(G.cyl(.07, .06, .6, 6), '#2f2a2c', [x + s * .28, y + .2, z + q]); } }
      const wx = L.rx * .9, wz = -L.rz * 2.05, wy = H(wx, wz); B.add(G.cyl(1.5, 2.4, 7.5, 12), '#f3e6d0', [wx, wy + 3.4, wz], [0, 0, 0], 1, '#fffaf0').add(G.cone(2, 2, 12), '#c8483a', [wx, wy + 8, wz], [0, 0, 0], 1, '#e8685a').add(G.box(.9, 1.7, .3), '#7a4a2c', [wx, wy + .9, wz + 2.2]); const sail = new Builder(); for (let i = 0; i < 4; i++) { const a = i * PI / 2; sail.add(G.box(.18, 5, .12), '#8a6440', [sin(a) * 2.5, cos(a) * 2.5, 0], [0, 0, -a]).add(G.box(1.15, 3.7, .05), '#fff6e4', [sin(a) * 3 + cos(a) * .55, cos(a) * 3 - sin(a) * .55, 0], [0, 0, -a]); } sail.add(G.sph(.35), '#c8483a'); const sm = sail.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })); sm.position.set(wx, wy + 7, wz + 2.1); this.root.add(sm); this.anim.push(t => sm.rotation.z = t * .5);
    }
    if (kind === 'sakura') {
      fence((x, y, z, i) => { B.add(G.cyl(.1, .1, 1, 8), '#6f8f3c', [x, y + .4, z], [0, 0, 0], 1, '#a9c25a'); }, (x, y, z, a, b, c) => { for (const h of [.35, .72]) this.limb(x, y + h, z, a, b + h, c, .055, .055, '#b5c66a'); }, 1, 60);
      outside(this.q.low ? 12 : 28, (x, z) => this.prop('sakura', x, z, 1, r, 1.1 + r() * .7), 1.2, 2.2); outside(10, (x, z) => this.prop('lantern', x, z, 1, r, 1), 1.12, 1.5);
      const torii = (x, z, s) => { const y = H(x, z), c = '#d6392e', d = '#ff5a45'; for (const q of [-1, 1]) B.add(G.cyl(.2 * s, .26 * s, 4.2 * s, 12), c, [x + q * 1.9 * s, y + 2 * s, z], [0, 0, q * .03], 1, d).add(G.cyl(.34 * s, .34 * s, .3 * s, 12), '#26222a', [x + q * 1.93 * s, y + .1, z]); B.add(G.box(5.4 * s, .34 * s, .5 * s), c, [x, y + 4.2 * s, z]).add(G.box(6 * s, .2 * s, .66 * s), '#26222a', [x, y + 4.46 * s, z]).add(G.box(4.4 * s, .26 * s, .34 * s), c, [x, y + 3.35 * s, z]).add(G.box(.4 * s, .7 * s, .3 * s), '#26222a', [x, y + 3.8 * s, z]); }; torii(-L.rx * .35, -L.rz * 1.32, 1.35); torii(-L.rx * .35 + 1, -L.rz * 1.75, 1.35); torii(L.rx * .7, -L.rz * 1.5, 1.1);
      const px = L.rx * .25, pz = -L.rz * 2.3, py = H(px, pz) - .5; for (let i = 0; i < 4; i++) { const s = 3.6 - i * .65, y = py + i * 2.5; B.add(G.box(s * 1.35, 1.9, s * 1.35), '#f6e7d2', [px, y + .9, pz]).add(G.cyl(s * .62, s * 1.42, .85, 4), '#3e4a66', [px, y + 2.2, pz], [0, PI / 4, 0], 1, '#6c7ca0'); for (const q of [-1, 1]) B.add(G.box(.2, 1.9, .2), '#c33a2e', [px + q * s * .66, y + .9, pz + s * .69]); E.add(G.box(s * .5, .9, .1), C('#ffc878').multiplyScalar(1.7), [px, y + .9, pz + s * .69]); } B.add(G.cyl(.06, .12, 2.4, 8), '#d9a441', [px, py + 11.2, pz]);
      for (const p of this.ponds) { for (let i = 0; i < 5; i++) { const a = r() * 6.3, k = p.r * (.35 + r() * .45); B.add(G.cyl(.34, .34, .03, 14), '#3f8f4e', [p.x + cos(a) * k, -.27, p.z + sin(a) * k], [0, r() * 6, 0], 1 + r() * .4, '#6fbf62'); if (i < 2) for (let q = 0; q < 6; q++) B.add(G.sph(.1, 6, 5), '#ff9cc2', [p.x + cos(a) * k + cos(q * 1.05) * .09, -.16, p.z + sin(a) * k + sin(q * 1.05) * .09], [0, 0, 0], [1, 1.2, 1], '#fff0f6'); } for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28 + r() * .2; B.add(G.rock(.28 + r() * .24, i), '#7c8078', [p.x + cos(a) * (p.r + .25), H(p.x + cos(a) * (p.r + .25), p.z + sin(a) * (p.r + .25)) + .02, p.z + sin(a) * (p.r + .25)], [0, a, 0], [1, .7, 1], '#b2b8a4'); }
        for (let i = 0; i < 3; i++) { const b = new Builder(), kc = ['#ff7a2e', '#ffffff', '#ff4b3e'][i]; b.add(G.sph(.13, 10, 8), kc, [0, 0, 0], [0, 0, 0], [.75, .6, 2.1]).add(G.cone(.12, .26, 6), kc, [0, 0, -.33], [PI / 2, 0, 0], [1, 1, .3]).add(G.sph(.09, 8, 6), i ? '#ff7a2e' : '#fff', [0, .04, .06], [0, 0, 0], [.8, .5, 1.2]); const m = b.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }), false); this.root.add(m); const w = .35 + r() * .3, f = r() * 6, R = p.r * (.4 + r() * .3); this.anim.push(t => { const a = t * w + f; m.position.set(p.x + cos(a) * R, -.33, p.z + sin(a) * R); m.rotation.y = -a + sin(t * 6 + f) * .15; }); } }
    }
    if (kind === 'snow') {
      fence((x, y, z, i) => { for (let k = 0; k < 6; k++) B.add(G.cyl(.1, .1, .2, 10), k & 1 ? '#e2342f' : '#fff', [x, y + k * .2, z]); B.add(G.tor(.16, .1, 8, 12, PI), '#fff', [x + .16, y + 1.1, z]); E.add(G.sph(.12, 8, 6), C(['#ff4040', '#4dff7a', '#ffd23f', '#58a6ff'][i % 4]).multiplyScalar(2.6), [x + .32, y + .95, z]); }, (x, y, z, a, b, c, i) => { for (let k = 1; k < 5; k++) { const t = k / 5, dip = sin(t * PI) * .35, px = x + (a - x) * t, py = y + 1.05 + (b - y) * t - dip, pz = z + (c - z) * t; E.add(G.sph(.065, 6, 5), C(['#ff4040', '#4dff7a', '#ffd23f', '#58a6ff', '#ff7ad9'][(i + k) % 5]).multiplyScalar(2.8), [px, py, pz]); } }, 1, 40);
      outside(this.q.low ? 16 : 40, (x, z) => this.prop('pine', x, z, 1, r, 1.1 + r() * 1.1), 1.16, 2.3);
      const house = (x, z, s, c, a) => { const y = H(x, z) - .3, cs = cos(a), sn = sin(a), P = (u, v, w) => [x + (u * cs + w * sn) * s, y + v * s, z + (-u * sn + w * cs) * s]; B.add(G.box(3.6 * s, 2.4 * s, 3 * s), c, P(0, 1.2, 0), [0, a, 0]); for (const q of [-1, 1]) { B.add(G.box(2.7 * s, .28 * s, 3.8 * s), '#f3f8ff', P(q * .98, 3.05, 0), [0, a, 0].map((v, i) => i === 1 ? a : i === 2 ? q * -.72 : 0), 1); E.add(G.box(.7 * s, .8 * s, .08 * s), C('#ffc257').multiplyScalar(2.3), P(q * 1.05, 1.35, 1.52), [0, a, 0]); B.add(G.box(.08 * s, .84 * s, .12 * s), '#fff', P(q * 1.05, 1.35, 1.54), [0, a, 0]); } B.add(G.box(3.4 * s, 1.35 * s, 2.96 * s), c, P(0, 2.5, 0), [0, a, 0], [.55, 1, 1]).add(G.box(.75 * s, 1.4 * s, .1 * s), '#6b2f26', P(0, .8, 1.53), [0, a, 0]).add(G.tor(.2 * s, .07 * s, 8, 16), '#2f8f4a', P(0, 1.1, 1.62), [0, a, 0]).add(G.box(.55 * s, 1.5 * s, .55 * s), '#8c4a3c', P(1, 3.8, -.6), [0, a, 0]).add(G.box(.7 * s, .2 * s, .7 * s), '#fff', P(1, 4.6, -.6), [0, a, 0]); }; house(-L.rx * .75, -L.rz * 1.55, 1.5, '#a5533f', .5); house(L.rx * .1, -L.rz * 1.75, 1.7, '#7a5a8c', -.05); house(L.rx * .85, -L.rz * 1.45, 1.45, '#3f7d86', -.55); house(-L.rx * .3, -L.rz * 2.1, 1.6, '#b07a3c', .2);
    }
    if (kind === 'night') {
      fence((x, y, z) => B.add(G.cyl(.05, .05, 1.35, 6), '#1c1730', [x, y + .6, z]).add(G.cone(.1, .28, 6), '#2c2448', [x, y + 1.4, z]), (x, y, z, a, b, c) => { for (const h of [.35, 1]) this.limb(x, y + h, z, a, b + h, c, .03, .03, '#241d3c'); }, 1, 96);
      outside(this.q.low ? 10 : 24, (x, z) => this.prop('deadtree', x, z, 1, r, 1.2 + r() * .8), 1.2, 2.1); outside(18, (x, z) => this.prop('grave', x, z, 1, r), 1.12, 1.7); outside(9, (x, z) => this.prop('pumpkin', x, z, 1, r), 1.1, 1.5);
      const x = -L.rx * .55, z = -L.rz * 1.95, y = H(x, z), c = '#1d1533', d = '#30234f', w = C('#ffb347').multiplyScalar(2.6); B.add(G.box(6, 5, 4), c, [x, y + 2, z], [0, .1, 0], 1, d).add(G.cone(4.6, 3.2, 4), '#140e26', [x, y + 6, z], [0, PI / 4 + .1, 0]).add(G.cyl(1.2, 1.3, 7.5, 8), c, [x + 3.3, y + 3.4, z + .8], [0, 0, .03], 1, d).add(G.cone(1.75, 3.2, 8), '#140e26', [x + 3.15, y + 8.6, z + .8], [0, 0, .06]); for (const [u, v, s] of [[-1.7, 3, 1], [0, 3, 1], [1.5, 3, .9], [-1.6, 1.2, 1], [3.3, 5.3, .8]]) E.add(G.box(.7 * s, 1.0 * s, .1), w, [x + u, y + v, z + 2.12 + (u > 3 ? .0 : 0)], [0, .1, 0]);
    }
    if (kind === 'room') {
      const wz = -L.rz - 17, wall = '#8fb8ad', W = 170; B.add(G.box(W, 70, 1), wall, [0, 34, wz], [0, 0, 0], 1, '#c9e2d6').add(G.box(W, 3.4, 1.6), '#fbf3e4', [0, 1.7, wz + .4]).add(G.box(W, .5, 2), '#fff', [0, 3.5, wz + .4]); for (let i = -14; i < 15; i++) B.add(G.box(1.5, 60, .1), '#93b5aa', [i * 5.6, 33, wz + .55]);
      // sofa, books, lamp, table: all enormous
      B.add(G.soft(11.5, 1.7, 9, .8), '#d9c9f2', [-10, .7, -L.rz - 7], [0, .1, 0], 1, '#f4ecff'); const sx = 19, sz = wz + 8; B.add(G.soft(34, 5, 11, 1.4), '#3f6fa8', [sx, 4.2, sz], [0, 0, 0], 1, '#5d8fc9').add(G.soft(34, 13, 4, 1.6), '#3a679d', [sx, 9, sz - 4.5], [0, 0, 0], 1, '#6398d2').add(G.soft(5, 9, 11.5, 1.8), '#3f6fa8', [sx - 17.5, 5.6, sz], [0, 0, 0], 1, '#6b9ed6').add(G.soft(5, 9, 11.5, 1.8), '#3f6fa8', [sx + 17.5, 5.6, sz], [0, 0, 0], 1, '#6b9ed6').add(G.soft(7, 7, 3, 1.4), '#ffb23f', [sx - 11, 9.6, sz + .5], [-.25, .25, .1]).add(G.soft(6.5, 6.5, 3, 1.4), '#e8596b', [sx + 11, 9.4, sz + .5], [-.25, -.2, -.1]); for (const q of [-14, 14]) B.add(G.cyl(.7, .5, 2, 12), '#5a3a22', [sx + q, 1, sz + 4]);
      const bc = ['#c8483a', '#e0a13a', '#3f7d86', '#7a5aa8', '#4c8f4a']; for (let i = 0; i < 5; i++) { const w = 9 - i * .5, a = (r() - .5) * .5; B.add(G.box(w, 1.5, 6.4), bc[i], [-23, .8 + i * 1.6, wz + 8], [0, a, 0]).add(G.box(w - .3, 1.15, 6.5), '#fff6e2', [-23 + .25 * cos(a), .8 + i * 1.6, wz + 8 + .1], [0, a, 0]); }
      B.add(G.cyl(.35, .35, 26, 12), '#c9a44c', [-1, 13, wz + 4]).add(G.cyl(3, 3.2, .7, 24), '#b08c38', [-1, .35, wz + 4]); E.add(G.cyl(2.6, 4.2, 5, 28, true), C('#ffd9a0').multiplyScalar(1.25), [-1, 24, wz + 4]);
      for (const q of [-1, 1]) B.add(G.cyl(1.3, 1, 60, 16), '#7a4a28', [q * (L.rx + 12), 29, -L.rz * .2], [0, 0, 0], 1, '#8f5a34');
      const w = new THREE.Mesh(new THREE.PlaneGeometry(22, 26), new THREE.MeshBasicMaterial({ color: C('#fff3d0').multiplyScalar(1.7), fog: false })); w.position.set(-46, 22, wz + .7); this.root.add(w); B.add(G.box(1, 27, .6), '#fff', [-46, 22, wz + 1]).add(G.box(23, 1, .6), '#fff', [-46, 22, wz + 1]);
      if (L.boss) { B.add(G.box(13, 20, .8), '#5e3b22', [-34 + 0, 10, wz + 1.2]); }
    }
    if (kind === 'moon') {
      outside(this.q.low ? 10 : 22, (x, z) => this.prop('loop', x, z, 1, r), 1.12, 1.9); outside(7, (x, z) => this.prop('crater', x, z, 1, r), 1.15, 1.8);
      const needle = (x, z, a, l, c) => { const y = H(x, z); const dx = sin(a) * .5, dy = .86, ex = x + dx * l, ey = y + dy * l; this.limb(x, y - 2, z, ex, ey, z, .34, .42, '#b9c2d9', '#f2f5ff'); B.add(G.sph(1.05, 18, 14), c, [ex, ey, z], [0, 0, 0], 1, C(c).offsetHSL(0, 0, .15)); }; needle(-L.rx * .72, -L.rz * 1.45, .75, 19, '#ff6b9d'); needle(-L.rx * .38, -L.rz * 1.5, -.7, 18, '#5fd0ff');
      this.ringXZ(1.05, 46, (x, z, t, i) => { const y = H(x, z); B.add(G.tor(.42, .11, 7, 16, PI), i & 1 ? '#ff9fd0' : '#ffe08a', [x, y - .04, z], [0, -t, 0]); });
      this.flag = V3(L.rx * .42, 0, -L.rz * .98);
      const fx = this.flag.x, fz = this.flag.z, fy = H(fx, fz); this.limb(fx, fy, fz, fx, fy + 3.4, fz, .05, .05, '#dfe4f2'); B.add(G.box(1.9, 1.15, .05), '#ff5a72', [fx + .98, fy + 2.8, fz]).add(G.sph(.2, 10, 8), '#fff', [fx + .95, fy + 2.68, fz + .04], [0, 0, 0], [1.15, .9, .2]); for (let i = 0; i < 4; i++) B.add(G.sph(.085, 8, 6), '#fff', [fx + .95 + (i - 1.5) * .15, fy + 2.98 - abs(i - 1.5) * .07, fz + .04], [0, 0, 0], [1, 1.2, .3]);
    }
  }

  stamp(x, z, R, k) {
    const N = this.TN, s = N / 76, cx = (x / 76 + .5) * N, cz = (z / 76 + .5) * N, q = R * s; for (let j = max(0, floor(cz - q)); j <= min(N - 1, cz + q); j++) for (let i = max(0, floor(cx - q)); i <= min(N - 1, cx + q); i++) { const d = hypot(i - cx, j - cz) / q; if (d < 1) { const v = k * (1 - d * d); if (v > this.trF[j * N + i]) this.trF[j * N + i] = v; } }
  }
  ring(x, z, power = 1) { this.u.uRing.value[this.ringI++ % 4].set(x, z, .5, power); }
  update(dt, t, cam) {
    this.u.uTime.value = t; for (const f of this.anim) f(t);
    for (const v of this.u.uRing.value) if (v.w > 0) { v.z += dt * 15; v.w = max(0, v.w - dt * 1.7); }
    this.fr = (this.fr || 0) + 1; if (this.fr % 3 === 0) { const k = Math.pow(this.kind === 'snow' ? .9985 : this.kind === 'moon' ? .996 : .965, dt * 180), F = this.trF, T = this.tr; for (let i = 0; i < F.length; i++) if (F[i] > .003) { F[i] *= k; T[i] = F[i] * 255; } else T[i] = 0; this.trTex.needsUpdate = true; }
    this.sky.material.uniforms.uTime.value = t; this.hor = 2 * Math.sqrt(max(.5, cam.position.y) * CURVE); this.sky.material.uniforms.uHor.value = this.hor;
    this.u.uSunV.value.copy(this.sun.position).normalize().transformDirection(cam.matrixWorldInverse);
  }
}
