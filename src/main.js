// Game flow: boot → title → story/map → meet → play → results, plus endless, kennel, cat-alogue, options.
import './style.css';
import * as THREE from 'three';
import { Stage } from './stage.js';
import { Sim, goldScore } from './sim.js';
import { Input, isTV } from './input.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';
import { catLook, DOG_LOOK, HAT_FOR } from './creature.js';
import { LEVELS, WORLDS, TYPES, DOGS, PERKS, LINES, STORY, ENDING, endlessLevel, chainWord } from './levels.js';
import { version } from '../package.json';

console.log('Herding Cats v' + version);

// ------------------------------------------------------------ save
const KEY = 'herdingcats.v1', fresh = () => ({ paws: {}, best: {}, types: {}, cats: [], total: 0, dog: 'biscuit', players: 1, endless: { wave: 0, score: 0 }, fails: {}, story: false, opt: { music: 7, sfx: 9, voice: false, shake: !matchMedia('(prefers-reduced-motion: reduce)').matches, q: 'auto' }, tier: isTV ? 'low' : 'high' });
const save = (() => { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY)); return s ? { ...f, ...s, opt: { ...f.opt, ...s.opt } } : f; } catch { return f; } })();
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: play on without saving */ } };
const paws = () => Object.values(save.paws).reduce((a, b) => a + b, 0), open = id => id === 1 || save.paws[id] || save.paws[id - 1] > 0, RANKS = [[0, 'Unpaid Intern'], [12, 'Cat Botherer'], [40, 'Certified Herder'], [90, 'Chief Meow Officer'], [160, 'Professor of Fluff'], [300, 'The Cat Whisperer'], [600, 'Living Legend']], rank = () => RANKS.filter(r => save.total >= r[0]).pop()[1];

// ------------------------------------------------------------ boot
const TIER = { high: { shells: 11, cell: .03, shadow: 2048, grass: 42000, msaa: 4, pr: 1.5, px: 3.7e6 }, medium: { shells: 6, cell: .037, shadow: 1536, grass: 19000, msaa: 2, pr: 1, px: 2.1e6 }, low: { shells: 3, cell: .05, shadow: 1024, grass: 6500, low: true, pr: 1, px: 1.0e6 } };
const canvas = document.getElementById('c'), pick = a => a[Math.floor(Math.random() * a.length)], wait = ms => new Promise(r => setTimeout(r, ms));
let R, stage, W, H, scale = 1, tier, state = 'boot', mode = 'title', sim, ts = 1, tsT = 0, extra = null, last = 0, busy = false, endless = null, slow = 0, pace = 0, warned = false, saidT = 0, tut = null, pendingTier = null;
const ui = new UI(document.getElementById('ui')), audio = new Audio(), input = new Input(canvas);

function resize() {
  W = innerWidth; H = innerHeight; const q = TIER[tier], pr = Math.min(devicePixelRatio || 1, q.pr, Math.sqrt(q.px / (W * H))) * scale; R.setPixelRatio(pr); R.setSize(W, H, false); stage.cam.aspect = W / H; stage.cam.updateProjectionMatrix(); stage.post.size(Math.floor(W * pr), Math.floor(H * pr)); document.documentElement.style.fontSize = Math.max(7, Math.min(W / 1600, H / 900, W < H ? W / 1050 : 9) * 16) + 'px';
}
function makeStage() {
  tier = save.opt.q === 'auto' ? save.tier : save.opt.q; const q = TIER[tier]; if (stage) { stage.world.clear(); stage.scene.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); }); R.renderLists.dispose(); }
  if (!R) { R = new THREE.WebGLRenderer({ canvas, antialias: !!q.low, powerPreference: 'high-performance', stencil: false }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; }
  stage = new Stage(R, q); stage.noShake = !save.opt.shake; scale = 1; resize();
}
const load = s => { sim = s; stage.load(s); };

