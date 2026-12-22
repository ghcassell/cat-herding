// Cats and dogs: sculpted as signed distance fields at load, meshed once, then posed, furred and
// coloured entirely on the GPU. Every creature of a species is ONE draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const L3 = Math.hypot, { abs, min, max } = Math;
const sst = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; };
const ell = (x, y, z, cx, cy, cz, a, b, c) => { x -= cx; y -= cy; z -= cz; const k0 = L3(x / a, y / b, z / c), k1 = L3(x / a / a, y / b / b, z / c / c); return k1 ? k0 * (k0 - 1) / k1 : -min(a, b, c); };
const cap = (x, y, z, ax, ay, az, bx, by, bz, r0, r1) => {
  const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az;
  const h = min(1, max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  return L3(px - dx * h, py - dy * h, pz - dz * h) - (r0 + (r1 - r0) * h);
};

const CAT = {
  hip: .42, tail: .55, eye: [.128, .885, .632, .098], nose: [0, .815, .752, .03, .021, .02],
  sdf(X, y, z) {
    const x = abs(X);
    let d = cap(x, y, z, 0, .46, -.28, 0, .50, .18, .235, .205);
    d = smin(d, cap(x, y, z, 0, .55, .2, 0, .78, .38, .16, .17), .1);
    let h = ell(x, y, z, 0, .865, .455, .315, .262, .262);
    h = smin(h, ell(x, y, z, .062, .772, .672, .085, .068, .078), .06);
    h = smin(h, ell(x, y, z, .19, .79, .5, .15, .13, .15), .1);
    const ez = (z - .43) * 1.75 + .43;
    let ear = cap(x, y, ez, .175, 1.02, .43, .245, 1.27, .40, .115, .014);
    ear = max(ear, -cap(x, y, ez, .185, 1.04, .60, .25, 1.24, .53, .085, .01));
    h = smin(h, ear, .05); d = smin(d, h, .07);
    let f = cap(x, y, z, .125, .40, .2, .125, .1, .225, .09, .072); f = smin(f, ell(x, y, z, .125, .062, .262, .082, .062, .105), .05);
    let b = ell(x, y, z, .15, .34, -.29, .125, .19, .185); b = smin(b, cap(x, y, z, .155, .24, -.34, .155, .09, -.32, .085, .07), .06); b = smin(b, ell(x, y, z, .155, .062, -.262, .082, .062, .115), .05);
    d = smin(d, f, .06); d = smin(d, b, .07);
    return smin(d, cap(x, y, z, 0, .55, -.46, 0, .55, -1.16, .066, .052), .06);
  },
  ear: (x, y) => sst(1.06, 1.2, y) * Math.sign(x),
  fur: (x, y, z, hw, t) => t > 0 ? 1.15 : hw > .5 ? (z > .62 ? .22 : y > 1.08 ? .25 : .6 + .5 * sst(.12, .3, abs(x)) * sst(.95, .8, y)) : y < .12 ? .3 : .8 + .5 * sst(.05, .3, z) * sst(.6, .4, y),
};
const DOG = {
  hip: .46, tail: .60, eye: [.112, .945, .612, .06], nose: [0, .868, .93, .05, .037, .036],
  sdf(X, y, z) {
    const x = abs(X);
    let d = cap(x, y, z, 0, .52, -.30, 0, .54, .2, .21, .245);
    d = smin(d, cap(x, y, z, 0, .6, .22, 0, .84, .36, .17, .165), .12);
    let h = ell(x, y, z, 0, .93, .43, .245, .225, .25);
    h = smin(h, cap(x, y, z, 0, .87, .58, 0, .845, .84, .125, .082), .09);
    h = smin(h, ell(x, y, z, .05, .82, .80, .055, .05, .08), .04);
    const ear = smin(cap(x, y, (z - .4) * 1.6 + .4, .17, 1.08, .4, .27, 1.2, .38, .085, .06), cap(x, y, (z - .42) * 1.5 + .42, .27, 1.2, .40, .36, 1.05, .5, .06, .03), .05);
    h = smin(h, ear, .05); d = smin(d, h, .08);
    let f = cap(x, y, z, .13, .44, .22, .13, .1, .235, .09, .066); f = smin(f, ell(x, y, z, .13, .06, .275, .078, .06, .105), .05);
    let b = ell(x, y, z, .14, .40, -.31, .12, .2, .175); b = smin(b, cap(x, y, z, .15, .27, -.37, .15, .09, -.36, .075, .06), .06); b = smin(b, ell(x, y, z, .15, .06, -.31, .076, .06, .105), .05);
    d = smin(d, f, .06); d = smin(d, b, .07);
    return smin(d, min(cap(x, y, z, 0, .60, -.46, 0, .60, -.85, .055, .105), cap(x, y, z, 0, .60, -.85, 0, .60, -1.12, .105, .03)), .07);
  },
  ear: (x, y, z) => sst(1.08, 1.16, y) * Math.sign(x) + (abs(x) > .29 && y > .95 ? Math.sign(x) * .6 : 0),
  fur: (x, y, z, hw, t) => t > 0 ? 1.7 : hw > .5 ? (z > .6 ? .15 : abs(x) > .2 ? .7 : .4) : y < .13 ? .3 : .85 + .9 * sst(.05, .3, z) * sst(.75, .4, y),
};

/** naive surface nets + newton projection, then skin weights by position */
function sculpt(S, cell) {
  const lo = [-.5, -.06, -1.32], hi = [.5, 1.42, 1.06], n = lo.map((l, i) => Math.ceil((hi[i] - l) / cell) + 1), [nx, ny, nz] = n;
  const F = new Float32Array(nx * ny * nz), id = new Int32Array(F.length).fill(-1), f = S.sdf;
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[q++] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const at = (i, j, k) => i + nx * (j + ny * k), P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0; const v = [];
    for (let b = 0; b < 8; b++) v.push(F[at(i + (b & 1), j + (b >> 1 & 1), k + (b >> 2))]);
    for (let a = 0; a < 8; a++) for (let s = 1; s < 8; s <<= 1) if (!(a & s)) { const b = a | s; if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); sx += (a & 1) + (s === 1 ? t : 0); sy += (a >> 1 & 1) + (s === 2 ? t : 0); sz += (a >> 2) + (s === 4 ? t : 0); c++; } }
    if (c) { id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + sx / c) * cell, lo[1] + (j + sy / c) * cell, lo[2] + (k + sz / c) * cell); }
  }
  const quad = (a, b, c, d, flip) => flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const N = P.length / 3, nor = new Float32Array(N * 3), W = new Float32Array(N * 4), A = new Float32Array(N * 4), E = new Float32Array(N * 2), e = .008;
  for (let q = 0; q < N; q++) {
    let x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2], gx, gy, gz;
    for (let it = 0; it < 3; it++) {
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); const m = L3(gx, gy, gz) || 1; gx /= m; gy /= m; gz /= m;
      if (it < 2) { const d = max(-cell, min(cell, f(x, y, z))); x -= gx * d; y -= gy * d; z -= gz * d; }
    }
    P[q * 3] = x; P[q * 3 + 1] = y; P[q * 3 + 2] = z; nor.set([gx, gy, gz], q * 3);
    const hw = sst(.0, .16, (y - S.hip - .22) * .83 + (z - .27) * .55), t = z < -.5 && abs(x) < .14 && y > .42 ? (-.46 - z) / .7 : 0;
    if (t <= 0 && hw < .5) for (let i = 0; i < 4; i++) { const lx = i & 1 ? -.135 : .135, lz = i < 2 ? .22 : -.31; W[q * 4 + i] = sst(i < 2 ? .19 : .23, .1, L3(x - lx, max(0, y - S.hip + .02), (z - lz) * (i < 2 ? 1 : .8))) * sst(S.hip + .02, S.hip - .16, y); }
    A.set([hw, min(1, t), 0, S.fur(x, y, z, hw, t)], q * 4); E.set([S.ear(x, y, z) * (hw > .5 ? 1 : 0), 0], q * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aW', new THREE.BufferAttribute(W, 4)); g.setAttribute('aP', new THREE.BufferAttribute(A, 4)); g.setAttribute('aE', new THREE.BufferAttribute(E, 2));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3).fill(1), 3)); g.setIndex(I);
  return g;
}

