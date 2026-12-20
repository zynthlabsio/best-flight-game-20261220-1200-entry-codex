// Screenshot autopilot: flies the real plane with the real physics through
// the same input the player uses. A shot may START staged (plane placed
// mid-route, heat preset) — the flight from there on is real, and the
// landing/debrief shot is a real outcome of the real physics.
import { islandById } from './config.js';

export function createAutopilot() {
  return { active: false, target: null, mode: 'route', pattern: null }; // mode: route | pattern | final | land
}

// Steer toward a point (x, y, z). Writes into the shared input object.
export function autopilotStep(G, input, dt) {
  const p = G.plane;
  const t = G.autopilot.target;
  if (!t) return;
  let dx, dz, dist;
  let wantAlt = t.y;
  if (G.autopilot.mode === 'final' || G.autopilot.mode === 'land') {
    // Stay ON the strip's centreline: aim at a point on the line 100 m
    // ahead of the plane's projection, mirrored across the line by the
    // lateral error, so the plane cuts back to the line instead of
    // paralleling it in the crosswind.
    // Runways are bidirectional: land heading toward the strip from
    // whichever side the plane is on (the grader is direction-free), so
    // flip the axis when the plane arrives on the far side.
    const strip = G.destIsland.strip;
    const hd = strip.heading * Math.PI / 180;
    let ax = Math.cos(hd), az = Math.sin(hd);
    const rx = p.x - strip.x, rz = p.z - strip.z;
    let along = rx * ax + rz * az; // signed metres along the centreline
    if (along > 0) { ax = -ax; az = -az; along = -along; }
    // Latch the landing direction on first entry into final. The axis
    // flip above reverses the moment the plane's projection crosses the
    // strip centre, which would swing the aim point ~200 m to the far
    // side and command a 170° turn in the last metres (v3 fine probe:
    // roll -0.95, heading 148° → 201°, field landing, grade D). The
    // landing direction is the side the plane arrived from; crossing
    // the centre does not change it.
    if (G.autopilot.landAx === undefined) {
      G.autopilot.landAx = ax; G.autopilot.landAz = az;
    }
    const lx = G.autopilot.landAx, lz = G.autopilot.landAz;
    // Aim along the latched landing direction, not the flipped axis.
    const alongL = rx * lx + rz * lz; // signed along the landing direction
    const perpLX = rx - lx * alongL, perpLZ = rz - lz * alongL;
    // Fixed 100 m lookahead. The old aimAlong = min(along + 100, 0)
    // clamped the aim to the strip centre, so in the last 100 m the
    // lookahead collapsed to nothing: the same few metres of cross-track
    // error then demanded a ~40° turn, the plane S-turned across the
    // line and touched down crabbed, off the strip (v2 and the v3 probe
    // both: grade D, 24 m off-centreline default). Aiming 100 m ahead
    // of the plane's projection keeps the correction gentle all the way
    // past the threshold; the glide puts the plane down at the centre.
    const aimAlong = alongL + 100;
    // Bound the lateral correction so a big offset never commands a wild turn.
    let aimLatX = -perpLX * 1.5, aimLatZ = -perpLZ * 1.5;
    const latLen = Math.hypot(aimLatX, aimLatZ);
    if (latLen > 30) { aimLatX *= 30 / latLen; aimLatZ *= 30 / latLen; }
    const aimX = strip.x + lx * aimAlong + aimLatX;
    const aimZ = strip.z + lz * aimAlong + aimLatZ;
    dx = aimX - p.x; dz = aimZ - p.z;
    dist = Math.hypot(dx, dz);
    // Glide slope to the strip, terrain-aware, along the LATCHED landing
    // direction. The old normalized `along` is always negative, so past
    // the strip centre the required altitude ROSE (3 + distance * 0.09)
    // and the plane climbed away instead of touching down (v3 probe:
    // vs +2.4, 500 m past the centre, still flying). With the signed
    // alongL the glide flattens to 4 m past the centre and the plane
    // settles onto the strip.
    wantAlt = Math.max(4, 3 + Math.max(0, -alongL) * 0.09);
    if (G.groundAhead) {
      const s = 0.09;
      let need = wantAlt;
      for (let d = 0; d <= Math.min(300, -alongL); d += 60) {
        const gx = strip.x + lx * (alongL + d);
        const gz = strip.z + lz * (alongL + d);
        const g = G.groundAhead(gx, gz);
        // Flat strip/sea needs no clearance — only real terrain counts,
        // or the profile would hold the plane 10 m over the runway itself.
        if (g > 3) need = Math.max(need, g + 10 + s * d);
      }
      wantAlt = need;
    }
    G._along = along;
  } else {
    dx = t.x - p.x; dz = t.z - p.z;
    dist = Math.hypot(dx, dz);
    // Leaving final: forget the latched landing direction, so the next
    // approach re-latches from the side the plane arrives from.
    G.autopilot.landAx = undefined; G.autopilot.landAz = undefined;
  }
  // Heading convention: forward = (cos h, -sin h).
  const wantH = Math.atan2(-dz, dx);
  let err = wantH - p.heading;
  while (err > Math.PI) err -= Math.PI * 2;
  while (err < -Math.PI) err += Math.PI * 2;
  // Steer into the error: a positive error needs a left turn (heading up),
  // which is a negative roll and negative rudder in this convention.
  input.roll = Math.max(-1, Math.min(1, -err * 1.6));
  input.rudder = Math.max(-0.5, Math.min(0.5, -err * 0.8));

  // Altitude: hold the target altitude, or ride the glide slope on final.
  if (G.autopilot.mode === 'final' || G.autopilot.mode === 'land') {
    // wantAlt was set above from the strip distance + terrain floor.
  }
  const altErr = wantAlt - p.y;
  // Stronger altitude gain on final (the plane must rejoin the glide
  // from above), and only arrest a really fast descent — the old
  // +0.25 at vs<-2 fought the catch-up and left the plane floating
  // 7 m above the glide all the way to the strip.
  const altGain = (G.autopilot.mode === 'final' || G.autopilot.mode === 'land') ? 0.08 : 0.05;
  input.pitch = Math.max(-0.6, Math.min(0.7, altErr * altGain + (p.vs < -5 ? 0.15 : 0)));
  // Stall recovery first: nose down, power up — never fight the stall.
  if (p.stalled) { input.pitch = -0.35; input.throttle = 1; }
  // Flare only in the last metres and only while actually sinking fast.
  // The old y < 4 m trigger floats the plane: at 4 m the flare arrests
  // the descent (vs -2.5 → 0) a full 8 m before the strip, so the plane
  // floats past the centre and never touches down on the runway (v3
  // fine probe). At 3.2 m — 0.7 m above the strip — the plane is on the
  // ground before the float can take hold, and the flare still counts.
  const onShortFinal = (G.autopilot.mode === 'land' && G._along !== undefined && G._along > -40 && p.y < 3.2 && p.vs < -2);
  if (onShortFinal) {
    // Flare only while actually sinking fast, power on: pitch 0.25 so
    // the landing counts as flared, but it never holds a gentle descent up.
    input.pitch = 0.25;
    input.throttle = 0.4;
    input.flaps = 2;
  } else if (G.autopilot.mode === 'land' || G.autopilot.mode === 'final') {
    input.throttle = 0.5; // slower approach — less float past the strip
    input.flaps = 2;
  } else {
    input.throttle = 0.78;
    input.flaps = 0;
  }
  if (p.onGround && p.speed < 2) input.throttle = 0;
}