// ------------------------------------------------------------ helpers
const swap = async f => { if (busy) return; busy = true; ui.fade(true); await wait(290); try { if (pendingTier) { save.tier = pendingTier; pendingTier = null; store(); makeStage(); } await f(); } finally { await wait(60); ui.fade(false); busy = false; } };
const voice = t => { if (!save.opt.voice || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t), v = speechSynthesis.getVoices(); u.voice = v.find(x => /UK English Male|George|Daniel|Ryan/i.test(x.name)) || v.find(x => x.lang === 'en-GB') || null; u.rate = .93; u.pitch = .85; u.volume = save.opt.sfx / 10; speechSynthesis.speak(u); };
const say = (key, force) => { const now = performance.now() / 1000; if (!force && now - saidT < 6.5) return; saidT = now; const t = LINES[key] ? pick(LINES[key]) : key; ui.caption(t, Math.max(3.6, t.length * .062)); voice(t); };
const tick = (e, i, quiet) => { if (!quiet) audio.fx('move'); };
const slowmo = (k, t) => { ts = k; tsT = t; };
const pan = x => Math.max(-1, Math.min(1, (x - stage.look.x) / 18));
/** pose one creature right in front of the lens: used for cat cards, kennel and cat-alogue */
const portrait = (kind, look, hat, pose = {}) => { const t0 = stage.t; extra = (cre, t) => { const c = stage.cam, f = new THREE.Vector3(), u = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion), r = new THREE.Vector3(1, 0, 0).applyQuaternion(c.quaternion); c.getWorldDirection(f); const a = Math.min(1, (t - t0) * 2.6), b = 1 - Math.pow(1 - a, 3), narrow = Math.min(1, c.aspect / 1.7), e = Math.sin(a * Math.PI * 2.5) * (1 - a) * .25, sz = pose.size || 1, p = c.position.clone().addScaledVector(f, 5.4).addScaledVector(r, 1.45 * narrow).addScaledVector(u, -.95 * sz - (1 - b) * 3 + (pose.y || 0) + (pose.bob ? Math.abs(Math.sin(t * pose.bob)) * .4 : 0)), blink = t % 3.3 < .13; cre.put(kind, look, { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(c.position.x - p.x, c.position.z - p.z) + (pose.yaw ?? -.14) + Math.sin(t * .7) * .24, pitch: -Math.asin(-f.y) * .85 + (pose.spin ? Math.sin(t * .8) * .8 : 0), roll: pose.spin ? t * .6 : 0, scale: 1.12, squash: 1 + e + Math.sin(t * 2.4) * .012, phase: t * 7, amp: pose.amp || 0, gallop: pose.gal || 0, tail: pose.tail ?? .8, hy: Math.sin(t * .9) * .2 + (pose.hy || 0), hp: Math.sin(t * 1.3) * .08, sit: pose.sit ?? 1, loaf: pose.loaf || 0, pupil: pose.pup ?? .35 + .2 * Math.sin(t * .8), lid: blink ? 1 : pose.lid ?? .18, fluff: pose.fluff || 0, tilt: Math.sin(t * .6) * .14, air: pose.air || 0, wag: pose.wag || 0, dens: 1.9 }, hat); }; };
const POSE = { ginger: { sit: 0, amp: .8 }, chonk: { loaf: .5, sit: .4, lid: .4 }, siamese: { hy: -.7, lid: .42 }, tux: {}, queen: { lid: .45 }, kitten: { sit: 0, amp: 1, gal: .4, bob: 6, lid: 0, pup: .9 }, void: { pup: .9, lid: 0 }, houdini: { hy: .5, lid: .1 }, gold: { sit: 0, amp: 1, gal: 1 } };

// ------------------------------------------------------------ title
const season = () => { const m = new Date().getMonth(); return m === 11 ? 'snow' : m === 9 ? 'night' : 'meadow'; };
function titleScene() {
  const L = { id: 't', world: season(), name: '', time: 1e9, need: 1, cats: {}, rx: 27, rz: 17, goal: { x: 8.6, z: -3.4 }, start: [2.9, 5.6], spawn: [0, 0, 1], scatter: {} }, s = new Sim(L, { seed: 4, dogs: [save.dog] }); const mine = save.cats.length ? save.cats.slice(-34) : ['ginger', 'chonk', 'siamese', 'tux', 'queen', 'kitten', 'void'].map((t, i) => [t, .13 + i * .12]);
  mine.forEach(([type, seed], i) => { const c = s.addCat(type, { x: 0, z: 0 }); c.seed = seed; if (i > 5 && i % 3 === 0) { c.state = 'home'; c.slot = s.homeN++; } else { const k = i - Math.floor(Math.max(0, i - 5) / 3), a = k * 2.39996 + .5, q = 2.1 + Math.sqrt(k) * 1.45; c.x = 5.3 + Math.cos(a) * q * 1.15; c.z = 3.4 + Math.sin(a) * q * .8; if (Math.hypot(c.x - 2.9, c.z - 5.6) < 1.7) c.x += 2.6; if (Math.hypot(c.x - 8.6, c.z + 3.4) < 3) c.z += 3.2; if (c.x < .6) c.x = 9.5 + k * .1; if (c.z > 6.6) { c.z -= 4; c.x += 4; } c.yaw = Math.atan2(-c.x * .3, 12 - c.z) + Math.sin(i * 7) * .5; c.act = pick(['sit', 'sit', 'loaf', 'groom']); } }); const f = s.cats.filter(c => c.state === 'free'), d = s.dogs[0]; for (let n = 0; n < 60; n++) for (const a of f) { for (const b of [...f, d, s.goal]) { if (a === b) continue; const x = a.x - b.x, z = a.z - b.z, q = Math.hypot(x, z) || .1, r = b === s.goal ? 3 : b === d ? 2 : 1.75; if (q < r) { a.x += x / q * (r - q) * .5; a.z += z / q * (r - q) * .5; } } a.x = Math.max(.9, Math.min(10.6 - a.z * .22, a.x)); a.z = Math.max(-5, Math.min(6.4, a.z)); } d.yaw = .28; return s;
}
function goTitle(first) {
  const f = () => { state = 'title'; mode = 'title'; extra = null; endless = null; ui.hush(); load(titleScene()); audio.rate = 1; audio.choir = .9; audio.purr(0); audio.vac(0); audio.laser(0); audio.play(season() === 'snow' ? 'snow' : 'title'); titleMenu(); }; return first ? f() : swap(f);
}
function titleMenu(at = 0) {
  const done = save.paws[12] > 0; ui.title(save, rank(), [['play', save.story ? 'Play' : 'Begin the epic', save.story ? `${paws()} of 36 golden paws${done ? '. Saviour of the Moon' : ''}` : ''], ['endless', 'Nine Lives', save.endless.wave ? `endless mode, best: wave ${save.endless.wave}` : 'endless mode'], ['players', `Dogs: ${save.players}`, save.players > 1 ? 'pads, or WASD + arrows' : 'couch co-op'], ['kennel', 'Kennel', DOGS[save.dog].name], ['cats', 'Cat-alogue', `${Object.keys(save.types).length} of 9 breeds`], ['opts', 'Options', 'sound, graphics']]);
  ui.bind(e => { const k = e.dataset.k; audio.fx('ok'); if (k === 'play') save.story ? goMap() : goStory(STORY, () => goMeet(LEVELS[0])); if (k === 'endless') goEndless(); if (k === 'players') { save.players = save.players % 4 + 1; store(); titleMenu(2); } if (k === 'kennel') goKennel(); if (k === 'cats') goCats(); if (k === 'opts') goOpts(); }, at, tick);
}

