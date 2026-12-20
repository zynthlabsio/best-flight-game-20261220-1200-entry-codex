// BANDA SEA MAIL — configuration: islands, airframes, refits, sorties.
// All numbers are the game's own tuning, set for this entry.
export const WORLD = {
  size: 4600,          // world is size x size metres, centred on 0,0
  seaLevel: 0,
  maxAltitude: 900,    // metres; above this the air thins and the engine sags
  dawnSun: { azimuth: 78, elevation: 9 }, // sun low in the east: dawn light
};

export const PALETTE = {
  seaDeep: 0x0d3b4d, seaShallow: 0x1d6f7e, sand: 0xd9c48f,
  jungle: 0x2e6b34, jungleDark: 0x1e4a24, volcano: 0x4a3a32, volcanoAsh: 0x6b5a4e,
  rock: 0x7a7568, strip: 0x3a3a3a, stripMark: 0xf2ead8,
  dawnSkyTop: 0x2e3a5e, dawnSkyMid: 0xd97b4f, dawnSkyLow: 0xf2b879,
  fog: 0xe8a06a, planeRed: 0xc23b2a, planeCream: 0xf2e6c9, planeTeal: 0x1f6f6b,
};

// Islands of the Banda archipelago, as the game maps them.
export const ISLANDS = [
  { id: 'neira', name: 'Banda Neira', x: 0, z: 0, r: 560, h: 96,
    strip: { x: -40, z: 60, heading: 95, length: 620, width: 34, surface: 'asphalt' },
    town: true, villageAngle: -2.661, label: 'BANDA NEIRA' },
  { id: 'run', name: 'Pulau Run', x: -1380, z: -720, r: 400, h: 74,
    strip: { x: -1380, z: -720, heading: 40, length: 430, width: 26, surface: 'grass' },
    town: true, villageAngle: 0.481, label: 'PULAU RUN' },
  { id: 'ai', name: 'Pulau Ai', x: 1250, z: -980, r: 440, h: 82,
    strip: { x: 1250, z: -980, heading: 140, length: 470, width: 26, surface: 'grass' },
    town: true, villageAngle: 2.477, label: 'PULAU AI' },
  { id: 'hatta', name: 'Pulau Hatta', x: 1520, z: 980, r: 380, h: 68,
    strip: { x: 1520, z: 980, heading: 175, length: 450, width: 26, surface: 'coral' },
    town: true, villageAngle: -2.569, label: 'PULAU HATTA' },
  { id: 'api', name: 'Gunung Api', x: -420, z: 780, r: 330, h: 268,
    strip: null, volcano: true, label: 'GUNUNG API' },
  { id: 'nailaka', name: 'Nailaka', x: 640, z: 520, r: 130, h: 26,
    strip: null, hamlet: true, label: 'NAILAKA' },
  { id: 'batuk', name: 'Batu Kora', x: -720, z: -380, r: 110, h: 22,
    strip: null, label: 'BATU KORA' }, // low islet on the Neira–Run line, in the shot-1 sightline
  { id: 'pisang', name: 'Pulau Pisang', x: -900, z: 1150, r: 150, h: 30,
    strip: null, hamlet: true, label: 'PULAU PISANG' },
];

// The three airframes the pilot can fly. Stats are multipliers on the base model.
export const AIRFRAMES = [
  { id: 'kakatua', name: 'KAKATUA K-2', role: 'STOL workhorse',
    desc: 'Short-field bush plane. Slow, thirsty for nothing, forgiving in a crosswind.',
    maxSpeed: 56, climb: 1.15, stall: 19, toughness: 1.35, fuelBurn: 0.85, turn: 1.0,
    price: 0, unlocked: true },
  { id: 'cenderawasih', name: 'CENDERAWASIH C-4', role: 'Balanced mail plane',
    desc: 'The fleet standard. Honest handling, honest range, honest bills.',
    maxSpeed: 71, climb: 1.0, stall: 23, toughness: 1.0, fuelBurn: 1.0, turn: 1.1,
    price: 0, unlocked: true },
  { id: 'elang', name: 'ELANG LAUT E-7', role: 'Fast island hopper',
    desc: 'A hot ship. Outruns the squall, but lands like it means it.',
    maxSpeed: 89, climb: 0.9, stall: 28, toughness: 0.7, fuelBurn: 1.25, turn: 1.25,
    price: 0, unlocked: true },
];

// Twelve refits. Each is a small, named, visible change to how the plane flies.
export const REFITS = [
  { id: 'squall-filter', name: 'Squall Filter', cost: 0, desc: 'Engine keeps breathing inside the squall. Heat rises 40% slower.',
    apply: (s) => { s.squallHeatRate *= 0.6; } },
  { id: 'stol-kit', name: 'STOL Kit', cost: 0, desc: 'Slats and bigger flaps. Stall speed down 3 m/s, landing roll shorter.',
    apply: (s) => { s.stall -= 3; s.landingRoll *= 0.8; } },
  { id: 'long-tank', name: 'Long-Range Tank', cost: 0, desc: '+35% fuel. The triangle route stops being a gamble.',
    apply: (s) => { s.fuelMax *= 1.35; } },
  { id: 'reinforced-gear', name: 'Reinforced Gear', cost: 0, desc: 'Gear takes a 2.5 m/s harder touchdown before it complains.',
    apply: (s) => { s.gearLimit += 2.5; } },
  { id: 'flap-extender', name: 'Flap Extender', cost: 0, desc: 'Full flap bites harder: slower, steeper, shorter final.',
    apply: (s) => { s.flapEffect *= 1.4; } },
  { id: 'avionics-shield', name: 'Avionics Shield', cost: 0, desc: 'Static and squall strikes stop blanking the panel.',
    apply: (s) => { s.avionicsShield = true; } },
  { id: 'ash-guard', name: 'Volcano Ash Guard', cost: 0, desc: 'Filters Gunung Api ash. No engine cough near the cone.',
    apply: (s) => { s.ashGuard = true; } },
  { id: 'fuel-sipper', name: 'Fuel Sipper', cost: 0, desc: 'Lean-burn carb. Burn down 15% at cruise.',
    apply: (s) => { s.fuelBurn *= 0.85; } },
  { id: 'high-lift-wing', name: 'High-Lift Wing', cost: 0, desc: 'More wing, more lift. Climb up 15%, turn a touch lazier.',
    apply: (s) => { s.climb *= 1.15; s.turn *= 0.95; } },
  { id: 'crash-cage', name: 'Crash Cage', cost: 0, desc: 'Roll cage around the cabin. A bad day bends metal, not the pilot.',
    apply: (s) => { s.toughness *= 1.2; } },
  { id: 'radio-booster', name: 'Radio Booster', cost: 0, desc: 'Heavier chatter, earlier divert warnings from the towers.',
    apply: (s) => { s.radioRange *= 1.6; } },
  { id: 'spare-prop', name: 'Spare Prop', cost: 0, desc: 'A prop in the hold. One prop strike no longer ends the sortie.',
    apply: (s) => { s.spareProp = true; } },
];

