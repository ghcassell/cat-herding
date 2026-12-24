// DOM overlay: screens, HUD, popups and D-pad focus. No game rules in here.
import { TYPES, LEVELS, WORLDS, PERKS } from './levels.js';


const FACE = { ginger: ['#f29a3f', '#fff1dc'], chonk: ['#8d93a3', '#c9cedb'], siamese: ['#f3e3c8', '#5a3b2c'], tux: ['#2b2b36', '#fff'], queen: ['#d9cbb8', '#fff'], kitten: ['#f7c07e', '#fff'], void: ['#16161f', '#16161f'], houdini: ['#a08b72', '#efe3d0'], gold: ['#ffcc33', '#fff2a8'] };
export const face = (t, cls = '') => { const [a, b] = FACE[t]; return `<svg class="${cls}" data-t="${t}" viewBox="0 0 32 29"><path d="M3 2l8 5h10l8-5v14a13 12 0 0 1-26 0z" fill="${a}" stroke="#fff6e4" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="16" cy="21" rx="6.4" ry="4.6" fill="${b}"/><circle cx="10.5" cy="15.5" r="2.5" fill="${t === 'void' ? '#ffe03d' : '#1a0f26'}"/><circle cx="21.500" cy="15.5" r="2.5" fill="${t === 'void' ? '#ffe03d' : '#1a0f26'}"/><path d="M14.200 19h3.600L16 21z" fill="#e8707c"/></svg>`; };
export const paw = (on, cls = '') => `<svg class="${cls}" viewBox="0 0 32 32"><g fill="${on ? '#ffc93c' : 'currentColor'}" fill-opacity="${on ? 1 : .22}" stroke="${on ? '#2a1740' : 'none'}" stroke-width="1.4"><ellipse cx="16" cy="21.5" rx="8" ry="6.8"/><ellipse cx="6.300" cy="14.500" rx="3" ry="4.100"/><ellipse cx="12.300" cy="8" rx="3.100" ry="4.300"/><ellipse cx="19.700" cy="8" rx="3.100" ry="4.300"/><ellipse cx="25.700" cy="14.500" rx="3" ry="4.100"/></g></svg>`;
const ARROW = c => `<svg viewBox="0 0 40 40"><path d="M20 1l14 17a16 16 0 1 1-28 0z" fill="${c}" stroke="#2a1740" stroke-width="2.500"/></svg>`;
const ICON = { bark: 'M6 13v8h6l9 8V5l-9 8zM25 10q5 7 0 14M29 6q8 11 0 22', speed: 'M19 2L7 19h8l-3 13 14-19h-9z', batt: 'M4 10h22v14H4zM26 14h4v6h-4zM8 14h9v6H8z', charge: 'M17 8a9 9 0 1 0 .1 0M17 1v3M17 30v3M1 17h3M30 17h3M6 6l2 2M26 26l2 2M6 28l2-2M26 8l2-2', pull: 'M4 13l13-5 13 5v14l-13 5-13-5zM4 13l13 5 13-5M17 18v14', chain: 'M11 12a6 6 0 1 0 0 10h4M23 12a6 6 0 1 1 0 10h-4M12 17h10', time: 'M17 5a12 12 0 1 0 .1 0M17 10v8l6 3', luck: 'M3 17q9-12 20 0l8-7v14l-8-7q-11 12-20 0zM9 16v.1', calm: 'M3 20q5-8 10 0t10 0 8-3M3 27q5-8 10 0t10 0 8-3M9 11a2 2 0 1 0 .1 0' };
const icon = k => `<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[k]}"/></svg>`;