/** turn any three geometry into a creature part. mat: 1 eye, 2 nose, 3 vertex-coloured, 4 whisker, 5 glass bubble */
export function part(geo, mat, color = '#fff', head = 1, eye) {
  const g = geo.index ? geo : geo.clone().setIndex([...Array(geo.attributes.position.count).keys()]), N = g.attributes.position.count, c = new THREE.Color(color), p = g.attributes.position;
  g.deleteAttribute('uv');
  g.setAttribute('aW', new THREE.BufferAttribute(new Float32Array(N * 4), 4));
  g.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(N * 4).map((_, i) => [head, 0, mat, 0][i % 4]), 4));
  const E = new Float32Array(N * 2);
  if (eye) for (let i = 0; i < N; i++) { const x = p.getX(i) - eye.c.x, y = p.getY(i) - eye.c.y, z = p.getZ(i) - eye.c.z, v = new THREE.Vector3(x, y, z).divideScalar(eye.r); E[i * 2] = v.dot(eye.right); E[i * 2 + 1] = v.dot(eye.up); if (v.dot(eye.f) < -.1) E[i * 2] = 9; }
  g.setAttribute('aE', new THREE.BufferAttribute(E, 2));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return g;
}
const at = (g, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));

function assemble(S, cell, dog) {
  const parts = [sculpt(S, cell)], [ex, ey, ez, er] = S.eye;
  for (const s of [1, -1]) {
    const f = new THREE.Vector3(s * (dog ? .42 : .3), dog ? .12 : .06, 1).normalize(), right = new THREE.Vector3(0, 1, 0).cross(f).normalize(), up = f.clone().cross(right), c = new THREE.Vector3(s * ex, ey, ez);
    parts.push(part(at(new THREE.SphereGeometry(1, 18, 14), c.x, c.y, c.z, er), 1, '#fff', 1, { c, r: er, f, right, up }));
  }
  const [nx, ny, nz, a, b, c] = S.nose; parts.push(part(at(new THREE.SphereGeometry(1, 10, 8), nx, ny, nz, a, b, c), 2, dog ? '#17120f' : '#e88a92'));
  if (dog) {
    parts.push(part(at(new THREE.SphereGeometry(1, 10, 8), .02, .755, .8, .042, .016, .085, .5), 6, '#f0697e'));
    parts.push(part(at(new THREE.TorusGeometry(.2, .032, 8, 22), 0, .72, .3, 1, 1, 1, 1.02), 3, '#e2342f', .35), part(at(new THREE.CylinderGeometry(.052, .052, .02, 14), 0, .60, .49, 1, 1, 1, 1.2), 3, '#ffc93c', .35));
  } else for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
    const g = new THREE.BufferGeometry(), y = .79 - i * .022, x0 = s * .1, x1 = s * (.36 + .03 * (i % 2)), y1 = y + .05 - i * .055;
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y + .004, .71, x0, y - .004, .71, x1, y1, .62], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 1]);
    parts.push(part(g, 4, '#ffffff'));
  }
  return mergeGeometries(parts);
}