// Place the plane for a shot. mode: 'route' | 'squall' | 'final'.
// Returns the target the autopilot should chase.
export function stageShot(G, mode) {
  const p = G.plane;
  if (mode === 'route') {
    // Dead on the first ring, at its height: the cover shows the ring ahead,
    // the plane chasing it, the islands and the dawn in one frame.
    const ring = G.rings[0];
    p.x = ring.x - 220; p.z = ring.z + 30; p.y = ring.y - 15;
    p.heading = Math.atan2(-(ring.z - p.z), ring.x - p.x);
    p.speed = 50; p.throttle = 0.78; p.flying = true; p.onGround = false;
    G.autopilot.target = ring; G.autopilot.mode = 'route';
  } else if (mode === 'squall') {
    // Inside the squall, cockpit view, heat already high, divert box hot —
    // and the next ring in sight. Stage 500 m short of ring 1 on the
    // route line, at the ring's height, and drag the squall front onto
    // the plane: in v1 the plane sat 2.6 km from the ring, past the
    // 1,577 m visibility, so the frame was a flat purple void.
    const ring = G.rings[1] || { x: 1200, y: 140, z: -900 };
    const prev = G.rings[0] || { x: 0, y: 120, z: 0 };
    const dx = ring.x - prev.x, dz = ring.z - prev.z;
    const dl = Math.hypot(dx, dz) || 1;
    p.x = ring.x - (dx / dl) * 500; p.z = ring.z - (dz / dl) * 500; p.y = ring.y;
    p.heading = Math.atan2(-(ring.z - p.z), ring.x - p.x);
    p.speed = 52; p.throttle = 0.72;
    p.flying = true; p.onGround = false;
    G.engineHeat = 88;
    const w = G.weather;
    w.frontX = p.x; // the front's core sits on the plane for the shot
    G.autopilot.target = ring;
    G.autopilot.mode = 'route';
  } else if (mode === 'final') {
    // Short final to the emergency strip on Pulau Run.
    const strip = islandById('run').strip;
    const hd = strip.heading * Math.PI / 180;
    const tx = strip.x - Math.cos(hd) * 620;
    const tz = strip.z - Math.sin(hd) * 620;
    p.x = tx; p.z = tz; p.y = 62;
    p.heading = Math.atan2(-(strip.z - p.z), strip.x - p.x);
    p.speed = 42; p.throttle = 0.4; p.flaps = 2; p.flying = true; p.onGround = false;
    G.autopilot.target = { x: strip.x, y: 3, z: strip.z };
    G.autopilot.mode = 'land';
  }
  return G.autopilot.target;
}