export class UI {
  constructor(root) {
    this.root = root; this.scr = {}; this.fx = 0;
    const mk = (id, cls, html) => { const d = document.createElement('div'); d.id = id; d.className = 'scr ' + (cls || ''); d.innerHTML = html; root.appendChild(d); this.scr[id] = d; };
    mk('hud', '', `<div class="time ol"></div><div class="herd"></div><div class="score ol"></div><div class="arrs"></div><div class="batts"></div><div class="pops"></div><div class="word ol"></div><div class="hint"></div><div class="tz" style="left:6vw">MOVE</div><div class="tz" style="right:6vw">TAP bark<br>HOLD laser</div>`);
    mk('title', 'shade', `<div class="logo"><span class="a t ol">HERDING</span><div class="b t ol"><i style="color:#f29a3f">C</i><i style="color:#fff6e4">A</i><i style="color:#8d9bb5">T</i><i style="color:#ffcc33">S</i></div><span class="c t">THE GREAT MEOWGRATION</span></div><div class="menu"></div><div class="rank"></div>`);
    mk('map', '', `<h2 class="ol">Choose your chaos</h2><div class="det pan"></div><div class="grid"></div><div class="foot"></div>`); mk('meet', 'shade', ''); mk('res', 'shade', ''); mk('story', '', '<div class="tx ol"></div><div class="foot" style="left:auto;right:4vw">press to continue, back to skip</div>'); mk('perk', '', '<h2 class="ol"></h2><p class="ol"></p><div class="cards"></div>');
    mk('kennel', 'shade', '<h2 class="ol">The Kennel</h2><div class="list"></div><div class="side pan"></div>'); mk('cats', 'shade', '<h2 class="ol">The Cat-alogue</h2><div class="list"></div><div class="side pan"></div>'); mk('opts', 'shade', '<h2 class="ol">Options</h2><div class="list" style="width:auto"></div>'); mk('pause', '', '<div class="mid pan"></div>');
    const c = document.createElement('div'); c.className = 'cap'; root.appendChild(c); this.capEl = c; const f = document.createElement('div'); f.className = 'fade'; root.appendChild(f); this.fadeEl = f;
    const h = this.scr.hud, q = s => h.querySelector(s); this.h = { time: q('.time'), herd: q('.herd'), score: q('.score'), arrs: q('.arrs'), batts: q('.batts'), pops: q('.pops'), word: q('.word'), hint: q('.hint') }; 
  }
  show(...ids) { for (const k in this.scr) this.scr[k].classList.toggle('on', ids.includes(k)); this.cur = this.scr[ids[ids.length - 1]]; this.items = []; }
  /** register focusables on the current screen; act(el) on ok. Works for D-pad, mouse and touch alike. */
  bind(act, start = 0, onfocus = () => { }) {
    this.onfocus = onfocus; this.items = [...this.cur.querySelectorAll('.btn,.card,.opt')]; this.act = act; this.items.forEach((e, i) => { e.onmousemove = () => { if (this.fi !== i) this.focus(i); }; const go = ev => { ev.stopPropagation(); if (ev.cancelable) ev.preventDefault(); this.focus(i); this.act(e, i, ev); }; e.onclick = go; e.ontouchend = go; }); this.fi = -1; if (this.items.length) this.focus(Math.min(start, this.items.length - 1), true);
  }
  focus(i, quiet) { if (this.items[this.fi]) this.items[this.fi].classList.remove('f'); this.fi = i; const e = this.items[i]; if (!e) return; e.classList.add('f'); this.onfocus(e, i, quiet); }
  nav(dir) {
    if (!this.items?.length) return false; if (dir === 'ok') { this.act(this.items[this.fi], this.fi); return true; } const a = this.items[this.fi].getBoundingClientRect(), ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2; let best = -1, bs = 1e9;
    this.items.forEach((e, i) => { if (i === this.fi) return; const b = e.getBoundingClientRect(), dx = (b.left + b.right) / 2 - ax, dy = (b.top + b.bottom) / 2 - ay, [m, s] = { up: [-dy, dx], down: [dy, dx], left: [-dx, dy], right: [dx, dy] }[dir]; if (m > 8) { const k = m + Math.abs(s) * 2.6; if (k < bs) { bs = k; best = i; } } }); if (best >= 0) { this.focus(best); return true; } return false;
  }
  fade(on) { this.fadeEl.classList.toggle('on', on); }