// Nine sorties: the mail career. Each names its route as rings over the sea.
export const SORTIES = [
  { id: 's1', no: 1, name: 'FIRST LIGHT', from: 'neira', to: 'run',
    cargo: '12 mail bags', rings: 3, squall: 0.0, wind: 4, timeLimit: 360,
    brief: 'Dawn mail to Pulau Run. Three rings, one easy strip. Learn the plane.',
    alt: 'neira', altName: 'Banda Neira (home)' },
  { id: 's2', no: 2, name: 'NUTMEG RUN', from: 'run', to: 'ai',
    cargo: '9 mail bags + nutmeg sacks', rings: 3, squall: 0.15, wind: 6, timeLimit: 360,
    brief: 'Run to Ai across the open sea. A squall cell is forming north of the route.',
    alt: 'neira', altName: 'Banda Neira (home)' },
  { id: 's3', no: 3, name: 'VOLCANO PASS', from: 'ai', to: 'neira',
    cargo: '7 mail bags', rings: 4, squall: 0.25, wind: 8, timeLimit: 420,
    brief: 'Thread the gap past Gunung Api. Ash drifts off the cone — keep clear or fit the guard.',
    alt: 'run', altName: 'Pulau Run (grass)' },
  { id: 's4', no: 4, name: 'SQUALL WATCH', from: 'neira', to: 'hatta',
    cargo: '14 mail bags', rings: 4, squall: 0.45, wind: 10, timeLimit: 480,
    brief: 'Long hop south to Hatta with a squall front marching across the route. Divert or push?',
    alt: 'ai', altName: 'Pulau Ai (grass)' },
  { id: 's5', no: 5, name: 'MAIL RUSH', from: 'hatta', to: 'run',
    cargo: '18 mail bags — timed', rings: 4, squall: 0.35, wind: 12, timeLimit: 300,
    brief: 'The boat leaves Run at first light. Late mail is dead mail. Fly it fast and clean.',
    alt: 'neira', altName: 'Banda Neira (home)' },
  { id: 's6', no: 6, name: 'CROSSWIND TEST', from: 'run', to: 'neira',
    cargo: '6 mail bags', rings: 3, squall: 0.2, wind: 16, timeLimit: 360,
    brief: 'A stiff crosswind over Neira strip. Crab it in, kick it straight, or go around.',
    alt: 'ai', altName: 'Pulau Ai (grass)' },
  { id: 's7', no: 7, name: 'ASH DRIFT', from: 'neira', to: 'ai',
    cargo: '11 mail bags', rings: 5, squall: 0.5, wind: 11, timeLimit: 480,
    brief: 'Ash and squall together. The direct line is closed; the long way round is the only way.',
    alt: 'hatta', altName: 'Pulau Hatta (coral)' },
  { id: 's8', no: 8, name: 'LONG HAUL', from: 'neira', to: 'hatta',
    cargo: '22 mail bags — triangle', rings: 6, squall: 0.55, wind: 13, timeLimit: 600,
    brief: 'Neira, Ai, Hatta: the whole triangle in one tank. Plan the fuel or plan the swim.',
    alt: 'ai', altName: 'Pulau Ai (grass)' },
  { id: 's9', no: 9, name: 'THE FULL ROUND', from: 'neira', to: 'run',
    cargo: '26 mail bags — every island', rings: 8, squall: 0.7, wind: 14, timeLimit: 720,
    brief: 'Every island, one dawn, squall closing the door behind you. The mail must go through.',
    alt: 'hatta', altName: 'Pulau Hatta (coral)' },
];

export const FEATS = [
  { id: 'first-mail', name: 'First Mail', desc: 'Deliver your first bag.' },
  { id: 'squall-rider', name: 'Squall Rider', desc: 'Fly through a squall and land anyway.' },
  { id: 'greased', name: 'Greased It', desc: 'Land with a touchdown under 1.2 m/s.' },
  { id: 'divert-wise', name: 'Divert Wise', desc: 'Divert to the alternate and land safe.' },
  { id: 'nine-alive', name: 'Nine Alive', desc: 'Finish all nine sorties.' },
  { id: 'no-scratch', name: 'No Scratch', desc: 'Finish a sortie with zero damage.' },
];

export function islandById(id) { return ISLANDS.find((i) => i.id === id); }
export function sortieById(id) { return SORTIES.find((s) => s.id === id); }
export function airframeById(id) { return AIRFRAMES.find((a) => a.id === id); }