// ------------------------------------------------------------ story
function goStory(pages, then) { swap(() => { state = 'story'; mode = 'story'; extra = null; let i = 0; load(new Sim(LEVELS[11], { seed: 2, dogs: [save.dog] })); sim.cats = sim.cats.slice(0, pages === ENDING ? 45 : 0); if (pages === ENDING) sim.cats.forEach(c => { c.state = 'home'; c.slot = sim.homeN++; }); audio.play(null); audio.stop(); audio.fx('zara'); const show = () => { ui.story(pages[i]); stage.storyLid = pages === ENDING ? (i ? 1 : .3) : i === 1 ? 0 : 1; voice(pages[i].join(' ')); }; show(); act.ok = () => { if (++i < pages.length) { audio.fx('move'); show(); } else act.back(); }; act.back = () => { save.story = true; store(); stage.storyLid = null; act.ok = act.back = null; window.speechSynthesis?.cancel(); then(); }; }); }
const act = { ok: null, back: null };

// ------------------------------------------------------------ map
let mapT = 0;
function goMap(at) {
  swap(() => { state = 'map'; mode = 'preview'; extra = null; ui.hush(); const cur = at || LEVELS.find(l => open(l.id) && !save.paws[l.id])?.id || 12; load(new Sim(LEVELS[cur - 1], { seed: 3, dogs: [save.dog] })); audio.rate = 1; audio.choir = .15; audio.purr(0); audio.play(sim.L.world); ui.map(save, open); ui.scr.map.querySelector('.foot').textContent = `${paws()} of 36 golden paws. Back to return.`;
    const of = (e, i, q) => { const l = LEVELS[e.dataset.id - 1]; if (!q) audio.fx('move'); ui.detail(l, save, open(l.id)); clearTimeout(mapT); if (l !== sim.L) mapT = setTimeout(() => { if (state === 'map' && !busy && sim.L !== l) { load(new Sim(l, { seed: 3, dogs: [save.dog] })); audio.play(l.world); } }, 260); };
    const cards = [...ui.scr.map.querySelectorAll('.card')]; ui.bind(e => { const l = LEVELS[e.dataset.id - 1]; if (!open(l.id)) { audio.fx('sulk'); return; } audio.fx('ok'); clearTimeout(mapT); goMeet(l); }, cards.findIndex(c => +c.dataset.id === cur), of); });
}

// ------------------------------------------------------------ meet + play
const party = () => { const have = Object.keys(DOGS).filter(k => k !== save.dog); return [save.dog, ...have].slice(0, save.players); };
const songFor = L => L.boss === 'hoover' ? 'boss' : L.boss === 'paw' ? 'finale' : L.world;
function goMeet(L) {
  swap(() => { state = 'meet'; mode = 'preview'; endless = L.endless ? { own: {}, mods: {} } : null; load(new Sim(L, { seed: L.endless ? Date.now() % 1e6 : 3 + (save.fails[L.id] || 0), dogs: party() })); audio.rate = 1; audio.choir = .1; audio.purr(0); audio.play(songFor(L)); ui.meet(L, input.hint(), goldScore(L)); const t = L.meet || (L.boss === 'hoover' ? 'tux' : L.endless ? 'kitten' : 'ginger'), weird = !L.meet && !L.endless; portrait('cat', catLook(t, .37, 1.05), L.world === 'moon' ? 'bubble' : L.world === 'snow' ? (HAT_FOR[t] || 'santa') : HAT_FOR[t], weird ? L.world === 'moon' ? { spin: 1, air: .8, sit: 0, lid: 0, pup: 1, y: .3 } : { sit: 0, air: .9, fluff: .3, lid: 0, pup: 1, bob: 9 } : { ...POSE[t], size: Math.min(1.2, TYPES[t].size) }); if (L.meet) setTimeout(() => audio.fx('mew', { type: t }), 500); ui.bind(() => { audio.fx('ok'); startPlay(); }); });
}
function startPlay() {
  if (busy) return; state = 'play'; mode = 'intro'; stage.introT = 0; extra = null; ui.show('hud'); ui.hudInit(sim); input.players = sim.dogs.length; input.flush(); saidT = 0; tut = sim.L.tutorial ? { i: 0, d: 0, t: 0 } : null; ui.hint(''); ui.word(sim.L.endless ? 'SURVIVE!' : 'HERD!', '', '#fff6e4'); if (sim.L.say) setTimeout(() => state === 'play' && say(sim.L.say, true), 1300); setTimeout(() => { if (mode === 'intro') mode = 'play'; /* even while paused, or the level never starts */ }, 1500);
}
function goEndless() { const L = endlessLevel(1); goMeet({ ...L, meetText: ['NINE LIVES', 'IT DOES NOT END. NEITHER DO CATS.', 'Clear a wave, choose a treat, repeat until morale improves.', 'Every boxed cat buys you a little more time. Big clowders buy a lot more.'] }); }