  // ---- screens
  title(save, rank, menu) { this.scr.title.querySelector('.menu').innerHTML = menu.map(([k, a, b], i) => `<div class="btn ${i > 1 ? 'half' : ''}" data-k="${k}">${a}${b ? `<small>${b}</small>` : ''}</div>`).join(''); this.scr.title.querySelector('.rank').innerHTML = `Your rank<b>${rank}</b>${save.total} cat${save.total === 1 ? '' : 's'} herded`; this.show('title'); }
  map(save, open) {
    const g = this.scr.map.querySelector('.grid'); g.innerHTML = Object.entries(WORLDS).map(([w, W]) => `<div class="col"><h3 class="ol">${W.name}</h3>${LEVELS.filter(l => l.world === w).map(l => { const p = save.paws[l.id] || 0, o = open(l.id); return `<div class="card lv ${o ? '' : 'lock'}" data-id="${l.id}"><b>${o ? l.id : '?'}</b><div class="pw">${[1, 2, 3].map(i => paw(i <= p)).join('')}</div><span>${o ? l.name : 'Locked. The cats have the key.'}</span></div>`; }).join('')}</div>`).join(''); this.show('map');
  }
  detail(l, save, o) { this.scr.map.querySelector('.det').innerHTML = o ? `<h3>${l.name}</h3><p>${WORLDS[l.world].sub}</p><div class="ic">${Object.entries(l.cats).map(([t, n]) => face(t) + `<b>×${n}</b>&nbsp; `).join('')}</div><p>Box ${l.need} of ${Object.values(l.cats).reduce((a, b) => a + b)} cats in ${l.time}s ${save.best[l.id] ? `&nbsp;•&nbsp; Best <b>${save.best[l.id].toLocaleString()}</b>` : ''}</p>` : `<h3>Not yet!</h3><p>Finish the level before this one. The cats insist on procedure, for you.</p>`; }
  meet(l, hint, gold) {
    const T = TYPES[l.meet], m = l.meetText || [T.name, T.tag, T.bio, T.tip], tot = Object.values(l.cats).reduce((a, b) => a + b);
    this.scr.meet.innerHTML = `<div class="pan"><div class="k">${l.meet ? 'NEW CAT!' : l.boss ? 'UH OH' : 'NEW TROUBLE'}</div><h2>${m[0]}</h2><h4>${m[1]}</h4><p>${m[2]}</p><p class="tip">${m[3]}</p>${l.endless ? '' : `<div class="goal"><div>${paw(1, 'gi')} Box ${l.need} cats</div><div>${paw(1, 'gi')} Box all ${tot}</div><div>${paw(1, 'gi')} Score ${gold.toLocaleString()}</div></div>`}<div class="keys"><b>Move</b> ${hint[0]} &nbsp; <b>Bark</b> ${hint[1]} &nbsp; <b>Laser</b> ${hint[2]}</div><div class="btn" style="display:inline-block;margin-top:1rem">Release the cats</div></div>`; this.scr.meet.querySelectorAll('.gi').forEach(e => e.style.cssText = 'width:1.5rem;height:1.5rem;vertical-align:-.25rem'); this.show('meet');
  }
  result(o, L, btns, quip, isBest) {
    this.scr.res.innerHTML = `<div class="pan"><h2>${o.title}</h2><p class="quip">${quip}</p>${L.endless ? '' : `<div class="stamp">${[1, 2, 3].map(() => paw(1)).join('')}</div>`}${o.rows.map(([a, b, c]) => `<div class="st"><span>${a}</span><b class="${c || ''}">${b}</b></div>`).join('')}<div class="row">${btns.map(([k, t]) => `<div class="btn" data-k="${k}">${t}</div>`).join('')}</div></div>`; this.show('res');
  }
  stamp(i) { this.scr.res.querySelectorAll('.stamp svg')[i]?.classList.add('on'); }
  story(lines) { this.scr.story.querySelector('.tx').innerHTML = lines.map(l => `<p>${l}</p>`).join(''); this.show('story'); }
  perks(wave, ks, own) { const s = this.scr.perk; s.querySelector('h2').textContent = `Wave ${wave} cleared!`; s.querySelector('p').textContent = 'Pick a treat'; s.querySelector('.cards').innerHTML = ks.map(k => `<div class="card" data-k="${k}"><div class="em">${icon(k)}</div><h3>${PERKS[k].name}</h3>${PERKS[k].text}${own[k] ? `<br><b>Owned ×${own[k]}</b>` : ''}</div>`).join(''); this.show('hud', 'perk'); }
  list(id, items) { this.scr[id].querySelector('.list').innerHTML = items; this.show(id); }
  side(id, html) { this.scr[id].querySelector('.side').innerHTML = html; }
  pause(btns, title = 'Paused', text = 'The cats have not noticed.') { this.scr.pause.querySelector('.pan').innerHTML = `<h2 style="font-size:3rem">${title}</h2><p style="font-size:1.25rem;margin:0 auto .8rem;max-width:32rem">${text}</p>` + btns.map(([k, t]) => `<div class="btn" data-k="${k}">${t}</div>`).join(''); this.show('hud', 'pause'); }