// hats are just more creature parts welded to the head bone
const cone = (r, h, s = 16) => new THREE.ConeGeometry(r, h, s), cyl = (a, b, h, s = 18, o = false) => new THREE.CylinderGeometry(a, b, h, s, 1, o), ball = r => new THREE.SphereGeometry(r, 12, 9), tor = (r, t) => new THREE.TorusGeometry(r, t, 8, 20);
export const HATS = {
  santa: () => [part(at(cone(.2, .36), 0, 1.24, .42, 1, 1, 1, -.12, 0, .14), 3, '#d8232a'), part(at(tor(.19, .055), 0, 1.09, .44, 1, 1, 1, 1.47), 3, '#fff'), part(at(ball(.065), -.035, 1.44, .40), 3, '#fff')],
  witch: () => [part(at(cyl(.36, .36, .025), 0, 1.09, .43, 1, 1, 1, -.1), 3, '#2a1a40'), part(at(cone(.19, .46), 0, 1.31, .40, 1, 1, 1, -.15, 0, -.1), 3, '#352152'), part(at(cyl(.185, .195, .06), 0, 1.13, .425, 1, 1, 1, -.1), 3, '#ff8a1f')],
  crown: () => [part(at(cyl(.17, .15, .1, 12, true), 0, 1.15, .43), 3, '#ffc61a'), part(at(cyl(.149, .165, .1, 12, true).scale(-1, 1, 1), 0, 1.15, .43), 3, '#c98c00'), ...[0, 1, 2, 3, 4, 5].map(i => part(at(cone(.04, .1, 6), Math.sin(i * 1.047) * .16, 1.24, .43 + Math.cos(i * 1.047) * .16), 3, '#ffc61a')), part(at(ball(.03), 0, 1.15, .59), 3, '#e0245e')],
  mortar: () => [part(at(new THREE.BoxGeometry(.46, .025, .46), 0, 1.19, .43, 1, 1, 1, -.08, .6), 3, '#22232e'), part(at(cyl(.15, .17, .09), 0, 1.14, .43), 3, '#2c2d3b'), part(at(cyl(.008, .008, .2), .2, 1.1, .55), 3, '#ffcf3f'), part(at(ball(.03), .2, 1.0, .55), 3, '#ffcf3f')],
  bow: () => [part(at(cone(.075, .13), .06, 1.12, .52, 1, 1, .5, 0, 0, 1.57), 3, '#ff4f9a'), part(at(cone(.075, .13), -.06, 1.12, .52, 1, 1, .5, 0, 0, -1.57), 3, '#ff4f9a'), part(at(ball(.035), 0, 1.12, .53), 3, '#ff9ac6')],
  prop: () => [part(at(new THREE.SphereGeometry(.2, 16, 8, 0, 6.3, 0, 1.5), 0, 1.07, .43, 1, .8, 1), 3, '#3f8cff'), part(at(cyl(.21, .21, .02), 0, 1.09, .5), 3, '#ffd23f'), part(at(cyl(.01, .01, .1), 0, 1.27, .43), 3, '#888'), part(at(new THREE.BoxGeometry(.34, .012, .06), 0, 1.32, .43), 7, '#ff5252')],
  bubble: () => [part(at(new THREE.SphereGeometry(.46, 26, 18), 0, .94, .46), 5, '#cfe9ff'), part(at(tor(.24, .04), 0, .68, .33, 1, 1, 1, 1.0), 3, '#e8eef5', .4)],
  dogears: () => [1, -1].map(s => part(at(ball(1), s * .3, 1.0, .42, .07, .2, .11, 0, 0, s * .35), 3, '#8a5a33')).concat(part(at(tor(.31, .018), 0, .9, .43, 1, 1, 1, 0, 0, 0), 3, '#333'), part(at(ball(1), 0, .80, .77, .07, .055, .06), 3, '#17120f')),
  party: () => [part(at(cone(.14, .34), 0, 1.27, .43), 3, '#ff5fa2'), part(at(tor(.125, .02), 0, 1.13, .43, 1, 1, 1, 1.57), 3, '#ffe14d'), part(at(tor(.075, .018), 0, 1.27, .43, 1, 1, 1, 1.57), 3, '#5fe1ff'), part(at(ball(.045), 0, 1.45, .43), 3, '#ffe14d')],
};

