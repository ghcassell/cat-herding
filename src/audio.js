// 100% synthesised audio. Cats are formant voices, so they can meow AND sing.
// Every cat you box joins the choir: lead gets louder and gains harmonies as The Box fills.
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = n => { const m = /^([A-G])(#|b)?(\d)$/.exec(n); return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const CH = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], dim: [0, 3, 6] };
const chord = s => { const m = /^([A-G])(#|b)?(m|7|dim)?$/.exec(s), r = midi(m[1] + (m[2] || '') + '3'); return CH[m[3] || ''].map(i => r + i); };
/** "E5 1 - .5 G5 2" → [{b, m, d}] */
const mel = str => { const a = str.trim().split(/\s+/), out = []; let b = 0; for (let i = 0; i < a.length; i += 2) { const d = +a[i + 1]; if (a[i] !== '-') out.push({ b, m: midi(a[i]), d }); b += d; } return { ev: out, len: b }; };
const rep = (s, n) => Array(n).fill(s).join(' ');

const JB = 'E5 1 E5 1 E5 2 E5 1 E5 1 E5 2 E5 1 G5 1 C5 1.5 D5 .5 E5 4 F5 1 F5 1 F5 1.5 F5 .5 F5 1 E5 1 E5 1 E5 .5 E5 .5';
const HALL = 'B3 .5 C#4 .5 D4 .5 E4 .5 F#4 .5 D4 .5 F#4 1 F4 .5 C#4 .5 F4 1 E4 .5 C4 .5 E4 1 B3 .5 C#4 .5 D4 .5 E4 .5 F#4 .5 D4 .5 F#4 .5 B4 .5 A4 .5 F#4 .5 D4 .5 F#4 .5 A4 2';
const HALLB = 'F#4 .5 G#4 .5 A#4 .5 B4 .5 C#5 .5 A#4 .5 C#5 1 D5 .5 A#4 .5 D5 1 C#5 .5 A#4 .5 C#5 1 F#4 .5 G#4 .5 A#4 .5 B4 .5 C#5 .5 A#4 .5 C#5 1 D5 .5 A#4 .5 D5 1 C#5 2';
const up = (s, k = 1) => s.replace(/([A-G]#?)(\d)/g, (_, n, o) => n + (+o + k));
const WT = 'G4 .25 G4 .25 G4 .5 G4 .25 G4 .25 G4 .5 G4 .25 G4 .25 C5 .5 D5 .5 E5 .5 G4 .25 G4 .25 G4 .5 G4 .25 G4 .25 C5 .5 E5 .25 E5 .25 D5 .5 B4 .5 G4 .5 G4 .25 G4 .25 G4 .5 G4 .25 G4 .25 G4 .5 G4 .25 G4 .25 C5 .5 D5 .5 E5 .5 C5 .25 E5 .25 G5 1.25 F5 .25 E5 .25 D5 .25 C5 .5 E5 .5 C5 .5';
const WT2 = 'C5 .25 C5 .25 C5 .5 C5 .25 C5 .25 C5 .5 C5 .25 C5 .25 F5 .5 G5 .5 A5 .5 C5 .25 C5 .25 C5 .5 C5 .25 C5 .25 F5 .5 A5 .25 A5 .25 G5 .5 E5 .5 C5 .5 C5 .25 C5 .25 C5 .5 C5 .25 C5 .25 C5 .5 C5 .25 C5 .25 F5 .5 G5 .5 A5 .5 F5 .25 A5 .25 C6 1.25 A#5 .25 A5 .25 G5 .25 F5 .5 A5 .5 F5 .5';
const ODE = 'F#5 1 F#5 1 G5 1 A5 1 A5 1 G5 1 F#5 1 E5 1 D5 1 D5 1 E5 1 F#5 1 ', ODEC = 'E5 1.5 D5 .5 D5 2 ';
const SK3 = 'A5 1 B5 1 C6 1 B5 1 A5 1 B5 .5 A5 .5 F5 2 E5 1 C5 1 E5 1 F5 1 E5 1 E5 .5 C5 .5 B4 2 ';
const CAN = 'C5 2 D5 .5 F5 .5 E5 .5 D5 .5 G5 1 G5 1 G5 .5 A5 .5 E5 .5 F5 .5 D5 1 D5 1 D5 .5 F5 .5 E5 .5 D5 .5 ';

// drums: per beat-grid strings, 2 chars per beat. k kick s snare h hat b woodblock j sleigh t taiko . rest
export const SONGS = {
  title: { bpm: 112, bar: 4, inst: 'pizz', choir: .9, comp: 'pad', bass: 'march', drums: 'k.h.s.h.', chords: 'D A Bm A D A Bm A A D A Bm D A Bm D', lead: ODE + 'F#5 1.5 E5 .5 E5 2 ' + ODE + ODEC + 'E5 1 E5 1 F#5 1 D5 1 E5 1 F#5 .5 G5 .5 F#5 1 D5 1 E5 1 F#5 .5 G5 .5 F#5 1 E5 1 D5 1 E5 1 A4 2 ' + ODE + ODEC },
  meadow: { bpm: 138, bar: 4, swing: .16, inst: 'whistle', comp: 'stab', bass: 'walk', drums: 'k.hbs.hh', chords: 'C A7 Dm G7 C A7 Dm C F Fm C A7 D7 D7 Dm G7',
    lead: 'E5 .5 G5 .5 - .5 E5 .5 C5 1 - 1 C#5 .5 E5 .5 - .5 C#5 .5 A4 1 - 1 D5 .5 F5 .5 A5 .5 F5 .5 D5 1 - .5 E5 .5 F5 .5 D5 .5 B4 .5 G4 .5 - 1 G4 .5 G#4 .5 A4 .5 C5 .5 E5 .5 G5 .5 E5 1 C5 1 C#5 .5 E5 .5 G5 .5 E5 .5 A5 1 - 1 A5 .5 F5 .5 D5 .5 F5 .5 G5 .5 F5 .5 D5 .5 B4 .5 C5 1 G4 .5 C5 .5 C5 1 - 1 F5 1 A5 .5 F5 .5 C6 1 A5 1 F5 1 G#5 .5 F5 .5 C6 .5 G#5 .5 F5 1 E5 .5 G5 .5 C6 .5 G5 .5 E5 1 - 1 C#5 .5 E5 .5 A5 .5 G5 .5 E5 1 - 1 F#5 1 - .5 F#5 .5 A5 .5 F#5 .5 D5 1 C6 1 - .5 A5 .5 F#5 .5 D5 .5 - 1 F5 .5 A5 .5 C6 .5 A5 .5 F5 .5 D5 .5 - 1 B5 .5 A5 .5 G5 .5 F5 .5 D5 .5 B4 .5 G4 1' },
  sakura: { bpm: 104, bar: 4, inst: 'koto', comp: 'arp', bass: 'root', drums: 't..bt.tb', chords: 'Am Am Am Dm Am E Am Dm Am E Am Am Dm E Am E', lead: rep('A5 1 A5 1 B5 2', 2) + ' ' + SK3 + SK3 + rep('A5 1 A5 1 B5 2', 2) + ' E5 1 F5 1 B5 .5 A5 .5 F5 1 E5 4 - 8' },
  snow: { bpm: 196, bar: 4, inst: 'bell', comp: 'stab', bass: 'march', drums: 'kjsjkjsj', chords: 'C C C C F C D7 G7 C C C C F C G7 C C C C F F G7 G7 C C C C F F G7 G7 C', lead: JB + ' E5 1 D5 1 D5 1 E5 1 D5 2 G5 2 ' + JB + ' G5 1 G5 1 F5 1 D5 1 C5 4 G4 1 E5 1 D5 1 C5 1 G4 3 G4 .5 G4 .5 G4 1 E5 1 D5 1 C5 1 A4 4 A4 1 F5 1 E5 1 D5 1 B4 4 G5 1 G5 1 F5 1 D5 1 E5 4 G4 1 E5 1 D5 1 C5 1 G4 4 G4 1 E5 1 D5 1 C5 1 A4 3 A4 1 A4 1 F5 1 E5 1 D5 1 G5 1 G5 1 G5 1 G5 1 A5 1 G5 1 F5 1 D5 1 C5 2 G5 2' },
  night: { bpm: 122, bar: 4, accel: .5, inst: 'pizz', comp: 'stab', bass: 'march', drums: 'k.b.s.bb', chords: 'Bm C#dim Bm D Bm C#dim Bm D F# F# F# F# F# F# F# F# Bm C#dim Bm D Bm C#dim Bm D', lead: [HALL, HALL, HALLB, up(HALLB), up(HALL), up(HALL)].join(' ') },
  room: { bpm: 152, bar: 4, inst: 'pizz', comp: 'stab', bass: 'march', drums: 'k.shk.sh', chords: 'C C G C C C G C F C G C F C D7 G7', lead: CAN + 'C5 .5 C6 .5 B5 .5 A5 .5 G5 .5 F5 .5 E5 .5 D5 .5 ' + CAN + 'C5 .5 G5 .5 D5 .5 E5 .5 C5 2 ' + 'A5 1 A5 .5 C6 .5 A5 1 F5 1 G5 1 G5 .5 C6 .5 G5 1 E5 1 F5 .5 G5 .5 F5 .5 E5 .5 D5 1 B4 1 C5 .5 E5 .5 G5 .5 E5 .5 C6 2 A5 1 A5 .5 C6 .5 A5 1 F5 1 G5 1 G5 .5 C6 .5 G5 1 E5 1 F#5 .5 A5 .5 C6 .5 A5 .5 F#5 1 D5 1 G5 1 - 1 G4 .5 A4 .5 B4 .5 G4 .5' },
  boss: { bpm: 104, bar: 3, inst: 'brass', comp: 'pad', bass: 'root', drums: 'k.shhh', chords: 'Bm Bm D D D D F# F#', lead: 'B4 .5 F#4 .167 B4 .333 D5 1 B4 1 D5 .5 B4 .167 D5 .333 F#5 1 D5 1 F#5 .5 D5 .167 F#5 .333 A5 1 A4 1 D5 .5 A4 .167 D5 .333 F#5 2 D5 .5 A4 .167 D5 .333 F#5 1 D5 1 F#5 .5 D5 .167 F#5 .333 A5 1 F#5 1 A5 .5 F#5 .167 A5 .333 C#6 1 C#5 1 F#5 .5 C#5 .167 F#5 .333 A#5 2' },
  moon: { bpm: 172, bar: 3, inst: 'bell', comp: 'waltz', bass: 'root', drums: '..h.h.', chords: 'D D D D D D D A7 A7 A7 A7 A7 A7 A7 A7 D D D D D D D D G G Em Em D D A7 A7 D', lead: '- 2 D4 1 D4 1 F#4 1 A4 1 A4 2 A5 1 A5 2 F#5 1 F#5 2 D4 1 D4 1 F#4 1 A4 1 A4 2 A5 1 A5 2 G5 1 G5 2 C#4 1 C#4 1 E4 1 B4 1 B4 2 B5 1 B5 2 G5 1 G5 2 C#4 1 C#4 1 E4 1 B4 1 B4 2 B5 1 B5 2 F#5 1 F#5 2 D4 1 D4 1 F#4 1 A4 1 D5 2 D6 1 D6 2 A5 1 A5 2 D4 1 D4 1 F#4 1 A4 1 D5 2 D6 1 D6 2 B5 1 B5 2 E4 1 E4 1 G4 1 B4 1 B4 2 G#4 1 A4 2 F#5 1 F#5 1 D5 1 F#4 1 F#4 2 E4 1 B4 2 A4 1 D4 3' },
  finale: { bpm: 146, bar: 4, inst: 'brass', comp: 'stab', bass: 'march', drums: 'khshkkss', chords: 'C G C C C G C C F C F F F C F F', lead: [WT, WT, WT2, up(WT)].join(' ') },
};
SONGS.moonboss = SONGS.finale;

export class Audio {
  constructor() { this.vol = { music: .7, sfx: .9 }; this.chord = [60, 64, 67]; this.rate = 1; this.choir = 0; this.q = []; }
  start() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.c = new AC({ latencyHint: 'interactive' }), g = v => { const n = c.createGain(); n.gain.value = v; return n; };
    this.master = g(.85); const cp = c.createDynamicsCompressor(); cp.threshold.value = -15; cp.ratio.value = 5; cp.release.value = .18; this.master.connect(cp); cp.connect(c.destination);
    this.mus = g(this.vol.music * .5); this.sfx = g(this.vol.sfx); this.rev = c.createConvolver(); const n = c.sampleRate * 1.7, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.7); } this.rev.buffer = b; const rg = g(.32); this.rev.connect(rg); rg.connect(this.master); this.ms = g(.35); this.mus.connect(this.ms); this.ms.connect(this.rev); this.mus.connect(this.master); this.sfx.connect(this.master); this.ss = g(.22); this.sfx.connect(this.ss); this.ss.connect(this.rev);
    const nb = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // purr bed: grows with every boxed cat
    const pn = c.createBufferSource(); pn.buffer = nb; pn.loop = true; const pf = c.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 210; const pa = g(.5), lfo = c.createOscillator(); lfo.type = 'sawtooth'; lfo.frequency.value = 25; const lg = g(.5); lfo.connect(lg); lg.connect(pa.gain); this.purrG = g(0); pn.connect(pf); pf.connect(pa); pa.connect(this.purrG); this.purrG.connect(this.sfx); pn.start(); lfo.start();
    this.lz = c.createOscillator(); this.lz.type = 'triangle'; this.lz.frequency.value = 1320; this.lzG = g(0); const lv = c.createOscillator(), lvg = g(60); lv.frequency.value = 13; lv.connect(lvg); lvg.connect(this.lz.frequency); this.lz.connect(this.lzG); this.lzG.connect(this.sfx); this.lz.start(); lv.start();
    const vo = c.createOscillator(); vo.type = 'sawtooth'; vo.frequency.value = 92; this.vf = c.createBiquadFilter(); this.vf.type = 'bandpass'; this.vf.frequency.value = 500; this.vf.Q.value = .8; const vn = c.createBufferSource(); vn.buffer = nb; vn.loop = true; this.vG = g(0); vo.connect(this.vf); vn.connect(this.vf); this.vf.connect(this.vG); this.vG.connect(this.sfx); vo.start(); vn.start(); this.vo = vo;
    setInterval(() => this.tick(), 40); if (this.want) this.play(this.want);
  }
  setVol(k, v) { this.vol[k] = v; if (!this.c) return; const n = k === 'music' ? this.mus : this.sfx; n.gain.setTargetAtTime(k === 'music' ? v * .5 : v, this.c.currentTime, .03); }
  to(p, v, t = .08) { if (this.c) p.setTargetAtTime(v, this.c.currentTime, t); }
  laser(on) { if (this.c) this.to(this.lzG.gain, on ? .028 : 0, .03); }
  vac(k) { if (this.c) { this.to(this.vG.gain, k * .5, .15); this.to(this.vf.frequency, 350 + k * 1100, .3); this.to(this.vo.frequency, 70 + k * 60, .4); } }
  purr(n) { if (this.c) this.to(this.purrG.gain, Math.min(.32, n * .028), .4); }

  // ---- building blocks
  env(g, t, a, v, d, end = .0001) { g.setValueAtTime(.0001, t); g.linearRampToValueAtTime(v, t + a); g.exponentialRampToValueAtTime(end, t + Math.max(a + .01, d)); }
  osc(t, type, f, d, v, out = this.sfx, f2, a = .004) { const o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); this.env(g.gain, t, a, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .03); return o; }
  noise(t, d, v, type = 'highpass', f = 5000, out = this.sfx, f2, Q = .7) { const n = this.c.createBufferSource(); n.buffer = this.nb; n.loop = true; const b = this.c.createBiquadFilter(); b.type = type; b.Q.value = Q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); const g = this.c.createGain(); this.env(g.gain, t, .003, v, d); n.connect(b); b.connect(g); g.connect(out); n.start(t, Math.random()); n.stop(t + d + .03); }
  /** A sweet "m-ee-oow": closed lips, mouth opens while the pitch arches up, then a long rounded "oo". sing holds the note, up ends it like a question, grump sours it */
  meow(t, f, d, v, { sing = false, out = this.sfx, pan = 0, grump = 0, up = false } = {}) {
    const c = this.c; if (!c) return; t = t || c.currentTime; v *= .58; if (sing) while (f < 400) f *= 2; // below this a cat sounds like a cow
    if (!this.reed) { const n = 28, im = new Float32Array(n); for (let k = 1; k < n; k++) im[k] = Math.pow(k, -1.45); this.reed = c.createPeriodicWave(new Float32Array(n), im); }
    const o = c.createOscillator(), g = c.createGain(), end = t + d, at = k => t + d * k; o.setPeriodicWave(this.reed);
    const path = (p, pts) => { p.setValueAtTime(pts[0][1], t); for (const [k, x] of pts.slice(1)) p.exponentialRampToValueAtTime(x, at(k)); };
    path(o.frequency, (sing ? [[0, .92], [Math.min(.3, .06 / d), 1], [.75, 1], [1, .97]] : up ? [[0, .84], [.3, .98], [.6, 1], [1, 1.24]] : [[0, .82], [.2, 1.04], [.38, 1.13], [.6, 1.04], [1, .76 - grump * .14]]).map(([k, x]) => [k, x * f]));
    const vb = c.createOscillator(), vg = c.createGain(); vb.frequency.value = 5.8 + grump * 5; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * (.011 + grump * .022), at(.6)); vb.connect(vg); vg.connect(o.frequency);
    // the mouth: a lid that opens and closes, plus two formants gliding m → ee → ah → oo
    const sc = Math.max(.85, Math.min(1.3, Math.pow(f / 640, .4))), flt = (type, Q, gain, pts) => { const b = c.createBiquadFilter(); b.type = type; b.Q.value = Q; b.gain.value = gain; path(b.frequency, pts.map(([k, x]) => [k, x * sc])); return b; };
    const lid = flt('lowpass', .4, 0, [[0, 620], [.12, 900], [.36, sing ? 3600 : 4600], [.6, 2600], [1, 780]]), f1 = flt('peaking', 1.8, 9, [[0, 480], [.18, 760], [.42, 1250], [1, 560]]), f2 = flt('peaking', 2.6, 13, [[0, 1500], [.2, 2900], [.45, 2050], [1, 950]]);
    const a = Math.min(.09, d * .3); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * .4, t + a * .6); g.gain.linearRampToValueAtTime(v, at(.36)); g.gain.linearRampToValueAtTime(v * .8, at(.6)); g.gain.linearRampToValueAtTime(v * .3, at(.88)); g.gain.linearRampToValueAtTime(.0001, end);
    const br = c.createBufferSource(), bg = c.createGain(); br.buffer = this.nb; br.loop = true; bg.gain.value = .02 + grump * .03; br.connect(bg); bg.connect(lid); // a little breath
    let dst = out; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(out); dst = p; }
    o.connect(lid); lid.connect(f1); f1.connect(f2); f2.connect(g); g.connect(dst); for (const n of [o, vb]) { n.start(t); n.stop(end + .05); } br.start(t, Math.random()); br.stop(end + .05);
  }
  hiss(t, v = .22) { this.noise(t, .45, v, 'bandpass', 3800, this.sfx, 6200, .8); }
  woof(kind, t = this.c.currentTime) {
    const p = { biscuit: 1, waffles: 1.5, pickle: 1.12, gravy: .74, steve: 1.3 }[kind] || 1; if (kind === 'steve') { this.meow(t, 640, .45, .5); return; }
    for (const [dt, k] of [[0, 1], [.085, .55]]) { const o = this.c.createOscillator(), g = this.c.createGain(), b = this.c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(430 * p * (dt ? .8 : 1), t + dt); o.frequency.exponentialRampToValueAtTime(135 * p, t + dt + .13); b.type = 'bandpass'; b.Q.value = 1.4; b.frequency.setValueAtTime(1150 * p, t + dt); b.frequency.exponentialRampToValueAtTime(480 * p, t + dt + .13); this.env(g.gain, t + dt, .006, 1.25 * k, .17); o.connect(b); b.connect(g); g.connect(this.sfx); o.start(t + dt); o.stop(t + dt + .2); } this.noise(t, .09, .35, 'bandpass', 1400 * p, this.sfx, 500, 1);
  }

  // ---- instruments (music bus)
  play1(inst, t, m, d, v) {
    const c = this.c, f = hz(m), M = this.mus;
    if (inst === 'pizz') { this.osc(t, 'triangle', f, .26, v * .75, M); this.osc(t, 'sine', f * 2, .12, v * .28, M); this.noise(t, .018, v * .22, 'bandpass', 2200, M); }
    else if (inst === 'koto') { this.osc(t, 'sawtooth', f * 1.012, .75, v * .16, M, f); this.osc(t, 'triangle', f, 1.05, v * .55, M); this.osc(t, 'sine', f * 3, .25, v * .14, M); }
    else if (inst === 'bell') { this.osc(t, 'sine', f * 2, .9, v * .4, M); this.osc(t, 'sine', f * 5.4, .22, v * .11, M); this.osc(t, 'triangle', f, .4, v * .3, M); }
    else if (inst === 'whistle') { const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f * .96, t); o.frequency.exponentialRampToValueAtTime(f, t + .05); l.frequency.value = 6; lg.gain.value = f * .008; l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * .55, t + .03); g.gain.setValueAtTime(v * .5, t + d * .7); g.gain.linearRampToValueAtTime(.0001, t + d * .96); o.connect(g); g.connect(M); o.start(t); l.start(t); o.stop(t + d); l.stop(t + d); this.noise(t, d * .6, v * .03, 'bandpass', f * 2, M, 0, 8); }
    else if (inst === 'brass') { const g = c.createGain(), b = c.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = 1.2; b.frequency.setValueAtTime(500, t); b.frequency.linearRampToValueAtTime(2600, t + .05); b.frequency.exponentialRampToValueAtTime(900, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * .36, t + .025); g.gain.setValueAtTime(v * .3, t + d * .6); g.gain.linearRampToValueAtTime(.0001, t + d * .95); for (const x of [-7, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = x; o.connect(b); o.start(t); o.stop(t + d); } b.connect(g); g.connect(M); }
    else if (inst === 'bass') { this.osc(t, 'triangle', f, Math.min(.42, d), v * .85, M, f * .985, .008); this.osc(t, 'sine', f * 2, .12, v * .2, M); }
    else if (inst === 'pad') { const b = c.createBiquadFilter(), g = c.createGain(); b.type = 'lowpass'; b.frequency.value = 1100; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * .13, t + .12); g.gain.setValueAtTime(v * .13, t + d * .8); g.gain.linearRampToValueAtTime(.0001, t + d * 1.05); for (const x of [-9, 8]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = x; o.connect(b); o.start(t); o.stop(t + d * 1.1); } b.connect(g); g.connect(M); }
  }
  drum(k, t, v = 1) {
    const M = this.mus; if (k === 'k') this.osc(t, 'sine', 135, .2, .75 * v, M, 42, .002); if (k === 's') { this.noise(t, .13, .26 * v, 'highpass', 1700, M); this.osc(t, 'triangle', 210, .08, .25 * v, M, 140); } if (k === 'h') this.noise(t, .045, .12 * v, 'highpass', 7600, M); if (k === 'b') { this.osc(t, 'sine', 920, .06, .3 * v, M, 850, .001); } if (k === 'j') { this.noise(t, .1, .13 * v, 'bandpass', 8200, M, 0, 3); this.noise(t + .03, .06, .07 * v, 'bandpass', 10500, M, 0, 4); } if (k === 't') { this.osc(t, 'sine', 118, .42, .8 * v, M, 58, .002); this.noise(t, .05, .2 * v, 'lowpass', 700, M); }
  }

  // ---- sequencer
  play(name) { this.want = name; if (!this.c || this.name === name) return; this.name = name; const s = SONGS[name]; if (!s) { this.song = null; return; } this.song = { ...s, L: mel(s.lead), C: s.chords.split(' ').map(chord) }; this.song.len = this.song.C.length * s.bar; this.beat = 0; this.nt = this.c.currentTime + .12; this.half = 0; this.t0 = this.nt; }
  stop() { this.want = this.name = null; this.song = null; }
  tick() {
    const s = this.song, c = this.c; if (!s || c.state !== 'running') return; if (this.nt < c.currentTime - .3) this.nt = c.currentTime + .05;
    while (this.nt < c.currentTime + .16) { const acc = s.accel ? 1 + Math.min(s.accel, (this.nt - this.t0) / 150) : 1, spb = 60 / (s.bpm * this.rate * acc); this.halfBeat(s, this.nt, this.half, spb); this.half = (this.half + 1) % (s.len * 2); this.nt += spb / 2; }
  }
  halfBeat(s, t, h, spb) {
    const b = h / 2, bar = Math.floor(b / s.bar), ib = b % s.bar, C = s.C[bar % s.C.length], off = h % 2, sw = off && s.swing ? s.swing * spb : 0, T = t + sw, hum = () => (Math.random() - .5) * .008; if (ib === 0) this.chord = C;
    // lead: played by an instrument, doubled by however many cats are in The Box
    for (const e of s.L.ev) if (e.b >= b && e.b < b + .5) { const at = T + (e.b - b) * spb + hum(), d = e.d * spb; this.play1(s.inst, at, e.m, d, .5); this.onNote?.(at - this.c.currentTime, d); const k = Math.max(s.choir || 0, this.choir); if (k > .02 && (e.d >= .33 || h % 2 === 0)) { const sd = Math.max(.13, Math.min(d * .95, 1.3)); this.meow(at, hz(e.m), sd, .12 + .16 * k, { sing: true, out: this.mus, pan: -.3 }); if (k > .4) { const lo = C.map(n => { let x = n; while (x < e.m - 9) x += 12; return x; }).filter(n => n < e.m).pop(); if (lo) this.meow(at + .012, hz(lo), sd, .12 * k, { sing: true, out: this.mus, pan: .45 }); } if (k > .75) this.meow(at + .02, hz(e.m - 12), sd, .12 * k, { sing: true, out: this.mus, pan: .1 }); } }
    const root = C[0] - 12, on = !off;
    if (s.bass === 'walk' && on) this.play1('bass', T, [root, root + (C[1] - C[0]), root + 7, C[3] ? root + 10 : root + 9][ib % 4], spb * .9, .62); if (s.bass === 'march' && on) this.play1('bass', T, ib % 2 ? root + 7 - 12 : root, spb * .8, .66); if (s.bass === 'root' && ib === 0) this.play1('bass', T, root, spb * s.bar * .7, .7);
    if (s.comp === 'stab' && off) for (const n of C) this.play1('pizz', T, n + 12, .1, .17); if (s.comp === 'pad' && ib === 0) for (const n of C) this.play1('pad', T, n + 12, spb * s.bar, .75); if (s.comp === 'arp') this.play1('pizz', T, C[h % C.length] + 12 + (h % 8 > 5 ? 12 : 0), .2, .22); if (s.comp === 'waltz' && on && ib > 0) for (const n of C) this.play1('pizz', T, n + 12, .14, .24);
    const dr = s.drums[h % s.drums.length]; if (dr !== '.') this.drum(dr, T, .8); if (this.rate > 1.1) { this.drum('h', T, .9); this.drum('h', T + spb / 4, .6); }
  }
  /** little phrase on the sfx bus: [[midi, dur]…] */
  phrase(notes, spb = .13, inst = 'brass', cats = true) { if (!this.c) return; let t = this.c.currentTime + .03; for (const [m, d] of notes) { if (m) for (const x of [].concat(m)) { this.play1(inst, t, x, d * spb, 1); if (cats) this.meow(t, hz(x), Math.max(.16, d * spb), .3, { sing: true, pan: (x % 5 - 2) * .25 }); } t += d * spb; } }

  // ---- event sounds
  fx(name, o = {}) {
    const c = this.c; if (!c || c.state !== 'running') return; const t = c.currentTime, R = Math.random, S = this.sfx, pan = o.pan || 0, base = { kitten: 900, chonk: 440, queen: 560, siamese: 740, void: 600, gold: 820 }[o.type] || 650;
    switch (name) {
      case 'mew': this.meow(t, base * (.92 + R() * .18), .7 + R() * .35, .15, { pan, up: R() < .3 }); break;
      case 'yowl': this.meow(t, base * (1.05 + R() * .2), .5 + R() * .2, .3, { pan, grump: .4 }); break;
      case 'bank': { const n = Math.min(14, o.chain || 1) - 1, C = this.chord, m = C[n % C.length] + 12 + 12 * Math.floor(n / C.length) - (o.type === 'chonk' ? 12 : o.type === 'kitten' ? -12 : 0); this.osc(t, 'sine', 170, .13, .55, S, 68); this.noise(t, .07, .25, 'lowpass', 1100); this.meow(t + .02, hz(Math.min(m, 88)), .45, .4, { sing: true, pan }); for (let i = 0; i < 3; i++) this.osc(t + .03 + i * .045, 'triangle', hz(C[i % C.length] + 36 + (n > 4 ? 12 : 0)), .22, .13); break; }
      case 'chain': { const C = this.chord, n = Math.min(12, o.n); for (let i = 0; i < n + 2; i++) { this.osc(t + i * .05, 'square', hz(C[i % C.length] + 24 + 12 * Math.floor(i / C.length)), .16, .07); } for (const x of C) this.meow(t + .1, hz(x + 12), .7, .2 + n * .012, { sing: true, pan: (x % 3 - 1) * .5 }); if (n > 4) this.noise(t, 1.1, .16, 'highpass', 5200); break; }
      case 'express': case 'chauffeur': case 'dunk': [0, 4, 7, 12, 16].forEach((x, i) => this.osc(t + i * .06, 'triangle', hz(72 + x), .25, .2)); break;
      case 'launch': this.osc(t, 'sine', 210, .34, .26, S, 900); this.meow(t, base * 1.3, .42, .24, { pan, grump: .4 }); break;
      case 'land': this.osc(t, 'sine', 140, .09, .3, S, 60); break; case 'cuke': this.osc(t, 'triangle', 150, .5, .5, S, 1300); this.hiss(t); break; case 'sulk': this.hiss(t, .3); this.meow(t + .1, 540, .7, .28, { grump: .8, pan }); break;
      case 'blink': this.noise(t, .3, .35, 'bandpass', 500, S, 4200, 2); this.osc(t, 'sine', 900, .28, .15, S, 180); break; case 'splash': case 'dogsplash': this.noise(t, .5, .55, 'lowpass', 2600, S, 300); for (let i = 0; i < 5; i++) this.osc(t + .08 + i * .05, 'sine', 500 + R() * 800, .07, .12, S, 1300); if (name === 'splash') this.meow(t + .1, 760, .5, .4, { grump: 1, pan }); break;
      case 'roll': this.osc(t, 'triangle', 95, .8, .55, S, 55); this.noise(t, .8, .25, 'lowpass', 280); this.meow(t, 430, .7, .32, { grump: .4, pan }); break; case 'pin': { const f = 900 + R() * 500; this.osc(t, 'triangle', f, .09, .4, S, f * .7); this.noise(t, .05, .3, 'bandpass', 2000); break; } case 'strike': for (let i = 0; i < 9; i++) this.osc(t + R() * .2, 'triangle', 700 + R() * 900, .12, .3, S, 500); this.phrase([[72, 1], [76, 1], [79, 1], [[84, 76], 3]], .1); break;
      case 'tree': this.noise(t, .3, .25, 'bandpass', 2600, S, 900); break; case 'topple': this.noise(t, 1, .6, 'lowpass', 1500, S, 90); this.osc(t + .25, 'sine', 90, .6, .9, S, 32); for (let i = 0; i < 16; i++) this.osc(t + .25 + R() * .7, 'sine', 1800 + R() * 3200, .3, .12); break;
      case 'nap': this.osc(t, 'sine', 420, .5, .07, S, 210); break; case 'wake': this.meow(t, 700, .4, .2, { pan, up: true }); break; case 'boxed': this.noise(t, .1, .3, 'bandpass', 700); this.osc(t, 'sine', 190, .1, .4, S, 90); this.meow(t + .12, 660, .45, .2, { pan, up: true }); break; case 'push': this.noise(t, .16, .2, 'bandpass', 420); break; case 'bonk': this.osc(t, 'triangle', 340, .06, .12, S, 170); break;
      case 'pick': [0, 7, 12, 19].forEach((x, i) => this.osc(t + i * .055, 'square', hz(76 + x), .13, .1)); break; case 'tuna': this.noise(t, .16, .4, 'highpass', 3000); this.osc(t + .1, 'triangle', 500, .2, .4, S, 1100); for (let i = 0; i < 6; i++) this.meow(t + .25 + i * .07, 560 + R() * 380, .55, .16, { pan: R() * 2 - 1 }); break; case 'nip': [0, 3, 7, 10, 14, 17].forEach((x, i) => this.osc(t + i * .08, 'sine', hz(64 + x), .6, .16)); break; case 'spawnpick': this.osc(t, 'sine', 880, .3, .1, S, 1760); break;
      case 'escape': this.osc(t, 'sawtooth', 220, .3, .18, S, 880); this.meow(t, 620, .4, .36, { grump: .3 }); break; case 'gold': [0, 4, 7, 11, 14, 19].forEach((x, i) => this.osc(t + i * .07, 'sine', hz(79 + x), .7, .15)); break; case 'zoomies': for (let i = 0; i < 6; i++) this.osc(t + i * .16, 'sawtooth', 500, .15, .16, S, 1000); break;
      case 'bosswake': this.osc(t, 'sawtooth', 50, 1.4, .5, S, 130); this.noise(t, 1.4, .3, 'lowpass', 200, S, 2000); break; case 'suck': this.osc(t, 'sine', 300, .3, .4, S, 1800); this.osc(t + .28, 'sine', 160, .1, .5, S, 60); this.meow(t, 900, .3, .3); break; case 'clank': this.osc(t, 'square', 1250, .07, .1, S, 800); break; case 'bosshit': case 'bossdead': this.noise(t, 1.1, .8, 'lowpass', 2400, S, 100); this.osc(t, 'sine', 160, .7, .9, S, 30); if (name === 'bossdead') this.phrase([[67, 1], [67, 1], [67, 1], [[72, 76], 3], [[67, 71], 2], [[72, 76, 79], 5]], .13); break;
      case 'tele': this.osc(t, 'sine', 1200, 1.6, .1, S, 160); break; case 'slam': this.osc(t, 'sine', 95, 1, 1.2, S, 24); this.noise(t, .8, .8, 'lowpass', 900, S, 60); break; case 'squash': this.osc(t, 'square', 700, .4, .16, S, 90); break; case 'flat': this.osc(t, 'square', 400, .22, .1, S, 130); break; case 'laseron': this.osc(t, 'sine', 700, .12, .14, S, 1600); break; case 'pounce': this.osc(t, 'sine', 320, .12, .12, S, 520); break;
      case 'tick': this.osc(t, 'square', o.n <= 3 ? 1320 : 880, .07, .14); break; case 'hurry': this.phrase([[72, 1], [72, 1], [72, 2], [72, 1], [72, 1], [72, 2]], .08); break; case 'last': this.phrase([[67, 1], [72, 1], [76, 2]], .1); break; case 'move': this.osc(t, 'triangle', 620, .06, .16, S, 760); break; case 'ok': this.osc(t, 'triangle', 520, .09, .24, S, 1040); this.meow(t + .02, 820, .24, .14, { up: true }); break; case 'back': this.osc(t, 'triangle', 520, .1, .2, S, 300); break; case 'paw': this.osc(t, 'sine', 180, .16, .8, S, 70); this.phrase([[[72 + (o.n || 0) * 4, 79 + (o.n || 0) * 4], 3]], .14, 'bell'); break; case 'count': this.osc(t, 'square', 1500, .025, .05); break; case 'chirp': { const f = 2400 + R() * 1600; for (let i = 0; i < 3; i++) this.osc(t + i * .09, 'sine', f, .07, .035, S, f * 1.25); break; } case 'cricket': for (let i = 0; i < 4; i++) this.osc(t + i * .05, 'sine', 4300, .035, .02); break;
      case 'win': this.phrase([[67, 1], [72, 1], [76, 1], [[79, 72], 2], [76, 1], [[84, 79, 76, 72], 5]], .13); break; case 'lose': this.phrase([[63, 2], [62, 2], [61, 2], [[60, 54], 6]], .19, 'brass'); break; case 'zara': this.phrase([[48, 4], [55, 4], [60, 6], [[64, 60, 67, 76], 1], [[63, 60, 67, 75], 8]], .26, 'brass'); break;
    }
  }
}
