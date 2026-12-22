// All content data: cats, dogs, worlds, levels, perks. No logic beyond small lookups.

// Behaviour + bio of every breed. `laser`/`fearR` 0 = ignores that verb, which is what forces
// players to mix pushing (dog), shouting (bark) and luring (laser).
export const TYPES = {
  ginger:  { name: 'Marmalade', walk: 1.3, run: 6.6, fearR: 5.4, laser: 1, social: .7, size: 1, pts: 1,
    tag: 'ONE BRAIN CELL', bio: 'Shares a single brain cell with every other orange cat. It is not his turn.', tip: 'Walk at them and they scoot away. Get BEHIND them and push toward The Box.' },
  chonk:   { name: 'Sir Loaf', walk: .7, run: 2.7, fearR: 3.4, laser: 0, social: .2, size: 1.42, pts: 2,
    tag: 'ABSOLUTE UNIT', bio: 'Not fat. Fluffy. Has his own gravitational field.', tip: 'Too heavy to scare, too dignified for lasers. BARK up close to BOWL him!' },
  siamese: { name: 'Diva', walk: 1.4, run: 6.4, fearR: 2.5, laser: .6, social: .1, size: 1, pts: 2, contrary: 1,
    tag: 'DO NOT LOOK AT HER', bio: 'Knows you are talking about her. Would like you to continue.', tip: 'IGNORE her and walk away: she follows YOU. Bark and she sulks.' },
  tux:     { name: 'Professor', walk: 1.5, run: 6.9, fearR: 5.8, laser: .9, social: .5, size: 1, pts: 1.5, dodge: 1,
    tag: 'ALWAYS OVERDRESSED', bio: 'Holds a doctorate in Leaving. Thesis title: "No."', tip: 'He sidesteps when chased. The LASER makes even professors stupid.' },
  queen:   { name: 'Duchess', walk: 1.1, run: 4.5, fearR: 4.8, laser: 0, social: 0, size: 1.3, pts: 3, lead: 1,
    tag: 'HER ROYAL FLUFFINESS', bio: 'Has never once touched a door. Doors happen for her.', tip: 'Where the Duchess goes, the court follows. Herd HER and you herd them all.' },
  kitten:  { name: 'Zoom Zoom', walk: 2.4, run: 8.2, fearR: 5, laser: 1.6, social: 1, size: .62, pts: 1, zoomy: 1,
    tag: '94% CAFFEINE', bio: 'Born yesterday. Has already broken a lamp.', tip: 'Ridiculously fast, but utterly helpless before the LASER.' },
  void:    { name: 'The Void', walk: 1.4, run: 6.8, fearR: 5.5, laser: .9, social: .5, size: 1, pts: 2, blink: 1,
    tag: 'EXISTS, PROBABLY', bio: 'If you gaze into the void, the void wants dinner. It is 4 a.m.', tip: 'Look for the EYES. Bark and he teleports. Push gently instead.' },
  houdini: { name: 'Houdini', walk: 1.6, run: 6.9, fearR: 5.6, laser: 1, social: .5, size: 1, pts: 2, escapes: 1,
    tag: 'FLIGHT RISK', bio: 'Wanted in nine households under nine names. Fed in all of them.', tip: 'He WILL break out of The Box. Box him LAST, or finish fast.' },
  gold:    { name: 'Goldie', walk: 5, run: 9.4, fearR: 6.5, laser: 1.8, social: 0, size: .9, pts: 8,
    tag: 'LEGENDARY', bio: 'Solid gold. Worth a fortune. Sheds constantly.', tip: 'A rare golden cat! Catch it before it vanishes!' },
};

// unlock = paws needed
export const DOGS = {
  biscuit: { name: 'Biscuit', breed: 'Border Collie', bio: 'Trained for sheep. Got cats. Remains optimistic.', speed: 1, bark: 1, batt: 1, unlock: 0, woof: 'WOOF!' },
  waffles: { name: 'Waffles', breed: 'Corgi', bio: 'Legs: short. Bark: illegal in four countries.', speed: .94, bark: 1.35, batt: 1, unlock: 6, woof: 'BORK!' },
  pickle:  { name: 'Pickle', breed: 'Dalmatian', bio: 'Extremely fast. Unclear why. Has not asked.', speed: 1.18, bark: .9, batt: .9, unlock: 14, woof: 'BOOF!' },
  gravy:   { name: 'Gravy', breed: 'Golden Retriever', bio: 'Thinks the laser is his friend. His laser lasts longest.', speed: 1, bark: .9, batt: 1.6, unlock: 22, woof: 'WUFF!' },
  steve:   { name: 'Steve', breed: 'Definitely A Dog', bio: 'Woof. I am dog. I have always been dog. Do not check.', speed: 1.1, bark: 1.15, batt: 1.25, unlock: 30, woof: 'MEOW! er, woof' },
};

