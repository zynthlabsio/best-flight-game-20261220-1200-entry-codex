// Route rings: glowing gates the pilot flies through on the way to the
// destination strip. Each ring passed is mail progress; the last ring sits
// on final approach.
import { islandById } from './config.js';

export function buildRings(THREE, scene, sortie) {
  const from = islandById(sortie.from);
  const to = islandById(sortie.to);
  const group = new THREE.Group();
  const rings = [];
  const n = sortie.rings;
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / (n + 1);
    // route bends around Gunung Api on the volcano sorties
    let x = from.x + (to.x - from.x) * t;
    let z = from.z + (to.z - from.z) * t;
    if (sortie.id === 's3' || sortie.id === 's7') {
      const bend = Math.sin(t * Math.PI) * 320;
      x += bend * 0.4; z -= bend * 0.6;
    }
    const y = 95 + Math.sin(t * Math.PI) * 45;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(55, 3, 10, 40),
      new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.95 })
    );
    ring.position.set(x, y, z);
    // Face the ring at the pilot: its plane stands across the route, so the
    // pilot flies through the hole, not past a flat disc.
    const prevX = i === 0 ? from.x : rings[i - 1].x;
    const prevZ = i === 0 ? from.z : rings[i - 1].z;
    ring.rotation.y = Math.atan2(x - prevX, z - prevZ);
    group.add(ring);
    // a small beacon light under each ring
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(4, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff8a1a }));
    beacon.position.set(x, y - 52, z);
    group.add(beacon);
    rings.push({ x, y, z, passed: false, mesh: ring, beacon });
  }
  scene.add(group);
  return { group, rings };
}

// Check the plane against the next unpassed ring.
export function checkRings(rings, plane) {
  const next = rings.find((r) => !r.passed);
  if (!next) return null;
  const d = Math.hypot(plane.x - next.x, plane.y - next.y, plane.z - next.z);
  if (d < 62) {
    next.passed = true;
    next.mesh.material.color.set(0x7dff8a);
    next.mesh.material.opacity = 0.35;
    return next;
  }
  return null;
}

export function nextRing(rings) { return rings.find((r) => !r.passed) || null; }
export function ringsPassed(rings) { return rings.filter((r) => r.passed).length; }

export function pulseRings(rings, t) {
  for (const r of rings) {
    if (r.passed) continue;
    const s = 1 + Math.sin(t * 3 + r.x) * 0.05;
    r.mesh.scale.set(s, s, s);
    r.beacon.position.y = r.y - 52 + Math.sin(t * 2) * 4;
  }
}