export const TEX = 10, MAX = 160;
const GLSL_POSE = /* glsl */`
uniform highp sampler2D tCre; uniform float uTime, uFur;
attribute vec4 aW, aP; attribute vec2 aE, aI;
varying vec3 vRest; varying vec4 vPart; varying vec4 vEye; varying vec4 vLook; varying vec3 vCA, vCB, vCC, vCE, vVC; varying vec2 vLegs;
float gCurve = 1.;
vec3 rx(vec3 p, vec3 o, float a){ float c=cos(a), s=sin(a); p-=o; return vec3(p.x, c*p.y-s*p.z, s*p.y+c*p.z)+o; }
vec3 ry(vec3 p, vec3 o, float a){ float c=cos(a), s=sin(a); p-=o; return vec3(c*p.x+s*p.z, p.y, c*p.z-s*p.x)+o; }
vec3 rz(vec3 p, vec3 o, float a){ float c=cos(a), s=sin(a); p-=o; return vec3(c*p.x-s*p.y, s*p.x+c*p.y, p.z)+o; }
vec4 cd(int i){ return texelFetch(tCre, ivec2(i, int(aI.x+.5)), 0); }
void pose(out vec3 p, out vec3 n){
  vec4 d0=cd(0), d1=cd(1), d2=cd(2), d3=cd(3), d4=cd(4), d5=cd(5), d6=cd(6), d7=cd(7), d8=cd(8), d9=cd(9);
  p = position; n = normal; vRest = p; vPart = aP; vEye = vec4(aE, d4.x, d4.y); vLook = vec4(aI.y, d5.x, d5.y, d5.w); vVC = color;
  vCA = d6.rgb; vCB = d7.rgb; vCC = d8.rgb; vCE = d9.rgb;
  float legs = clamp(aW.x+aW.y+aW.z+aW.w,0.,1.), front = clamp(aW.x+aW.y,0.,1.), back = clamp(aW.z+aW.w,0.,1.), hw=aP.x, t=aP.y, body=(1.-hw)*(1.-legs)*step(t,0.);
  vLegs = vec2(legs, front);
  float sit=d3.z, loaf=d3.w, amp=d2.y, gal=d2.z, air=d9.w, fluff=d4.w, seed=d5.y, HIP=.43;
  // proportions
  p.x *= 1.+.62*d4.z*(body+legs*.55); p.y = mix(p.y, .47+(p.y-.47)*(1.+.3*d4.z), body);
  p += n*(.012*sin(uTime*2.1+seed*40.)*body);
  p += n*uFur*aI.y*aP.w*d6.w*(1.+fluff*1.3)*step(aP.z,.5);
  p += abs(aE.x)*step(aP.z,.5)*(fluff+.25*air)*vec3(sign(aE.x)*.09,-.13,-.11);
  // legs
  vec4 off = mix(vec4(0.,3.14,3.14,0.), vec4(0.,.7,3.3,4.), gal), ph = d2.x+off;
  float sw = dot(aW, sin(ph))*amp*mix(.62,1.05,gal), low = clamp((HIP-p.y)/HIP,0.,1.);
  p.y = mix(p.y, HIP-(HIP-p.y)*(d5.z+.36*sit), front); p.y = mix(p.y, HIP-(HIP-p.y)*d5.z*(1.-.45*sit), back);
  p.y = mix(p.y, .2+p.y*.25, legs*loaf);
  p.y += dot(aW, max(vec4(0.),-cos(ph)))*amp*.16*low;
  float la = sw + air*(back-front)*1.05 + sit*(front*.6 - back*.5);
  vec3 hp = vec3(0.,HIP, back>front ? -.29 : .2);
  p = rx(p, hp, la); n = rx(n, vec3(0.), la);
  // tail: march along a bending spine
  if(t>0.){
    float w = d2.w, yw=0., th=0.; vec3 c=vec3(0.,TAILY,-.46), D=vec3(0.,0.,-1.);
    float sg=t/7., wag=d1.w<0.?1.:0.;
    for(int i=0;i<7;i++){ float u=(float(i)+.5)*sg;
      th = w*(.5+1.7*u) + .35*sin(uTime*1.7+seed*20.-u*3.)*u - .9*loaf*(1.-u);
      yw = sin(uTime*d3.x*0.+uTime*(2.+d9.w*9.+fluff*6.)+seed*30.-u*3.2)*u*(.45+.5*abs(amp)) + loaf*u*2.6 + d7.w*sin(uTime*17.)*u*1.1;
      D = vec3(sin(yw)*cos(th), sin(th), -cos(yw)*cos(th)); c += D*.7*sg; }
    vec3 R=vec3(cos(yw),0.,sin(yw)), U=cross(R,D); vec2 q=vec2(p.x,p.y-TAILY)*(1.+fluff*1.3);
    p = c+R*q.x+U*q.y; n = R*n.x+U*n.y-D*n.z;
  }
  // head
  vec3 nk=vec3(0.,.66,.30); float hy=d3.x*hw, hx=(d3.y+.42*sit)*hw, hz=d8.w*hw;
  p = rz(p,nk+vec3(0.,.2,0.),hz); n=rz(n,vec3(0.),hz); p = rx(p,nk,hx); n=rx(n,vec3(0.),hx); p = ry(p,nk,hy); n=ry(n,vec3(0.),hy);
  p.y -= hw*(.10*loaf);
  // spine: bounding gallop
  float fl = sin(d2.x+.8)*amp*gal*.42*p.z; p = rx(p,vec3(0.,.45,0.),fl); n=rx(n,vec3(0.),fl);
  p.y += (abs(sin(d2.x))*.05*(1.-gal) + (.5+.5*sin(d2.x+2.2))*.17*gal)*amp;
  float s1 = -.62*sit*(1.-back); vec3 rp=vec3(0.,.28,-.30); p = rx(p,rp,s1); n=rx(n,vec3(0.),s1); p.y -= .13*sit + .19*loaf;
  // whole body
  float sq=abs(d1.w); p.y*=sq; p.xz/=sqrt(max(sq,.2)); vec3 ct=vec3(0.,.42,0.);
  p = rz(p,ct,d1.y); n=rz(n,vec3(0.),d1.y); p = rx(p,ct,d1.x); n=rx(n,vec3(0.),d1.x); p = ry(p,vec3(0.),d0.w); n=ry(n,vec3(0.),d0.w);
  p.y -= aI.y*aI.y*uFur*.35*aP.w*step(aP.z,.5);
  if(aI.y>0. && aP.z>.5) p=vec3(0.,-9.,0.);
  gCurve = d1.z>12. ? 0. : 1.;
  p = p*d1.z + d0.xyz;
}`;
const GLSL_COAT = /* glsl */`
varying vec3 vRest; varying vec4 vPart; varying vec4 vEye; varying vec4 vLook; varying vec3 vCA, vCB, vCC, vCE, vVC; varying vec2 vLegs;
uniform vec3 uRim; uniform float uTime, uGlow, uDens;
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 coat(vec3 p, float id, float seed){
  float hw=vPart.x, t=vPart.y, nz=vn(p*7.+seed*50.), ax=abs(p.x), leg=vLegs.x; vec3 c=vCA;
  float chest=smoothstep(.05,-.05,p.y-(.30+.36*smoothstep(-.1,.4,p.z))+(nz-.5)*.14)*(1.-hw)*step(t,0.);
  float muz=smoothstep(.22,.15,length((p-vec3(0.,.77,.70))*vec3(1.,1.2,.9))), blaze=smoothstep(.055,.03,ax-.05*smoothstep(1.1,.8,p.y))*smoothstep(.5,.62,p.z)*hw, paw=smoothstep(.17,.13,p.y+(nz-.5)*.08)*step(t,0.), tip=smoothstep(.72,.8,t);
  if(id<.5) c=mix(c,vCB,smoothstep(.35,.8,nz)*.25);
  else if(id<1.5){ float s=sin((p.z*(1.-hw)+hw*(p.y*.3+ax*.9))*34.+nz*4.); float top=mix(smoothstep(.34,.55,p.y),smoothstep(.93,1.0,p.y),hw); if(t>0.){s=sin(t*30.+nz);top=1.;} if(leg>.5){s=sin(p.y*40.+nz*2.);top=.8;} c=mix(c,vCB,smoothstep(-.05,.45,s)*top*.9); c=mix(c,vCC,max(max(muz,chest),paw*step(.5,seed))); }
  else if(id<2.5) c=mix(c,vCC,max(max(muz,chest*smoothstep(-.15,.1,p.z)),paw));
  else if(id<3.5){ float k=max(max(smoothstep(.30,.14,length((p-vec3(0.,.83,.68))*vec3(1.,.95,.8))),smoothstep(1.04,1.12,p.y)),max(smoothstep(.3,.08,p.y)*step(t,0.),smoothstep(.0,.3,t))); c=mix(c,vCB,k); }
  else if(id<4.5){ float a=vn(p*3.6+seed*91.), b=vn(p*3.3+seed*37.+9.); c=mix(c,vCB,smoothstep(.52,.56,a)); c=mix(c,vCC,smoothstep(.58,.62,b)); c=mix(c,vCA,max(muz,chest)); }
  else if(id<5.5){ vec3 q=p*6.5+seed*9.; vec3 i=floor(q); float m=9.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 o=i+vec3(x,y,z); vec3 r=vec3(h13(o),h13(o+7.),h13(o+13.)); m=min(m,length(o+r-q)/(.24+.3*h13(o+3.))); } c=mix(vCB,c,smoothstep(.9,1.1,m)); c=mix(c,vCB,smoothstep(1.1,1.16,p.y)); }
  else if(id<6.5){ float ruff=smoothstep(.17,.1,abs((p.y-.62)*.6+(p.z-.24)*.8))*(1.-step(.9,hw)); c=mix(c,vCB,leg*.7*smoothstep(.1,.3,p.y)*step(p.y,.36)); c=mix(c,vCC,clamp(max(max(muz*step(.62,p.z),max(blaze,ruff)),max(max(chest,paw),tip)),0.,1.)); }
  else if(id<7.5) c=mix(c,vCC,clamp(max(max(muz,blaze),max(max(chest,paw*1.2),tip)),0.,1.));
  else if(id<8.5) c*=.8+.5*sin(p.z*9.+p.y*7.+uTime*4.)*.5+.4;
  else if(id<9.5) c=mix(mix(vCA,vCB,smoothstep(.35,.65,vn(p*9.))),vCC,smoothstep(.55,.75,vn(p*4.+3.))*smoothstep(.5,1.,p.y));
  else { float neb=vn(p*4.+uTime*.05)*.6+vn(p*9.-uTime*.04)*.4; c=mix(vCA,vCB,smoothstep(.35,.7,neb)); c=mix(c,vCC,smoothstep(.62,.85,neb)); }
  return c;
}`;