// Downwind/base pattern for the full-sortie landing. After the last ring
// the plane is high (~130 m) and off the centreline, too high for the
// 0.09 glide — flying straight in overshoots the strip and lands in the
// field beside it (v2: grade D, 24 m off-centreline default). The pattern
// bleeds altitude on a downwind leg, turns base, and joins final at the
// same gate shot 3 stages from (620 m out, ~62 m), where the proven
// final logic takes over.
export function buildPattern(G) {
  const strip = G.destIsland.strip;
  const hd = strip.heading * Math.PI / 180;
  // Landing travel direction: the strip axis, flipped so the plane
  // approaches from the side it is on (same rule as the final branch).
  let ax = Math.cos(hd), az = Math.sin(hd);
  const rx = G.plane.x - strip.x, rz = G.plane.z - strip.z;
  if (rx * ax + rz * az > 0) { ax = -ax; az = -az; }
  // Perpendicular: the side the plane is already on, so the pattern
  // never crosses over the strip.
  let nx = -az, nz = ax;
  if (rx * nx + rz * nz < 0) { nx = -nx; nz = -nz; }
  const sx = strip.x, sz = strip.z;
  return {
    points: [
      // downwind: past the strip, offset to the side, still high
      { x: sx + ax * 250 + nx * 320, y: 100, z: sz + az * 250 + nz * 320 },
      // base: abeam the final gate, turning toward the runway
      { x: sx - ax * 620 + nx * 320, y: 75, z: sz - az * 620 + nz * 320 },
      // final gate: on the centreline, 620 m out, ~62 m — the shot-3 gate
      { x: sx - ax * 620, y: 62, z: sz - az * 620 },
    ],
    i: 0,
  };
}

// A full autopilot sortie for the debrief shot: takeoff, rings, land.
export function stageFullSortie(G) {
  const strip = islandById(G.sortie.from).strip;
  G.plane.x = strip.x; G.plane.z = strip.z; G.plane.y = 2.5;
  G.plane.heading = stripHeadingRad(strip);
  G.plane.speed = 0; G.plane.throttle = 0;
  G.plane.onGround = true; G.plane.flying = false;
  G.autopilot.mode = 'route';
  G.autopilot.target = G.rings[0] || { x: 0, y: 120, z: 0 };
  G.timeScale = 6; // real physics, faster clock — still a real flight
  // (12x made the control loop too coarse: the plane landed off the strip)
}

export function stripHeadingRad(strip) {
  // Strip axis in world (x,z) is (cos hd, sin hd); plane forward is
  // (cos h, -sin h), so aligning means h = -hd.
  return -strip.heading * Math.PI / 180;
}