  // ---- hud
  hudInit(sim) {
    const L = sim.L, H = this.h; this.many = sim.total > 18 || L.endless; H.pops.innerHTML = ''; H.hint.classList.remove('on'); this.last = {}; H.herd.innerHTML = this.many ? '<div class="n"></div><div class="bar"><i></i></div>' : '<div class="ics">' + sim.cats.map(c => face(c.type).replace('<svg', `<svg data-id="${c.id}"`)).join('') + '</div>';
    if (this.many && !L.endless) { const u = document.createElement('u'); u.style.left = L.need / sim.total * 100 + '%'; H.herd.querySelector('.bar').appendChild(u); }
    H.batts.innerHTML = sim.dogs.map(() => '<div class="batt"><i></i></div>').join(''); H.arrs.innerHTML = Array(9).fill(0).map((_, i) => `<div class="arr" style="display:none">${ARROW(i ? '#fff6e4' : '#ffc93c')}<em></em></div>`).join('');
  }
  set(k, el, v) { if (this.last[k] !== v) { this.last[k] = v; el.innerHTML = v; } }
  hud(sim, stage, W, HH) {
    const H = this.h, L = sim.L, t = Math.ceil(sim.time); this.set('t', H.time, `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}<small>${L.endless ? `Wave ${sim.wave}` : L.name}</small>`); H.time.classList.toggle('hot', t <= 15 && !sim.over); this.set('s', H.score, `${sim.score.toLocaleString()}<small>${sim.chain > 1 ? `Clowder ×${sim.chain}` : L.endless ? 'score' : `gold paw ${sim.gold.toLocaleString()}`}</small>`);
    if (this.many) { this.set('n', H.herd.querySelector('.n'), L.endless ? `${sim.left} cat${sim.left === 1 ? '' : 's'} to go` : `${sim.homeN} / ${sim.total} cats${sim.homeN < L.need ? `, need ${L.need}` : ' ✓'}`); H.herd.querySelector('.bar i').style.width = sim.homeN / Math.max(1, sim.total) * 100 + '%'; } else { const key = sim.cats.filter(c => c.state === 'home').map(c => c.id).join(); if (this.last.h !== key) { this.last.h = key; const s = new Set(key.split(',')); H.herd.querySelectorAll('svg').forEach(e => e.classList.toggle('in', s.has(e.dataset.id))); } }
    sim.dogs.forEach((d, i) => { const e = H.batts.children[i], p = stage.screen(d.x, 2.7, d.z, W, HH); e.style.transform = `translate(${p.x}px,${p.y}px)`; e.style.opacity = d.batt < .985 && !sim.over ? 1 : 0; e.firstChild.style.width = d.batt * 100 + '%'; e.classList.toggle('flat', d.flat); });
    // compass arrows for whatever is off screen
    let n = 1; const used = [], m = Math.min(W, HH) * .075, top = HH * .15, put = (e, p, ic) => { const cx = W / 2, cy = HH / 2, a = Math.atan2(p.y - cy, p.x - cx), x = Math.max(m, Math.min(W - m, p.x)), y = Math.max(top, Math.min(HH - m, p.y)); if (used.some(u => Math.hypot(u[0] - x, u[1] - y) < m * .8)) return 0; used.push([x, y]); e.style.display = 'block'; e.style.transform = `translate(${x}px,${y}px)`; e.firstChild.style.transform = `rotate(${a + Math.PI / 2}rad)`; if (e.dataset.ic !== ic) { e.dataset.ic = ic; e.lastChild.innerHTML = ic === 'box' ? '<svg viewBox="0 0 30 30"><path d="M4 9l11-4 11 4v13l-11 5-11-5zM4 9l11 5 11-5M15 14v13" fill="#c98f4e" stroke="#2a1740" stroke-width="2"/></svg>' : face(ic); } return 1; }, off = p => p.x < -10 || p.x > W + 10 || p.y < top * .4 || p.y > HH + 10;
    const A = H.arrs.children, gp = stage.screen(sim.goal.x, 1.2, sim.goal.z, W, HH); off(gp) && !sim.over ? put(A[0], gp, 'box') : A[0].style.display = 'none'; if (!sim.over) for (const c of sim.cats) if (n < 9 && c.state !== 'home' && c.state !== 'vac' && c.state !== 'hop') { const p = stage.screen(c.x, .8, c.z, W, HH); if (off(p)) n += put(A[n], p, c.type); } while (n < 9) A[n++].style.display = 'none';
  }
  pop(txt, p, cls = '', color = '#ffe14d') { const P = this.h.pops; if (P.childElementCount > 26) P.removeChild(P.firstChild); const e = document.createElement('div'); e.className = 'pop ol ' + cls; e.style.transform = `translate(${p.x}px,${p.y}px)`; e.style.color = color; const s = document.createElement('span'); s.textContent = txt; e.appendChild(s); P.appendChild(e); setTimeout(() => e.remove(), 1000); }
  word(a, b = '', color = '#ffc93c') { const w = this.h.word; w.classList.remove('go'); void w.offsetWidth; w.style.color = color; w.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; w.appendChild(s); } w.classList.add('go'); }
  caption(txt, secs = 4.6) { this.capEl.innerHTML = '<b>NARRATOR</b>'; this.capEl.appendChild(document.createTextNode(txt)); this.capEl.classList.add('on'); clearTimeout(this.capT); this.capT = setTimeout(() => this.capEl.classList.remove('on'), secs * 1000); }
  hush() { this.capEl.classList.remove('on'); }
  hint(t) { const h = this.h.hint; if (t) h.textContent = t; h.classList.toggle('on', !!t); }
}
