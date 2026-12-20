// Squall weather as a system: a front that marches across the route.
// Inside it visibility collapses, the engine heats, turbulence shakes the
// plane — and the pilot must choose: press on, or divert.
import { makeNoise1D } from './rng.js';
import { groundHeightAt } from './terrain.js';

export function createWeather(sortie) {
  const strength = sortie.squall; // 0..0.7
  return {
    strength,
    // the front starts west of the route and marches east over the sortie
    frontX: -1900 - strength * 400,
    frontSpeed: 14 + strength * 38, // m/s across the map
    frontWidth: 420,
    windX: 2 + sortie.wind * 0.55,
    windZ: -1 - sortie.wind * 0.3,
    windBase: sortie.wind,
    noise: makeNoise1D(4242),
    time: 0,
    groundHeight: groundHeightAt,
  };
}

export function stepWeather(weather, dt) {
  weather.time += dt;
  weather.frontX += weather.frontSpeed * dt;
  if (weather.frontX > 2400) weather.frontX = -2400; // loops for long sorties
}

// 0 = clear air, 1 = deep inside the squall core.
export function squallFactor(weather, x, z, y) {
  const d = Math.abs(x - weather.frontX) / (weather.frontWidth / 2);
  if (d >= 1) return 0;
  const core = Math.cos(d * Math.PI * 0.5);
  const heightFade = y > 420 ? Math.max(0, 1 - (y - 420) / 260) : 1;
  return Math.min(1, core * weather.strength * 1.6 * heightFade);
}

export function gust(weather, x, z, y) {
  const f = squallFactor(weather, x, z, y);
  const t = weather.time;
  const n = weather.noise;
  const turb = f * 9 + 0.4;
  return {
    x: n(t * 0.7 + x * 0.01) * turb * 0.6,
    y: n(t * 0.9 + z * 0.01) * turb * 0.5 - f * 1.4,
    z: n(t * 0.6 + x * 0.013) * turb * 0.6,
    factor: f,
  };
}

// Visibility in metres for the fog / HUD, from the squall at the plane.
export function visibilityAt(weather, plane) {
  const f = squallFactor(weather, plane.x, plane.z, plane.y);
  return Math.round(3400 - f * 2900);
}

// Engine heat 0..100. Rises in the squall, cools in clear air.
export function stepEngineHeat(heat, plane, weather, stats, dt) {
  const f = squallFactor(weather, plane.x, plane.z, plane.y);
  const rate = (plane.throttle * 6 - 4) * (1 + f * 3.2 * stats.squallHeatRate);
  let h = heat + rate * dt;
  if (f <= 0.02) h -= 5 * dt;
  return Math.max(0, Math.min(100, h));
}

// Flame-out chance per second once heat is past 85.
export function flameoutRisk(heat, stats) {
  if (heat < 85) return 0;
  return (heat - 85) / 15 * 0.02;
}
