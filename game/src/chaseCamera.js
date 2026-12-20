// Chase and cockpit cameras. The camera never fights the pilot: it lags
// smoothly behind the plane, banks with it a little, and never snaps.
export function createCameraRig(THREE, camera) {
  return {
    camera,
    mode: 'chase', // 'chase' | 'cockpit'
    pos: new THREE.Vector3(0, 30, 40),
    look: new THREE.Vector3(0, 10, 0),
    shake: 0,
  };
}

export function stepCamera(rig, plane, squallF, dt, t) {
  const cam = rig.camera;
  if (rig.mode === 'cockpit') {
    // From the pilot's seat: ahead of the high wing (leading edge is
    // 1.15 m ahead of centre) and just above the fuselage, looking
    // forward over the nose — the wing and tail stay behind the camera,
    // the nose frames the bottom of the view, the route stays ahead.
    const fx = Math.cos(plane.heading);
    const fz = -Math.sin(plane.heading);
    const px = plane.x + fx * 1.6;
    const pz = plane.z + fz * 1.6;
    const py = plane.y + 1.15;
    cam.position.set(px, py, pz);
    const lx = plane.x + fx * 60 + Math.sin(plane.roll) * 8;
    const lz = plane.z + fz * 60;
    const ly = plane.y + Math.sin(-plane.pitch) * 60 + 2;
    cam.lookAt(lx, ly, lz);
    cam.rotation.z += plane.roll * 0.35;
    return;
  }
  // Chase: behind and above, easing toward the ideal spot.
  const back = 17 + plane.speed * 0.08;
  const up = 6 + plane.speed * 0.02;
  const fx = Math.cos(plane.heading);
  const fz = -Math.sin(plane.heading);
  const tx = plane.x - fx * back;
  const tz = plane.z - fz * back;
  const ty = Math.max(plane.y + up, 4);
  const k = Math.min(1, 3.4 * dt);
  rig.pos.x += (tx - rig.pos.x) * k;
  rig.pos.y += (ty - rig.pos.y) * k;
  rig.pos.z += (tz - rig.pos.z) * k;
  // Squall shake, scaled by how deep in the front the plane is.
  const f = squallF || 0;
  rig.shake = f;
  const sh = f * 0.5;
  const sx = (Math.random() - 0.5) * sh;
  const sy = (Math.random() - 0.5) * sh;
  cam.position.set(rig.pos.x + sx, rig.pos.y + sy, rig.pos.z);
  const lx = plane.x + fx * 30;
  const lz = plane.z + fz * 30;
  const ly = plane.y + Math.sin(-plane.pitch) * 18;
  rig.look.set(lx, ly, lz);
  cam.lookAt(rig.look);
  cam.rotation.z += plane.roll * 0.22;
}

export function toggleCamera(rig) {
  rig.mode = rig.mode === 'chase' ? 'cockpit' : 'chase';
  return rig.mode;
}