export const WORLDS = {
  meadow: { name: 'PAWSHIRE', sub: 'Rolling hills. Fresh air. Zero discipline.' },
  sakura: { name: 'NEKO GARDENS', sub: 'A place of perfect calm. Was.' },
  snow:   { name: 'CLAWS VILLAGE', sub: 'All is calm, all is bright, all is about to be knocked over.' },
  night:  { name: 'HALLOWMEOW', sub: 'It is always 3 a.m. here.' },
  room:   { name: 'THE LIVING ROOM', sub: 'Land of giants. Beware the thing in the cupboard.' },
  moon:   { name: 'THE MEWN', sub: 'It was a ball of yarn the whole time.' },
};

const T = (kind, x, z, r) => ({ kind, x, z, r });

// n cats -> `need` to pass. Obstacles are explicit where they matter, `scatter` fills the rest from the seed.
export const LEVELS = [
  { id: 1, world: 'meadow', name: 'Basic Obedience', time: 100, need: 3, cats: { ginger: 5 }, meet: 'ginger',
    rx: 20, rz: 13, goal: { x: 10, z: -2 }, start: [-9, 5], spawn: [-3, 0, 5], scatter: { tree: 2, rock: 2 }, tutorial: true,
    say: 'Here we see the domestic cat. It has noticed the box. It wants the box. It will never admit this.' },
  { id: 2, world: 'meadow', name: 'Herd Immunity', time: 110, need: 7, cats: { ginger: 8, chonk: 2 }, meet: 'chonk',
    rx: 25, rz: 15, goal: { x: -14, z: -4 }, start: [-4, 7], spawn: [8, 0, 8], scatter: { tree: 3, rock: 3, hay: 2 }, boxes: 2, pickups: ['tuna'],
    say: 'Two of them are extremely large. Science has no explanation. The biscuit tin does.' },
  { id: 3, world: 'sakura', name: 'Zen and the Art of Cat Maintenance', time: 120, need: 7, cats: { ginger: 6, siamese: 3 }, meet: 'siamese',
    rx: 26, rz: 16, goal: { x: 15, z: -5 }, start: [2, 9], spawn: [-11, 0, 8], ponds: [[0, -4, 4.2], [4, 0, 3], [-1, 10, 3.2]], scatter: { sakura: 5, lantern: 3, rock: 2 }, pickups: ['nip'],
    say: 'The Siamese will follow you anywhere, provided you make it clear you do not care.' },
  { id: 4, world: 'sakura', name: 'Koi Vey', time: 125, need: 9, cats: { ginger: 5, tux: 5, siamese: 2 }, meet: 'tux',
    rx: 27, rz: 17, goal: { x: 0, z: 0 }, start: [0, 10], spawn: [0, 0, 24], ring: true, ponds: [[-10, -5, 3.6], [-12, -1, 2.8], [11, 5, 3.6], [13, 1, 2.8], [2, -12, 3]], scatter: { sakura: 5, lantern: 4 }, boxes: 2, pickups: ['tuna', 'nip'],
    say: 'They have formed a perimeter. Nobody taught them this.' },
  { id: 5, world: 'snow', name: 'Sleigh Queen', time: 125, need: 9, cats: { ginger: 6, tux: 4, queen: 1, chonk: 1 }, meet: 'queen',
    rx: 27, rz: 16, goal: { x: -15, z: -3 }, start: [-6, 8], spawn: [12, 0, 8], ice: [[0, 1, 8]], scatter: { pine: 7, snowman: 2, rock: 1 }, pickups: ['tuna'],
    say: 'Observe the ice. The cat believes it can stop. The cat is mistaken.' },
  { id: 6, world: 'snow', name: 'O Christmas Tree, Oh No', time: 135, need: 11, cats: { ginger: 5, kitten: 7, siamese: 2 }, meet: 'kitten',
    rx: 27, rz: 17, goal: { x: 16, z: 3 }, start: [6, 9], spawn: [-10, 0, 9], obst: [T('xmas', -2, -4, 1.5)], ice: [[8, -7, 5], [-14, 7, 5]], scatter: { pine: 6, snowman: 3 }, boxes: 2, pickups: ['tuna', 'clock'],
    say: 'Someone has put up a tree. It is beautiful. It has perhaps ninety seconds to live.' },
  { id: 7, world: 'night', name: 'Into the Void', time: 130, need: 9, cats: { void: 7, ginger: 3, chonk: 2 }, meet: 'void',
    rx: 26, rz: 16, goal: { x: 0, z: -9 }, start: [0, 9], spawn: [0, 1, 18], ring: true, scatter: { deadtree: 6, grave: 6, pumpkin: 5 }, pickups: ['nip'],
    say: 'There are seven black cats out there. Or none. Or, and this is worse, eight.' },
  { id: 8, world: 'night', name: 'Graveyard Shift', time: 140, need: 12, cats: { void: 4, houdini: 4, tux: 4, kitten: 4 }, meet: 'houdini',
    rx: 28, rz: 17, goal: { x: -16, z: 0 }, start: [-6, 8], spawn: [9, 0, 11], zoomies: 34, scatter: { deadtree: 6, grave: 9, pumpkin: 6 }, boxes: 2, pickups: ['tuna', 'clock'],
    say: 'It is three in the morning. You know what happens at three in the morning.' },
  { id: 9, world: 'room', name: 'Attack of the Cucumbers', time: 140, need: 12, cats: { ginger: 6, tux: 4, siamese: 2, chonk: 2, kitten: 2 },
    meetText: ['CUCUMBERS', 'NOBODY KNOWS WHY', 'Cats fear exactly one vegetable.', 'Cats near a cucumber LAUNCH. Sunbeams make them nap: bark to wake. Robot vacuums give free rides.'],
    rx: 28, rz: 17, goal: { x: 15, z: -6 }, start: [6, 8], spawn: [-10, 0, 10], cukes: 7, beams: 3, roombas: 3, scatter: { block: 6, yarn: 4 }, pickups: ['tuna', 'nip'],
    say: 'The cucumber. Harmless. Cylindrical. The cat has never been so afraid.' },
  { id: 10, world: 'room', name: 'The Hooverlord', time: 170, need: 13, cats: { ginger: 8, tux: 4, kitten: 4, chonk: 2 }, boss: 'hoover',
    meetText: ['THE HOOVERLORD', 'DEVOURER OF NAPS', 'It hungers. It roars. It has a three metre cord.', 'When he INHALES (red glow), get close and BARK down his throat. Three barks and he bursts!'],
    rx: 28, rz: 17, goal: { x: -16, z: -5 }, start: [-6, 7], spawn: [2, 2, 12], scatter: { block: 5, yarn: 3 }, pickups: ['tuna', 'clock'],
    say: 'The cupboard door is open. The cupboard door was not open before.' },
  { id: 11, world: 'moon', name: 'One Small Step for Cat', time: 150, need: 13, cats: { ginger: 6, tux: 3, siamese: 2, chonk: 2, kitten: 3, queen: 1 }, grav: .28, ufo: true,
    meetText: ['LOW GRAVITY', 'ONE GIANT LEAP FOR NAPKIND', 'Up here, nobody can hear you meow. They still meow.', 'Barking sends cats FLOATING away from you. The Box is on the move, so aim ahead of it!'],
    rx: 27, rz: 16, goal: { x: 0, z: -2, ax: 13, az: 5, sp: .22 }, start: [0, 9], spawn: [0, 0, 22], ring: true, scatter: { loop: 6, crater: 4 }, pickups: ['tuna', 'nip'],
    say: 'For millennia they stared at the Moon. We thought it was wonder. It was the yarn.' },
  { id: 12, world: 'moon', name: 'The Great Meowgration', time: 210, need: 34, cats: { ginger: 14, tux: 7, siamese: 3, chonk: 4, kitten: 9, queen: 2, void: 4, houdini: 2 }, grav: .45, boss: 'paw',
    meetText: ['THE TITAN AWAKENS', 'BIG MITTS, WORLD-PUSHER', 'She wants to knock the Moon off the shelf. Only a warm pile of cats will soothe her.', 'Watch for the PAW SHADOW and move! Bring her the biggest cat pile in history.'],
    rx: 32, rz: 19, goal: { x: 0, z: -8 }, start: [0, 8], spawn: [0, 2, 28], ring: true, scatter: { loop: 8 }, boxes: 2, pickups: ['tuna', 'nip', 'clock', 'tuna'],
    say: 'Forty-five cats. One dog. No plan. This is it, Biscuit.' },
];

