// Six-part damage: engine, wings, flaps, gear, fuselage, avionics.
// Damage is never silent: each part bends the flight model a little, and
// the panel shows it all the time.
export const DAMAGE_PARTS = ['engine', 'wings', 'flaps', 'gear', 'fuselage', 'avionics'];

export function createDamage() {
  const parts = {};
  for (const p of DAMAGE_PARTS) parts[p] = 0;
  return { parts, events: [] };
}

export function addDamage(damage, part, amount, cause, t) {
  const before = damage.parts[part];
  damage.parts[part] = Math.min(100, before + amount);
  damage.events.push({ t, part, amount: Math.round(amount), cause });
  return damage.parts[part];
}

export function worstDamage(damage) {
  return Math.max(...Object.values(damage.parts));
}

export function totalDamage(damage) {
  return Object.values(damage.parts).reduce((a, b) => a + b, 0);
}

// How damage bends the plane. Called by the flight loop.
export function damageEffects(damage) {
  const p = damage.parts;
  return {
    maxSpeedMul: 1 - p.wings * 0.003 - p.fuselage * 0.002,
    climbMul: 1 - p.engine * 0.006 - p.wings * 0.003,
    rollBias: (p.wings > 40 ? (p.wings - 40) * 0.004 : 0), // pulls to one side
    stallAdd: p.wings * 0.03 + p.flaps * 0.04,
    avionicsOut: p.avionics >= 80,   // panel blanks, fly by feel
    gearJam: p.gear >= 70,           // gear will not come down
    engineCough: p.engine >= 50,     // thrust stutters
  };
}

// Damage from a touchdown: vertical speed and centreline offset decide it.
export function landingDamage(vs, centerOffset, gearDown, stats) {
  const hits = [];
  if (Math.abs(vs) > stats.gearLimit) {
    hits.push(['gear', (Math.abs(vs) - stats.gearLimit) * 14, 'hard touchdown']);
    hits.push(['fuselage', (Math.abs(vs) - stats.gearLimit) * 8, 'hard touchdown']);
  }
  if (Math.abs(vs) > stats.gearLimit + 3) {
    hits.push(['wings', (Math.abs(vs) - stats.gearLimit - 3) * 10, 'wing strike']);
  }
  if (!gearDown && Math.abs(vs) > 0.5) {
    hits.push(['fuselage', 35, 'belly landing — gear up']);
    hits.push(['engine', 12, 'belly landing — gear up']);
  }
  if (Math.abs(centerOffset) > 14) {
    hits.push(['gear', 10, 'off-centreline, ran the edge']);
  }
  return hits;
}

// Damage from the squall and the volcano.
export function squallDamagePerSecond(squallF, stats) {
  if (squallF < 0.3) return [];
  const rate = (squallF - 0.3) * 2.2;
  const out = [['engine', rate * 0.7, 'squall ingestion']];
  if (squallF > 0.6) out.push(['avionics', rate * 0.5, 'static discharge']);
  return out;
}
