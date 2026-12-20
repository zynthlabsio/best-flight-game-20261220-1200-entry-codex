// The flight model: pitch, roll, throttle, stall, crosswind, turbulence.
// Arcade-realistic: the plane answers at every speed, stalls honestly, and
// the squall pushes it around. Position is metres, heading is radians.
import { WORLD } from './config.js';

export function createPlane(airframe, stats) {
  return {
    airframe: airframe.id,
    x: 0, y: 0, z: 0,            // y = altitude above sea level
    heading: 0,                  // radians, 0 = east, + = left turn
    pitch: 0,                    // radians, + = nose up
    roll: 0,                     // radians, + = bank right
    speed: 0,                    // m/s forward
    vs: 0,                       // vertical speed m/s
    throttle: 0,
    flaps: 0,
    gearDown: true,
    flying: false,
    stalled: false,
    onGround: true,
    groundSpeed: 0,
    stats,                       // resolved airframe + refit stats
    propAngle: 0,
    turnRate: 0,
  };
}

// Resolve an airframe + chosen refits into the numbers the model uses.
export function resolveStats(airframe, refitIds, refitDefs) {
  const s = {
    maxSpeed: airframe.maxSpeed, climb: airframe.climb, stall: airframe.stall,
    toughness: airframe.toughness, fuelBurn: airframe.fuelBurn, turn: airframe.turn,
    fuelMax: 100, squallHeatRate: 1, landingRoll: 1, gearLimit: 3.2,
    flapEffect: 1, avionicsShield: false, ashGuard: false, spareProp: false,
    radioRange: 1,
  };
  for (const id of refitIds) {
    const def = refitDefs.find((r) => r.id === id);
    if (def) def.apply(s);
  }
  return s;
}

export function stepFlight(plane, input, weather, dt) {
  const s = plane.stats;
  plane.throttle = input.throttle;
  plane.flaps = input.flaps;
  plane.gearDown = input.gearDown;

  // --- thrust and drag ---
  const maxSpeed = s.maxSpeed * (1 + 0.12 * plane.throttle);
  const accel = (plane.throttle * 14 - plane.speed * 0.16 - (plane.flaps ? plane.flaps * 1.2 : 0)) * s.climb;
  plane.speed = Math.max(0, plane.speed + accel * dt);
  if (plane.speed > maxSpeed) plane.speed = maxSpeed;

  // --- stall ---
  const stallSpeed = s.stall - plane.flaps * 2 * s.flapEffect;
  plane.stalled = plane.flying && plane.speed < stallSpeed;
  if (plane.stalled) {
    plane.pitch -= 0.35 * dt; // nose drops on its own
    plane.vs -= 6 * dt;
  }

  // --- pitch / roll from the stick, with authority that fades at low speed ---
  const authority = Math.min(1, plane.speed / 30 + 0.25);
  const targetPitch = input.pitch * 0.42 * authority;
  const targetRoll = input.roll * 0.95 * authority;
  plane.pitch += (targetPitch - plane.pitch) * Math.min(1, 2.2 * dt);
  plane.roll += (targetRoll - plane.roll) * Math.min(1, 2.6 * dt);
  plane.pitch = Math.max(-0.6, Math.min(0.6, plane.pitch));
  plane.roll = Math.max(-1.1, Math.min(1.1, plane.roll));

  // --- turn: banked lift turns the plane; rudder helps a little ---
  // (roll right / D = turn right = heading decreases in this convention)
  const turnRate = -Math.sin(plane.roll) * 0.55 * s.turn * (plane.speed / 40 + 0.4)
    - input.rudder * 0.12 * authority;
  plane.turnRate = turnRate;
  plane.heading += turnRate * dt;

  // --- vertical speed from pitch and power ---
  const climbPower = Math.sin(plane.pitch) * plane.speed * s.climb;
  const sink = plane.stalled ? -4 : (plane.flying ? -1.2 : 0);
  // Rotation: on the ground, pulling back past rotation speed lifts the nose
  // off the strip, and the wing takes over from there.
  const rotating = plane.onGround && plane.speed > stallSpeed && plane.pitch > 0.12;
  const targetVs = plane.flying ? climbPower + sink - (plane.flaps ? 0.6 : 0)
    : rotating ? climbPower * 0.6 : 0;
  plane.vs += (targetVs - plane.vs) * Math.min(1, 1.6 * dt);

  // --- wind: steady crosswind plus squall gusts and turbulence ---
  const gust = weather.gust(plane.x, plane.z, plane.y);
  const windX = weather.windX + gust.x;
  const windZ = weather.windZ + gust.z;
  const windY = gust.y;

  // --- integrate ---
  const fx = Math.cos(plane.heading);
  const fz = -Math.sin(plane.heading);
  plane.x += (fx * plane.speed + windX) * dt;
  plane.z += (fz * plane.speed + windZ) * dt;
  plane.y += (plane.vs + windY) * dt;

  // --- ground ---
  const ground = weather.groundHeight(plane.x, plane.z);
  if (plane.y <= ground) {
    plane.y = ground;
    plane.onGround = true;
    plane.vs = 0;
    if (plane.speed > 2) {
      // rolling: friction + brake
      plane.speed = Math.max(0, plane.speed - (input.brake ? 9 : 1.6) * s.landingRoll * dt);
      plane.groundSpeed = plane.speed;
    } else {
      plane.speed = 0;
      plane.groundSpeed = 0;
    }
    if (plane.flying && plane.speed < stallSpeed * 0.6) plane.flying = false;
  } else {
    plane.onGround = false;
    if (!plane.flying && plane.speed > stallSpeed + 4 && plane.y > ground + 1) plane.flying = true;
  }
  if (plane.y > WORLD.maxAltitude) { plane.y = WORLD.maxAltitude; plane.vs = Math.min(0, plane.vs); }

  plane.propAngle += (2 + plane.throttle * 28 + plane.speed * 0.2) * dt;
  return plane;
}

// Heading in degrees, 0-359, for the HUD compass.
export function headingDeg(plane) {
  let d = (-plane.heading * 180) / Math.PI;
  d = ((d % 360) + 360) % 360;
  return Math.round(d);
}

export function distanceTo(plane, x, z) {
  return Math.hypot(x - plane.x, z - plane.z);
}