export const PERKS = {
  bark:   { name: 'Subwoofer', text: 'Bark reaches 30% further', max: 4 },
  speed:  { name: 'Zoomie Paws', text: 'You run 12% faster', max: 4 },
  batt:   { name: 'Bigger Batteries', text: 'Laser lasts 45% longer', max: 4 },
  charge: { name: 'Solar Collar', text: 'Laser recharges 60% faster', max: 3 },
  pull:   { name: 'Artisanal Cardboard', text: 'The Box tempts cats from 30% further away', max: 4 },
  chain:  { name: 'Long Attention Span', text: 'Clowder chains last 1 second longer', max: 3 },
  time:   { name: 'Snooze Button', text: '+25 seconds, right now', max: 99 },
  luck:   { name: 'Tuna Cologne', text: 'Power-ups appear twice as often and last longer', max: 2 },
  calm:   { name: 'Whale Song Album', text: 'Cats panic 30% less', max: 3 },
};

// Endless mode: 3 waves per world, difficulty rises forever.
export function endlessLevel(wave) {
  const order = ['meadow', 'snow', 'sakura', 'night', 'room', 'moon'];
  const stage = Math.floor((wave - 1) / 3), w = order[stage % order.length];
  const extra = {
    meadow: { scatter: { tree: 3, rock: 3, hay: 2 }, boxes: 2 },
    snow: { scatter: { pine: 7, snowman: 2 }, ice: [[-9, 3, 6], [12, -6, 5]], obst: [T('xmas', 6, 7, 1.5)] },
    sakura: { scatter: { sakura: 5, lantern: 4 }, ponds: [[-10, -5, 3.6], [-12, -1, 2.8], [11, 6, 3.6]], boxes: 1 },
    night: { scatter: { deadtree: 6, grave: 7, pumpkin: 5 }, zoomies: 25 },
    room: { scatter: { block: 5, yarn: 4 }, cukes: 5, beams: 2, roombas: 3 },
    moon: { scatter: { loop: 6 }, grav: .32, ufo: true },
  }[w];
  return { id: 'endless', endless: true, world: w, name: 'Nine Lives', time: 60, need: 1, cats: endlessWave(wave), rx: 27, rz: 16.5,
    goal: w === 'moon' ? { x: 0, z: -2, ax: 11, az: 4, sp: .2 } : { x: 0, z: -3 }, start: [0, 8], spawn: [0, 0, 22], ring: true, pickups: ['tuna', 'nip', 'clock'], ...extra };
}
export function endlessWave(w) {
  const c = { ginger: 4 + Math.min(8, w >> 1) };
  if (w > 1) c.kitten = Math.min(7, 1 + (w >> 1));
  if (w > 2) c.chonk = Math.min(4, 1 + (w >> 2));
  if (w > 3) c.tux = Math.min(8, 1 + (w >> 1));
  if (w > 4) c.siamese = Math.min(4, w >> 2);
  if (w > 5) c.void = Math.min(6, w >> 2);
  if (w > 6) c.houdini = Math.min(4, w >> 2);
  if (w % 4 === 0) c.queen = 1;
  return c;
}