const HINTS = h => [`${h[0]} to move`, 'Get BEHIND the cats and push them to The Box', `${cap(h[1])} to BARK`, `${cap(h[2])} for the LASER. No cat can resist`], cap = s => s[0].toUpperCase() + s.slice(1);
function tutorial(dt) { if (!tut) return; const d = sim.dogs[0], T = tut; T.d += d.sp * dt; T.t += dt; const done = [T.d > 5, sim.homeN > 0 || T.t > 13, d.barkT < 1, d.laser.on && d.laser.t > .5][T.i]; if (done) { T.i++; T.t = 0; if (T.i === 4) { tut = null; ui.hint(''); say('He is a natural. The cats are calling a meeting.', true); return; } } ui.hint(HINTS(input.hint())[T.i]); }

const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v2 = new THREE.Vector2();
/** screen → ground, undoing the planet curvature with a few fixed-point steps */
function ground(px, py) { const p = new THREE.Vector3(); let y = py; for (let i = 0; i < 4; i++) { v2.set(px / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(v2, stage.cam); if (!ray.ray.intersectPlane(plane, p)) return null; const s = stage.screen(p.x, 0, p.z, W, H); y += (py - s.y) * .9; } return Math.abs(p.x) < 90 && Math.abs(p.z) < 90 ? p : null; }

const POP = { tree: 'UP WE GO', splash: 'BETRAYAL!', cuke: 'CUCUMBER!!', blink: 'poof', sulk: 'HMPH.', boxed: 'if I fits...', topple: 'TIMBERRR!', escape: 'HE\'S OUT!', express: 'SPECIAL DELIVERY +200', chauffeur: 'CHAUFFEURED +200', dunk: 'SLAM DUNK +150', nap: 'zzz', roomba: 'VROOM', suck: 'SCHLORP', bosshit: 'COUGH!!', goldgone: 'gone forever', squash: 'SQUISH', clank: 'clank. Wait for the RED GLOW' };
function onEvent(e) {
  stage.react(e); const o = { ...e, pan: e.x == null ? 0 : pan(e.x) }, at = (y = 2) => stage.screen(e.x, y, e.z, W, H); if (POP[e.t]) ui.pop(POP[e.t], at(2.4), '', { splash: '#7fd8ff', cuke: '#8dff6b', suck: '#ff8a7a', nap: '#fff', sulk: '#ff8fa8', blink: '#c79bff', squash: '#ff8a7a' }[e.t]);
  switch (e.t) {
    case 'bark': audio.woof(sim.dogs[e.d].kind); ui.pop(sim.dogs[e.d].D.woof, at(3), 'bark'); input.rumble(e.d, .35, 90); return;
    case 'bank': audio.fx('bank', o); ui.pop(`+${e.pts}`, { x: at(3.4).x + (Math.random() - .5) * W * (e.chain > 3 ? .16 : .04), y: at(3.4).y - (e.chain > 3 ? Math.random() * H * .08 : 0) }, e.chain > 3 ? 'big' : '', e.type === 'gold' ? '#fff2a8' : '#ffe14d'); if (e.chain === 1 || Math.random() < .9 / e.chain) ui.pop(e.name, { x: at(5).x, y: at(5).y }, '', '#fff6e4'); if (e.chain > 1) ui.word(chainWord(e.chain), `clowder ×${e.chain}`, ['#ffc93c', '#ff8fb8', '#7fe3c0', '#7fc8ff', '#d5a0ff'][e.chain % 5]); if (e.chain > 3) slowmo(.45, .1); input.rumble(0, .25 + e.chain * .05, 80); audio.choir = sim.L.endless ? Math.min(.9, sim.homeN * .06) : sim.homeN / sim.total * .95; audio.purr(sim.homeN); return;
    case 'chain': if (e.n > 2) audio.fx('chain', o); if (e.n > 3) say('chain'); return;
    case 'launch': if (Math.random() < .5) audio.fx('launch', o); return; case 'land': audio.fx('land'); return; case 'bonk': if (Math.random() < .3) audio.fx('bonk'); return;
    case 'hurry': if (!sim.L.endless) { audio.rate = 1.26; audio.fx('hurry'); ui.word('HURRY!', '20 seconds', '#ff6b6b'); say('hurry'); } return;
    case 'laseron': audio.laser(1); audio.fx('laseron'); return; case 'laseroff': audio.laser(0); return; case 'flat': audio.laser(0); audio.fx('flat'); input.unlatch(); ui.pop('LASER EMPTY', stage.screen(sim.dogs[e.d].x, 3.4, sim.dogs[e.d].z, W, H), '', '#ff8a7a'); return;
    case 'wave': wave(e.n); return; case 'over': finish(e); return;
    case 'inhale': audio.vac(1); ui.pop('BARK AT HIM NOW!', at(6), 'big', '#ff6b5a'); return; case 'exhale': audio.vac(.18); return; case 'bosswake': audio.vac(.18); audio.fx('bosswake'); ui.word('THE HOOVERLORD', 'devourer of naps', '#ff5a5a'); return;
    case 'bosshit': case 'bossdead': audio.vac(e.t === 'bossdead' ? 0 : .1); audio.fx(e.t); slowmo(.25, .3); ui.word(e.t === 'bossdead' ? 'HOOVERLORD DEFEATED!' : `${e.hp} TO GO!`, e.t === 'bossdead' ? 'now box them all' : 'he coughs up everyone', '#ffc93c'); say(e.t, true); return;
    case 'zoomies': audio.fx('zoomies'); ui.word('ZOOMIES!', 'it is 3 a.m.', '#c79bff'); say('zoomies', true); return; case 'gold': audio.fx('gold'); ui.word('GOLDEN CAT!', 'quick, before it vanishes', '#ffd95a'); say('gold', true); return;
    case 'strike': audio.fx('strike'); ui.word('STRIKE!', 'cat bowling is not a recognised sport', '#7fc8ff'); say('strike', true); return; case 'last': audio.fx('last'); say('last'); return; case 'slam': input.rumble(0, 1, 260); audio.fx('slam', o); if (Math.random() < .3) say('slam'); return;
    case 'pick': audio.fx('pick'); ui.pop({ tuna: 'TUNA! Follow me!', nip: 'CATNIP!', clock: '+15 SECONDS' }[e.kind], at(3), 'big', { tuna: '#8cc8ff', nip: '#a6ff8a', clock: '#ffd05a' }[e.kind]); return;
  }
  audio.fx(e.t, o); if (LINES[e.t] && Math.random() < .5) say(e.t);
}

// ------------------------------------------------------------ endless waves
function wave(n) { const s = sim; audio.fx('win'); audio.laser(0); slowmo(.4, .5); const show = () => { if (sim === s && state === 'pause') { setTimeout(show, 200); return; } if (sim !== s || state !== 'play') return; state = 'perk'; const ks = Object.keys(PERKS).filter(k => (endless.own[k] || 0) < PERKS[k].max).sort(() => Math.random() - .5).slice(0, 3); ui.perks(n, ks, endless.own); ui.bind(e => { const k = e.dataset.k; if (busy) return; audio.fx('ok'); perk(k); nextWave(n); }, 1, tick); }; setTimeout(show, 900); }
function perk(k) { const m = sim.mods; endless.own[k] = (endless.own[k] || 0) + 1; if (k === 'bark') m.bark *= 1.3; if (k === 'speed') m.speed *= 1.12; if (k === 'batt') m.batt *= 1.45; if (k === 'charge') m.charge *= 1.6; if (k === 'pull') m.pull *= 1.3; if (k === 'chain') m.chain += 1; if (k === 'time') sim.time += 25; if (k === 'luck') m.luck += 1; if (k === 'calm') m.calm *= .7; }
function nextWave(n) {
  const go = () => { state = 'play'; mode = 'play'; ui.show('hud'); input.flush(); ui.word(`WAVE ${sim.wave}`, WORLDS[sim.L.world].name, '#fff6e4'); audio.choir = .1; audio.purr(0); }; if (n % 3) { sim.nextWave(); sim.homeN = 0; go(); return; }
  swap(() => { const p = sim, s = new Sim(endlessLevel(n + 1), { seed: Date.now() % 1e6, dogs: p.dogs.map(d => d.kind), mods: p.mods }); s.wave = n + 1; s.time = p.time + 14; s.score = p.score; s.best = p.best; s.boxed = p.boxed; load(s); ui.hudInit(s); audio.play(s.L.world); go(); });
}

// ------------------------------------------------------------ results
const QUIP = { 0: ['The cats have filed this under "their victory".', 'Let us never speak of this again. The cats will.', 'They were never yours to herd. But you may try again.'], 1: ['Technically a herd. Legally a rumour.', 'Good enough, said the dog. The dog has low standards. Good boy.'], 2: ['Every last one of them! Nobody will ever believe you.', 'A full box. A warm box. A furious box.'], 3: ['Flawless. A statue will be built. The cats will knock it over.', 'Historians will weep. The cats will sit on the historians.'] };
function finish(o) {
  const L = sim.L; state = 'ending'; ui.hint(''); audio.laser(0); audio.vac(0); audio.rate = 1; slowmo(.3, .7); const pass = L.endless || o.pass; let isBest = false;
  if (L.endless) { isBest = sim.score > save.endless.score; save.endless = { wave: Math.max(save.endless.wave, sim.wave), score: Math.max(save.endless.score, sim.score) }; } else if (pass) { isBest = sim.score > (save.best[L.id] || 0); save.paws[L.id] = Math.max(save.paws[L.id] || 0, o.paws); save.best[L.id] = Math.max(save.best[L.id] || 0, sim.score); save.fails[L.id] = 0; } else save.fails[L.id] = (save.fails[L.id] || 0) + 1;
  const got = sim.cats.filter(c => c.state === 'home'); if (pass) { const r0 = rank(); for (const c of got) { save.types[c.type] = (save.types[c.type] || 0) + 1; save.cats.push([c.type, +c.seed.toFixed(3)]); } save.cats = save.cats.slice(-60); save.total += got.length; o.promo = rank() !== r0 ? rank() : ''; } store();
  if (!pass || L.endless) { audio.stop(); audio.fx('lose'); } else { audio.fx(L.id === 12 ? 'zara' : 'win'); audio.choir = 1; } ui.word(L.endless ? 'TIME!' : pass ? (o.all ? 'CLEAN SWEEP!' : 'HERDED!') : 'TIME\'S UP!', '', pass ? '#ffc93c' : '#ff8a7a');
  setTimeout(() => { mode = 'win'; }, 650);
  setTimeout(() => {
    state = 'res'; input.flush(); const nx = LEVELS[L.id], rows = [L.endless ? ['Wave reached', sim.wave] : ['Cats boxed', `${o.homeN} of ${o.total}`], ['Biggest clowder', `×${o.best}`], ...(o.bonus ? [['Time bonus', `+${o.bonus}`]] : []), ['Score', sim.score.toLocaleString(), isBest ? 'new' : '']]; if (isBest) rows.push(['', 'New personal best!', 'new']); if (o.promo) rows.push(['Promoted to', o.promo, 'new']);
    const btns = L.endless ? [['again', 'Again!'], ['title', 'Title']] : pass ? [L.id === 12 ? ['ending', 'Epilogue'] : ['next', 'Next'], ['again', 'Replay'], ['map', 'Map']] : [['again', 'Try again'], ...(save.fails[L.id] >= 3 && nx ? [['skip', 'Skip it']] : []), ['map', 'Map']]; const head = L.endless ? 'Nine lives, spent' : pass ? ['', 'Herded!', 'Clean sweep!', 'LEGENDARY!'][o.paws] : 'So close!'; ui.result({ title: head, rows }, L, btns, pick(QUIP[L.endless ? 1 : o.paws]), isBest); for (let i = 0; i < o.paws; i++) setTimeout(() => { if (state === 'res') { ui.stamp(i); audio.fx('paw', { n: i }); stage.shake = .4; } }, 450 + i * 480);
    ui.bind(e => { audio.fx('ok'); const k = e.dataset.k; if (k === 'next') goMeet(nx); if (k === 'again') L.endless ? goEndless() : goMeet(L); if (k === 'map') goMap(L.id); if (k === 'title') goTitle(); if (k === 'skip') { save.paws[L.id] = save.paws[L.id] || 1; store(); goMeet(nx); } if (k === 'ending') goStory(ENDING, () => goTitle()); }, 0, tick);
  }, pass ? 2300 : 1900);
}

// ------------------------------------------------------------ side rooms
const bar = (n, v) => `<div class="stat"><span>${n}</span><div class="bar"><i style="width:${Math.min(100, v)}%"></i></div></div>`;
function goKennel() { state = 'kennel'; mode = 'preview'; const p = paws(), ks = Object.keys(DOGS), can = k => p >= DOGS[k].unlock, of = (e, i, q) => { const k = e.dataset.k, d = DOGS[k], o = can(k); if (!q) audio.fx('move'); ui.side('kennel', `<h3>${o ? d.name : '???'}</h3><h4>${o ? d.breed.toUpperCase() : 'LOCKED'}</h4><p>${o ? d.bio : `Earn ${d.unlock} golden paws. You have ${p}.`}</p>${o ? bar('Speed', d.speed * 78) + bar('Bark', d.bark * 66) + bar('Laser', d.batt * 60) : ''}`); const st = k === 'steve', L = o ? DOG_LOOK[k] : { ...DOG_LOOK[k], A: new THREE.Color('#0a0612'), B: new THREE.Color('#0a0612'), C: new THREE.Color('#0a0612') }; portrait(st ? 'cat' : 'dog', { ...L, size: 1 }, st && o ? 'dogears' : null, { y: .62, wag: .9, lid: .05, tail: .85, pup: .3 }); }; ui.list('kennel', ks.map(k => `<div class="btn" data-k="${k}">${can(k) ? DOGS[k].name : 'Locked'}${save.dog === k ? '<small>on duty</small>' : ''}</div>`).join('')); ui.bind(e => { const k = e.dataset.k; if (!can(k)) { audio.fx('sulk'); return; } save.dog = k; store(); audio.woof(k); const i = ks.indexOf(k); goKennel(); ui.focus(i, true); }, ks.indexOf(save.dog), of); act.back = () => goTitle(); }
function goCats() { state = 'cats'; mode = 'preview'; const ks = Object.keys(TYPES), of = (e, i, q) => { const k = e.dataset.k, T = TYPES[k], n = save.types[k] || 0; if (!q) audio.fx('mew', { type: k }); ui.side('cats', n ? `<h3>${T.name}</h3><h4>${T.tag}</h4><p>${T.bio}</p><p>${T.tip}</p><p><b>${n}</b> herded so far.</p>` : `<h3>???</h3><h4>NOT YET HERDED</h4><p>Something is out there. It is watching. It is also asleep.</p>`); const L = catLook(k, .37, Math.min(1.12, T.size)), d = new THREE.Color('#0a0612'); portrait('cat', n ? L : { ...L, A: d, B: d, C: d, pat: 0 }, n ? HAT_FOR[k] : null, { ...POSE[k], y: .68, size: Math.min(1.12, T.size) }); }; ui.list('cats', ks.map(k => `<div class="btn" data-k="${k}">${save.types[k] ? TYPES[k].name : '???'}</div>`).join('')); ui.bind(e => of(e, 0), 0, of); act.back = () => goTitle(); }
function goOpts(at = 0) {
  state = 'opts'; const o = save.opt, rows = [['music', 'Music', o.music], ['sfx', 'Sound effects', o.sfx], ['voice', 'Spoken narrator', o.voice ? 'On' : 'Off'], ['shake', 'Screen shake', o.shake ? 'On' : 'Off'], ['q', 'Graphics', o.q[0].toUpperCase() + o.q.slice(1)], ['full', 'Fullscreen', document.fullscreenElement ? 'On' : 'Off'], ['reset', 'Erase all progress', armed ? 'Sure? Press again' : ''], ['back', 'Done', '']]; ui.list('opts', rows.map(([k, a, b]) => `<div class="opt" data-k="${k}"><span>${a}</span><b>${b}</b></div>`).join('')); ui.bind(e => change(e.dataset.k, 1), at, tick); act.back = () => { armed = false; goTitle(); };
}
let armed = false;
function change(k, d) { const o = save.opt, i = ui.fi; if (k !== 'reset') armed = false; if (k === 'music' || k === 'sfx') { o[k] = (o[k] + d + 11) % 11; audio.setVol(k, o[k] / 10); } if (k === 'voice') { o.voice = !o.voice; if (o.voice) voice('The cat has found the settings menu.'); } if (k === 'shake') { o.shake = !o.shake; stage.noShake = !o.shake; } if (k === 'q') { const Q = ['auto', 'high', 'medium', 'low']; o.q = Q[(Q.indexOf(o.q) + d + 4) % 4]; const want = o.q === 'auto' ? save.tier : o.q; if (want !== tier) { store(); swap(() => { makeStage(); load(titleScene()); }); } } if (k === 'full') full(); if (k === 'reset') { if (armed) { try { localStorage.removeItem(KEY); } catch { } location.reload(); return; } armed = true; } if (k === 'back') { act.back(); return; } audio.fx('ok'); store(); setTimeout(() => state === 'opts' && goOpts(i), k === 'full' ? 250 : 0); }
const full = () => { const d = document; d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen?.().catch(() => { }); };
function pause(weak) { if (state !== 'play' || busy) return; state = 'pause'; audio.laser(0); audio.vac(0); if (audio.c) audio.c.suspend(); ui.pause([['go', weak ? 'Herd on anyway' : 'Resume'], ['again', 'Restart'], ['quit', sim.L.endless ? 'Give up' : 'Quit to map']], ...(weak ? ['Too many cats!', 'This device cannot keep up with them, even on low graphics. The Great Meowgration needs a more capable one. The cats suggest something powerful, and warm to sit on.'] : [])); ui.bind(e => { const k = e.dataset.k; audio.c?.resume(); if (k === 'go') resume(); if (k === 'again') sim.L.endless ? goEndless() : goMeet(sim.L); if (k === 'quit') sim.L.endless ? goTitle() : goMap(sim.L.id); }); }
function resume() { audio.c?.resume(); state = 'play'; ui.show('hud'); input.flush(); }

// ------------------------------------------------------------ input routing
input.any = () => { audio.start(); document.body.classList.toggle('touch', input.dev === 'touch'); };
input.nav = n => {
  if (busy || state === 'boot') return; if (n === 'pause') { state === 'play' ? pause() : state === 'pause' && resume(); return; } if (state === 'play') { if (n === 'back') pause(); return; } if (state === 'ending') return;
  if (state === 'story') { if (n === 'ok') act.ok?.(); if (n === 'back') act.back?.(); return; }
  if (n === 'back') { audio.fx('back'); if (state === 'pause') resume(); else if (state === 'map') goTitle(); else if (state === 'meet') sim.L.endless ? goTitle() : goMap(sim.L.id); else if (state === 'res') sim.L.endless ? goTitle() : goMap(sim.L.id); else if (act.back) act.back(); return; }
  if (state === 'opts' && (n === 'left' || n === 'right')) { const k = ui.items[ui.fi].dataset.k; if (k !== 'reset' && k !== 'back') { change(k, n === 'left' ? -1 : 1); return; } } ui.nav(n);
};
canvas.addEventListener('click', () => state === 'story' && act.ok?.()); canvas.addEventListener('touchend', () => state === 'story' && act.ok?.());
addEventListener('keydown', e => { if (e.code === 'KeyF' && e.shiftKey) full(); }); addEventListener('resize', () => { if (!R) return; resize(); if (H > W * 1.1) pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'play') pause(); else audio.c?.suspend(); } else if (state !== 'pause') audio.c?.resume(); });

