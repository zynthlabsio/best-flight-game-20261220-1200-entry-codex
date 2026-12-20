// Particles: volcano smoke, squall rain, sea spray, crash smoke.
// One THREE.Points pool per effect, recycled every frame.
import { mulberry32, range } from './rng.js';

export function createParticles(THREE, scene, count, color, size) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const life = new Float32Array(count);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color, size, transparent: true, opacity: 0.75,
    depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  return { points, pos, vel, life, count, head: 0 };
}

export function spawn(pool, x, y, z, vx, vy, vz, lifeSec) {
  const i = pool.head;
  pool.head = (pool.head + 1) % pool.count;
  pool.pos[i * 3] = x; pool.pos[i * 3 + 1] = y; pool.pos[i * 3 + 2] = z;
  pool.vel[i * 3] = vx; pool.vel[i * 3 + 1] = vy; pool.vel[i * 3 + 2] = vz;
  pool.life[i] = lifeSec;
}

export function stepParticles(pool, dt) {
  for (let i = 0; i < pool.count; i++) {
    if (pool.life[i] <= 0) { pool.pos[i * 3 + 1] = -9999; continue; }
    pool.life[i] -= dt;
    pool.pos[i * 3] += pool.vel[i * 3] * dt;
    pool.pos[i * 3 + 1] += pool.vel[i * 3 + 1] * dt;
    pool.pos[i * 3 + 2] += pool.vel[i * 3 + 2] * dt;
  }
  pool.points.geometry.attributes.position.needsUpdate = true;
}

// Volcano smoke: grey puffs rising off the crater, drifting east.
export function volcanoSmoke(pool, volcano, t, dt) {
  const rng = mulberry32(Math.floor(t * 4) + 7);
  for (let i = 0; i < 2; i++) {
    spawn(pool,
      volcano.x + range(rng, -14, 14), volcano.h + 6, volcano.z + range(rng, -14, 14),
      range(rng, 6, 14), range(rng, 14, 26), range(rng, -4, 4),
      range(rng, 3, 6));
  }
  stepParticles(pool, dt);
}

// Rain inside the squall, streaking past the plane.
export function squallRain(pool, plane, squallF, dt) {
  if (squallF < 0.05) { stepParticles(pool, dt); return; }
  const n = Math.floor(squallF * 14);
  const rng = mulberry32(Math.floor(performance.now() / 50) + 3);
  for (let i = 0; i < n; i++) {
    spawn(pool,
      plane.x + range(rng, -60, 60), plane.y + range(rng, 10, 60), plane.z + range(rng, -60, 60),
      range(rng, -4, 4), range(rng, -70, -45), range(rng, -4, 4),
      range(rng, 0.6, 1.1));
  }
  stepParticles(pool, dt);
}

// Crash smoke: a dark column marking where the sortie ended.
export function crashSmoke(pool, x, y, z, dt) {
  const rng = mulberry32(Math.floor(performance.now() / 120) + 11);
  for (let i = 0; i < 3; i++) {
    spawn(pool,
      x + range(rng, -3, 3), y + range(rng, 0, 4), z + range(rng, -3, 3),
      range(rng, -1, 1), range(rng, 10, 20), range(rng, -1, 1),
      range(rng, 2, 4));
  }
  stepParticles(pool, dt);
}