const A = ['Sir', 'Lady', 'Captain', 'Doctor', 'Tiny', 'Baron', 'Agent', 'Uncle', 'Princess', 'Chairman', 'DJ', 'Saint', 'Big', 'Auntie', 'Lord', 'Private', 'Mister', 'Professor', 'Notorious', 'Admiral'];
const B = ['Whiskers', 'Beans', 'Mittens', 'Nugget', 'Pudding', 'Fluffington', 'Meatball', 'Socks', 'Toast', 'Pancake', 'Gravy Boat', 'Noodle', 'Trousers', 'Muffin', 'Turnip', 'Kevin', 'Biscuits', 'Moustache', 'Crumbs', 'Waffle', 'Teapot', 'Dumpling', 'Spreadsheet', 'Pickles', 'Gerald', 'Potato', 'Tax Fraud', 'Linda', 'Sprout', 'Custard', 'Bongo', 'Chairleg', 'Wednesday', 'Hairball', 'Brenda', 'Scampi'];
export const catName = r => A[Math.floor(r() * A.length)] + ' ' + B[Math.floor(r() * B.length)];

export const CHAIN = [, , 'PAIR!', 'CAT-TRICK!', 'PAWSOME!', 'CLAWSOME!', 'PURRFECT!', 'FUR-NOMENAL!', 'MEOWNIFICENT!', 'HISS-TORIC!', 'CATACLYSM!', 'UN-FUR-GETTABLE!', 'LEGENDARY CLOWDER!'];
export const chainWord = n => CHAIN[Math.min(n, CHAIN.length - 1)] || '';