const backB = document.getElementById('back'); backB.addEventListener('click', () => { input.any(); backB.blur(); input.nav(state === 'play' ? 'pause' : 'back'); });
/** on-screen Back/Pause, only for people without a key for it */
const backBtn = () => { const c = (input.dev === 'mouse' || input.dev === 'touch') && !/title|boot|ending|perk|pause/.test(state) ? state === 'play' ? 'on' : 'on menu' : ''; if (backB.className !== c) { backB.className = c; backB.textContent = state === 'play' ? 'II' : '\u2190'; } };

// ------------------------------------------------------------ loop
let amb = 3, idle = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(.1, (now - last) / 1000 || .016); last = now; const dt = Math.min(.05, raw); input.poll(dt); backBtn(); if (tsT > 0 && (tsT -= dt) <= 0) ts = 1; const g = dt * ts;
  if (state === 'play' || state === 'ending') {
    const inp = sim.dogs.map((d, i) => state === 'play' && mode === 'play' ? input.read(i, ground, d) : {}), n = Math.max(1, Math.ceil(g / (1 / 60))); if (mode !== 'intro') for (let i = 0; i < n; i++) { sim.step(g / n, inp); for (const p of inp) p.bark = false; for (const e of sim.events.splice(0)) onEvent(e); if (state !== 'play' && state !== 'ending') break; }
    if (state === 'play' || state === 'ending') ui.hud(sim, stage, W, H); if (state === 'play') { tutorial(dt); if ((idle += dt) > 17) { idle = 0; say('idle'); } }
  } else if (state === 'title' && Math.random() < dt * .5) { const c = pick(sim.cats); if (c && c.state === 'free') { c.act = pick(['sit', 'loaf', 'groom', 'sit']); if (Math.random() < .3) audio.fx('mew', { type: c.type, pan: .3 }); } }
  if ((amb -= dt) < 0) { amb = 2 + Math.random() * 5; const k = stage.kind; if (k === 'meadow' || k === 'sakura') audio.fx('chirp'); if (k === 'night') audio.fx('cricket'); }
  if (state !== 'pause') stage.frame(g, mode, extra); if (!document.hidden && !busy && state !== 'pause') govern(raw);
}
/** drop resolution first, then whole quality tier (applied at the next level load). A crawl (under 24 fps) goes straight to the bottom of both; still crawling down there means the device is too weak, so say so, once per visit */
function govern(dt) { slow += ((dt > .0215 ? 1 : -.6) - slow * .02) * dt; slow = Math.max(0, slow); pace += (dt - pace) * dt; if (slow < 1.4) return; slow = 0; const crawl = pace > .042, auto = save.opt.q === 'auto' && tier !== 'low';
  if (crawl && auto) pendingTier = 'low'; if (scale > .68) { scale = crawl ? .67 : scale - .11; resize(); } else if (auto) pendingTier = crawl || tier === 'medium' ? 'low' : 'medium';
  else if (crawl && tier === 'low' && !warned && state === 'play' && mode === 'play') { warned = true; pause(true); busy = true; setTimeout(() => { busy = false; }, 900); /* or the next bark would dismiss it unread */ }
}

audio.vol = { music: save.opt.music / 10, sfx: save.opt.sfx / 10 }; audio.onNote = (when, d) => { if (mode === 'title' || mode === 'win' || mode === 'story') setTimeout(() => { stage.beat = 1; stage.beatD = d; }, Math.max(0, when * 1000)); };
(async () => {
  try { await Promise.race([Promise.all(['400 20px "Titan One"', '600 20px Fredoka', '400 20px Fredoka'].map(f => document.fonts.load(f))), wait(2500)]); } catch { /* fallback fonts are fine */ } await wait(30);
  try { makeStage(); } catch (e) { document.querySelector('#boot p').textContent = 'This screen cannot draw 3D cats.'; document.querySelector('#boot small').textContent = 'The game needs WebGL 2. Try a newer browser, or turn on hardware acceleration.'; throw e; }
  goTitle(true); requestAnimationFrame(t => { last = t; frame(t); setTimeout(() => document.getElementById('boot').classList.add('off'), 120); });
})();
window.__hc = { get s() { return { state, mode, sim, stage, tier, scale, busy, R }; }, save, ui, audio, input, LEVELS, goMeet, goMap, startPlay, goEndless, goStory, STORY, load, store, setMode: m => { mode = m; } }; // used by test/smoke.mjs