export class Creatures {
  constructor(scene, q) {
    this.data = new Float32Array(TEX * 4 * MAX); this.tex = new THREE.DataTexture(this.data, TEX, MAX, THREE.RGBAFormat, THREE.FloatType);
    this.u = { tCre: { value: this.tex }, uTime: { value: 0 }, uFur: { value: .085 }, uRim: { value: new THREE.Color(.5, .5, .6) }, uGlow: { value: 0 }, uDens: { value: 60 } };
    this.shells = q.shells; this.cell = q.cell; this.used = 0; this.meshes = {}; this.scene = scene;
    this.add('cat', assemble(CAT, q.cell, false), .55); this.add('dog', assemble(DOG, q.cell, true), .60);
    for (const k in HATS) this.add(k, mergeGeometries(HATS[k]()), .55, 1);
  }
  add(name, base, tailY, hat) {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; Object.assign(g.attributes, base.attributes);
    const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2 * (hat ? 1 : this.shells + 1)), 2); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', a); g.instanceCount = 0;
    const inject = (s, depth) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n#define TAILY ${tailY.toFixed(3)}\n#define CURVE_MUL gCurve\n${depth ? 'attribute vec3 color;' : ''}${GLSL_POSE}`)
        .replace('#include <beginnormal_vertex>', 'vec3 cP; vec3 objectNormal; pose(cP, objectNormal);')
        .replace('#include <begin_vertex>', depth ? 'vec3 cP, cN; pose(cP, cN); vec3 transformed = cP;' : 'vec3 transformed = cP;')
        .replace('#include <color_vertex>', '').replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_FOG\n vFogDepth *= gCurve<.5?.5:1.;\n#endif');
      if (depth) return;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n#define TAILY ${tailY.toFixed(3)}\n` + GLSL_COAT).replace('#include <color_fragment>', /* glsl */`
        float mat=vPart.z, sh=vLook.x; vec3 C=vVC, em=vec3(0.); float gloss=0.;
        if(mat<.5){
          if(sh>0.){ vec3 q=vRest*uDens*(vLook.y>8.5?2.6:vLook.w), ci=floor(q); float r=h13(ci); if(r*1.08<sh) discard; vec3 l=fract(q)-.5; vec3 nn=normalize(cross(dFdx(vRest),dFdy(vRest))); l-=nn*dot(l,nn); if(length(l)>.72*(1.-sh*.75)) discard; C=coat(vRest,vLook.y,vLook.z)*(.86+.3*r); }
          else C=coat(vRest,vLook.y,vLook.z);
          C*=mix(.62,1.12,pow(sh,.7)); 
          if(abs(vEye.x)>.62 && vRest.z>.43 && vPart.x>.9 && abs(vRest.x)<.262-.1*(vRest.y-1.1)) C=mix(C,vec3(.93,.52,.52)*(.4+.6*C),.55*float(TAILY<.58));
          vec3 m=vRest-vec3(0.,.775,.7); if(TAILY<.58 && m.z>.0){ float ln=min(abs(m.y+.012-.02*abs(sin(m.x*44.)))+step(.075,abs(m.x)), abs(m.x)+step(.03,abs(m.y-.01))); C*=mix(.25,1.,smoothstep(.003,.011,ln)); }
          if(vLook.y>7.5&&vLook.y<8.5) em=C*.35;
          if(vLook.y>9.5){ em=C*.55; vec3 sc=vRest*46.; float st=h13(floor(sc)); em+=smoothstep(.965,1.,st)*smoothstep(.45,.0,length(fract(sc)-.5))*vec3(3.)*(.6+.4*sin(uTime*3.+st*900.)); }
        } else if(mat<1.5){
          vec2 e=vEye.xy; float r=length(e), lid=vEye.w; bool dog=TAILY>.58; float pw=dog?.42:mix(.16,.74,vEye.z), ph=dog?.42:mix(.72,.8,vEye.z);
          vec3 iris=mix(vCE*1.25,vCE*.45,smoothstep(.2,1.,r+e.y*.3)); iris*=.85+.3*sin(atan(e.y,e.x)*24.)*.3;
          C=mix(iris,vec3(.012),smoothstep(1.05,.93,length(e/vec2(pw,ph)))); C=mix(C,vec3(.02),smoothstep(.84,.93,r));
          em+=vCE*uGlow*smoothstep(1.,.8,r)*(1.-smoothstep(1.05,.93,length(e/vec2(pw,ph)))*.7);
          float g1=smoothstep(.27,.2,length(e-vec2(-.28,.36))), g2=smoothstep(.13,.08,length(e-vec2(.3,-.32))); em+=vec3(1.)*(g1+g2*.6); gloss=1.;
          float up=e.y-(1.02-2.1*lid)+e.x*sign(vRest.x)*.0; if(up>0.||e.y<-1.02+.55*lid||r>5.){ C=coat(vRest,vLook.y,vLook.z)*(up<.12&&r<5.&&lid<.85?.45:.9); em=vec3(0.); if(lid>.85) C=(C*1.2+.035)*mix(.12,1.,smoothstep(.05,.13,abs(e.y+.42-.5*e.x*e.x))); }
        } else if(mat>4.5&&mat<5.5){ float fr=1.-abs(dot(normalize(vViewPosition),normalize(vNormal))); vec2 hx=gl_FragCoord.xy; float hl=smoothstep(.965,.985,dot(normalize(vNormal),normalize(vec3(-.45,.6,.6)))); if(fr<.72+.2*fract(sin(dot(hx,vec2(12.98,78.2)))*43758.) && hl<.5) discard; C=vVC; em=vVC*(.2+hl*.45); }
        else if(mat>3.5&&mat<4.5) em=vec3(.35);
        diffuseColor.rgb=C;`)
        .replace('#include <emissivemap_fragment>', /* glsl */`{ float rm=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),2.4); totalEmissiveRadiance+=em+(mat<.5?(C*.7+.12)*rm*uRim*(.35+.65*clamp(normal.y*.5+.6,0.,1.)):vec3(0.)); }`);
    };
    const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = s => inject(s); m.customProgramCacheKey = () => 'cre' + tailY;
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    const dm = mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = s => inject(s, true); dm.customProgramCacheKey = () => 'cred' + tailY;
    // shells don't need to cast shadows: draw only the skins in the shadow pass
    mesh.onBeforeShadow = () => { mesh.userData.n = g.instanceCount; g.instanceCount = mesh.userData.skins || 0; }; mesh.onAfterShadow = () => { g.instanceCount = mesh.userData.n; };
    mesh.userData = { hat, rows: [], a }; this.meshes[name] = mesh; this.scene.add(mesh);
  }
  begin() { this.used = 0; for (const k in this.meshes) this.meshes[k].userData.rows.length = 0; }
  /** claim a row for this frame. o: see defaults for every animatable knob */
  put(kind, look, o, hat) {
    if (this.used >= MAX) return; const r = this.used++, d = this.data, s = look;
    d.set([o.x, o.y, o.z, o.yaw || 0, o.pitch || 0, o.roll || 0, o.scale * (s.size || 1), o.squash ?? 1, o.phase || 0, o.amp || 0, o.gallop || 0, o.tail ?? .6, o.hy || 0, o.hp || 0, o.sit || 0, o.loaf || 0,
      o.pupil ?? .3, o.lid ?? .2, s.fat || 0, o.fluff || 0, s.pat, s.seed || 0, s.leg || 1, o.dens || 1, s.A.r, s.A.g, s.A.b, s.fur || 1, s.B.r, s.B.g, s.B.b, o.wag || 0, s.C.r, s.C.g, s.C.b, o.tilt || 0, s.E.r, s.E.g, s.E.b, o.air || 0], r * TEX * 4);
    this.meshes[kind].userData.rows.push(r); if (hat && this.meshes[hat]) this.meshes[hat].userData.rows.push(r);
  }
  end(time) {
    this.u.uTime.value = time; this.tex.needsUpdate = true;
    for (const k in this.meshes) {
      const m = this.meshes[k], { rows, a, hat } = m.userData, S = hat ? 0 : this.shells; let q = 0;
      for (let s = 0; s <= S; s++) for (const r of rows) { a.array[q++] = r; a.array[q++] = S ? s / S * .96 : 0; }
      a.needsUpdate = true; m.geometry.instanceCount = q / 2; m.userData.skins = rows.length; m.visible = rows.length > 0;
    }
  }
}

// ---- coats
const c = h => new THREE.Color(h), look = (pat, A, B, C, E, o = {}) => ({ pat, A: c(A), B: c(B), C: c(C), E: c(E), ...o });
const pick = (a, r) => a[Math.floor(r * a.length) % a.length];
export function catLook(type, seed, size = 1) {
  const s2 = (seed * 7.13) % 1, eyes = pick(['#8fd14f', '#ffc53d', '#5ec8c0', '#e8a02f'], s2), o = { seed, size };
  switch (type) {
    case 'ginger': return look(1, pick(['#f29a3f', '#f7ab58', '#e8862c'], s2), '#c2591a', '#fff1dc', eyes, o);
    case 'chonk': return look(pick([0, 1, 4], s2), pick(['#8d93a3', '#a39a90', '#f3eee6'], s2), pick(['#6d7384', '#5d534a', '#e08a3a'], s2), pick(['#ffffff', '#efe6da', '#3b3431'], s2), '#ffb02e', { ...o, fat: 1.15, leg: .72, fur: 1.25 });
    case 'siamese': return look(3, '#f3e3c8', '#4a3228', '#fff', '#4fb4ff', { ...o, fur: .6, fat: -.18, leg: 1.12 });
    case 'tux': return look(2, '#23232b', '#33333f', '#ffffff', pick(['#a8e05f', '#ffd23f'], s2), o);
    case 'queen': return look(1, '#d9cbb8', '#8f7a68', '#ffffff', '#6fd3a5', { ...o, fur: 2.1, fat: .3 });
    case 'kitten': return look(pick([0, 1, 2, 4], seed), pick(['#c9c4bd', '#f5b56b', '#2c2c35', '#fffaf2'], seed), pick(['#a9a39a', '#d98336', '#3c3c48', '#ef9a4d'], seed), pick(['#fff', '#fff3e0', '#fff', '#3a3230'], seed), pick(['#74c7ff', '#9be15d'], s2), { ...o, leg: .82, fat: .2 });
    case 'void': return look(0, '#101016', '#1c1a28', '#101016', pick(['#ffe03d', '#b6ff3d', '#ffb13d'], s2), { ...o, fur: .8 });
    case 'houdini': return look(1, pick(['#a08b72', '#8f8f94'], s2), '#4a4038', '#efe3d0', '#b7e35a', o);
    case 'gold': return look(8, '#ffcc33', '#ffdd66', '#fff2a8', '#fff', o);
  }
}
const DOG_EYE = '#3fa9ff';
export const DOG_LOOK = {
  biscuit: look(6, '#1f1d22', '#a5622c', '#fdfaf4', DOG_EYE, { seed: .3, size: 1.12, fur: 1.1 }),
  waffles: look(7, '#e8963f', '#c97a2c', '#fffaf0', DOG_EYE, { seed: .5, size: 1.08, fur: 1, leg: .55, fat: .35 }),
  pickle: look(5, '#fbfaf7', '#1c1b1f', '#fff', DOG_EYE, { seed: .7, size: 1.16, fur: .35, leg: 1.08, fat: -.1 }),
  gravy: look(0, '#e6b064', '#f3cd8f', '#fff', DOG_EYE, { seed: .2, size: 1.2, fur: 1.5, fat: .1 }),
  steve: { ...catLook('ginger', .4, 1.18), E: c(DOG_EYE) },
};
export const HAT_FOR = { queen: 'crown', tux: 'mortar', siamese: 'bow' };
export const WORLD_HAT = { snow: 'santa', night: 'witch', moon: 'bubble' };
export const TITAN = {
  meadow: look(9, '#6fae3c', '#4c8f34', '#a9cf54', '#ffd45a', { seed: .1 }), sakura: look(9, '#e79ab4', '#c56c90', '#ffd3de', '#ffe08a', { seed: .1 }), snow: look(9, '#dfe9f7', '#a9bfe0', '#ffffff', '#8fe0ff', { seed: .1 }),
  night: look(0, '#1a1330', '#2a1d48', '#1a1330', '#ffb52e', { seed: .1 }), room: look(1, '#f0983c', '#c2591a', '#fff1dc', '#8fd14f', { seed: .1 }), moon: look(10, '#1b1250', '#5a2a9c', '#e06ad0', '#ffd76a', { seed: .1 }),
};