// Nature-documentary narrator. Keyed by sim event.
export const LINES = {
  idle: ['And now, we wait. The cat has all day. The cat always has all day.', 'Notice how it looks directly at the box, then at nothing at all.', 'Remarkable. It has forgotten how to use its legs.', 'A cat spends seventy percent of its life asleep, and the rest judging you.', 'The dog has a certificate. The cats have asked to see it.'],
  nap: ['It has found a warm patch. Negotiations are over.', 'Asleep. Mid-crisis. Extraordinary.'],
  tree: ['Up it goes. It has given no thought to down.', 'The cat is now a bird. Do not correct it.'],
  boxed: ['If I fits, I sits. The ancient law.', 'A smaller box. A better box. Its box.'],
  roll: ['Majestic. Like a sofa falling down a hill.', 'And there he goes. Newton would weep.'],
  strike: ['A STRIKE! The crowd, who are also cats, do not care.'],
  splash: ['Water. The betrayal is absolute.', 'It will remember this. It will remember you.'],
  cuke: ['The vegetable! THE VEGETABLE!', 'Physics has politely excused itself.'],
  escape: ['Houdini has left the box. Houdini was never in the box.', 'And he is out. He has left a note. It is rude.'],
  sulk: ['She is offended. She will be writing a review.', 'You barked at the Diva. In this economy.'],
  blink: ['Gone. Simply gone. It is behind you.', 'The void has relocated.'],
  zoomies: ['Three a.m. IT BEGINS.'],
  topple: ['Timber. As foretold.', 'The tree has fallen. It was always going to fall.'],
  suck: ['It has eaten a cat! It has eaten a cat!'],
  bosshit: ['A direct hit to the dust bag!'],
  bossdead: ['The Hooverlord is no more. Forty socks have been recovered.'],
  slam: ['A paw. The size of Belgium.', 'She is only playing. That is the terrifying part.'],
  tuna: ['He has opened a tin. Every head turns as one.'],
  nip: ['Catnip. They have seen the face of God, and it is a curtain.'],
  gold: ['A golden cat! Rarest of all! Quickly, before it remembers it is important!'],
  chain: ['A clowder! That is the real word for it. Look it up.', 'They moved as one. By accident, but still.', 'He is actually doing it. The absolute madman is doing it.'],
  last: ['One remains. There is always one.', 'The last cat. It knows it is the last cat.'],
  hurry: ['Time is short. The cats have been informed. They yawned.'],
  roomba: ['It has a vehicle now. God help us all.'],
};

export const STORY = [
  ['Long ago, before dogs were good and cats were... cats,', 'a Titan curled up beneath the sky and fell asleep.'],
  ['Her name is BIG MITTS.', 'Every thousand years she wakes, sees the Moon sitting on its shelf, and feels a powerful urge to push it off.'],
  ['Only one thing can soothe her:', 'an enormous, warm, slightly annoyed pile of CATS.'],
  ['The prophecy called for a legendary shepherd. Fearless. Wise. Born of thunder.'],
  ['They sent Biscuit.'],
];
export const ENDING = [
  ['The pile was warm. The pile was fluffy. The pile purred at 26 hertz.'],
  ['BIG MITTS put down her paw, turned around exactly three times,', 'and went back to sleep.'],
  ['The Moon was saved. The world was saved.', 'Not one single cat said thank you.'],
  ['Biscuit got a biscuit.', 'It was the best biscuit in the history of biscuits.'],
];
