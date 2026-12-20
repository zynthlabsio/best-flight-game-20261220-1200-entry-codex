// Screenshot autopilot: flies the real plane with the real physics through
// the same input the player uses. A shot may START staged (plane placed
// mid-route, heat preset) — the flight from there on is real, and the
// landing/debrief shot is a real outcome of the real physics.
import { islandById } from './config.js';

export function createAutopilot() {
  return { active: false, target: null, mode: 'route' }; // mode: route | final | land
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
    const perpX = rx - ax * along, perpZ = rz - az * along;
    const aimAlong = Math.min(along + 100, 0);
    const aimX = strip.x + ax * aimAlong - perpX * 1.5;
    const aimZ = strip.z + az * aimAlong - perpZ * 1.5;
    dx = aimX - p.x; dz = aimZ - p.z;
    dist = Math.hypot(dx, dz);
    // Glide slope to the strip, terrain-aware: the plane must clear every
    // hill on the way in, so the required altitude is the max over the
    // approach path of (ground + 10 m + glide * distance ahead). That
    // profile clears the hill at the strip corridor's edge and joins the
    // glide smoothly instead of diving when a floor drops away.
    wantAlt = Math.max(4, 3 + Math.max(0, -along) * 0.09);
    if (G.groundAhead) {
      const s = 0.09;
      let need = wantAlt;
      for (let d = 0; d <= Math.min(300, -along); d += 60) {
        const gx = strip.x + ax * (along + d);
        const gz = strip.z + az * (along + d);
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
  // Flare only in the last metres and only while actually sinking fast:
  // flaring at 7 m floats the plane 50 m past the strip, it turns back
  // and touches down off the edge. At 4 m there is no time to float.
  const onShortFinal = (G.autopilot.mode === 'land' && G._along !== undefined && G._along > -40 && p.y < 4 && p.vs < -2);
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
