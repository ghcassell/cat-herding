// HDR → bloom → tilt-shift → grade. One small file instead of a stack of composer passes.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fs, u) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: u, depthTest: false, depthWrite: false }));
const v = x => ({ value: x });

export class Post {
  constructor(r, q) {
    this.r = r; this.on = !q.low; const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa ?? 4 });
    this.dn = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, o)); this.up = this.dn.slice(0, 5).map(() => new THREE.WebGLRenderTarget(4, 4, o));
    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float th; void main(){ vec3 c=texture2D(t,vUv).rgb*.25; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*px*1.5; c+=texture2D(t,vUv+o).rgb*.1875; } c=min(c,vec3(12.)); if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th*.8,th*1.7,l); } gl_FragColor=vec4(c,1.); }`, { t: v(null), px: v(new THREE.Vector2()), th: v(0) });
    this.tent = pass(`uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 c=texture2D(t,vUv).rgb*.25; c+=(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*.125; c+=(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv-vec2(px.x,-px.y)).rgb)*.0625; gl_FragColor=vec4(c*.92+texture2D(b,vUv).rgb,1.); }`, { t: v(null), b: v(null), px: v(new THREE.Vector2()) });
    this.fin = pass(`uniform sampler2D t,b; uniform vec2 px; uniform float bloom,expo,tilt,foc,time,hit,sat,fade,asp; uniform vec3 tint;
      vec3 film(vec3 x){ x*=.72; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 u=vUv; float d=smoothstep(.17,.62,abs(u.y-foc))*tilt; vec3 c=texture2D(t,u).rgb;
        if(d>.02){ float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.28; float w=1.; for(int i=0;i<12;i++){ float a=float(i)*2.39996+n, r=sqrt((float(i)+.5)/12.)*d*7.; vec3 s=min(texture2D(t,u+vec2(cos(a),sin(a))*r*px).rgb,vec3(4.)); c+=s; w+=1.; } c/=w; }
        if(hit>.02){ vec2 o=(u-.5)*hit*.012; c.r=texture2D(t,u+o).r; c.b=texture2D(t,u-o).b; }
        c+=texture2D(b,u).rgb*bloom*.32; c=film(c*expo*tint); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c=mix(c,c*c*(3.-2.*c),.22);
        vec2 q=(u-.5)*vec2(min(asp,1.8)/1.4,1.); c*=1.-.42*smoothstep(.35,.95,length(q)); c*=fade; c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.016; gl_FragColor=vec4(c,1.); }`,
      { t: v(this.main.texture), b: v(this.up[0].texture), px: v(new THREE.Vector2()), bloom: v(.5), expo: v(1), tilt: v(1), foc: v(.46), time: v(0), hit: v(0), sat: v(1.08), fade: v(1), asp: v(1.7), tint: v(new THREE.Color(1, 1, 1)) });
    this.u = this.fin.material.uniforms;
  }
  size(w, h) { this.main.setSize(w, h); let a = w, b = h; this.dn.forEach((t, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); t.setSize(a, b); this.up[i]?.setSize(a, b); }); this.u.px.value.set(1 / w, 1 / h); this.u.asp.value = w / h; }
  render(scene, cam) {
    const r = this.r; if (!this.on) { r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = this.u.expo.value * 1.15 * this.u.fade.value; r.setRenderTarget(null); r.render(scene, cam); return; }
    r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.main); r.render(scene, cam); let src = this.main; const d = this.down.material.uniforms, t = this.tent.material.uniforms;
    this.dn.forEach((o, i) => { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.th.value = i ? 0 : .95; r.setRenderTarget(o); this.down.render(r); src = o; });
    for (let i = 4; i >= 0; i--) { t.t.value = src.texture; t.b.value = this.dn[i].texture; t.px.value.set(1 / src.width, 1 / src.height); r.setRenderTarget(this.up[i]); this.tent.render(r); src = this.up[i]; }
    r.setRenderTarget(null); this.fin.render(r);
  }
}
