// The fuel planner: burn by throttle, range left, reserves, and the honest
// maths of whether the destination — or the alternate — is reachable.
export function createFuel(stats) {
  return { level: stats.fuelMax, max: stats.fuelMax, burnRate: stats.fuelBurn };
}

export function stepFuel(fuel, plane, dt) {
  // Burn rises steeply with throttle; idling on the ground sips.
  // Scaled so a full tank lasts a whole sortie (~600 s at cruise) and the
  // long triangle still needs the Long-Range Tank or a fuel stop.
  const burn = (0.55 + plane.throttle * 2.4) * fuel.burnRate * 0.07 * dt;
  fuel.level = Math.max(0, fuel.level - burn * (plane.flying ? 1 : 0.35));
  return fuel.level;
}

// Nautical miles of range left at current speed and burn.
export function rangeNm(fuel, plane) {
  const burnPerSec = (0.55 + plane.throttle * 2.4) * fuel.burnRate * 0.07;
  if (burnPerSec <= 0 || plane.speed < 5) return 0;
  const seconds = fuel.level / burnPerSec;
  return Math.round((plane.speed * seconds) / 1852);
}

// Can the plane reach a point (x,z) on the fuel it has? Returns margin in %.
export function reachMargin(fuel, plane, x, z) {
  const dist = Math.hypot(x - plane.x, z - plane.z);
  const burnPerSec = (0.55 + Math.max(plane.throttle, 0.55) * 2.4) * fuel.burnRate * 0.07;
  const speed = Math.max(plane.speed, 40);
  const need = (dist / speed) * burnPerSec;
  if (need <= 0) return 100;
  return Math.round((1 - need / Math.max(1, fuel.level)) * 100);
}

// The divert call, as a number: 0 = pressing on is safe, 1 = it is not.
export function divertRisk(G) {
  const heatRisk = Math.max(0, (G.engineHeat - 70) / 30);
  const fuelRisk = G.fuel < 25 ? (25 - G.fuel) / 25 : 0;
  const squallRisk = G.squallF * 0.55;
  const damageRisk = Math.max(0, (G.worstDamage - 50) / 50) * 0.5;
  const r = heatRisk * 0.35 + fuelRisk * 0.3 + squallRisk * 0.25 + damageRisk * 0.1;
  return Math.max(0, Math.min(1, r));
}
