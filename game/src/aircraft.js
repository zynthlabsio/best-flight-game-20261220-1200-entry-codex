// The mail plane, built from primitives so it reads as a built aircraft:
// fuselage, high wing with struts, tail, tundra gear, spinning prop, mail
// pods under the wings. One THREE.Group, owned by the scene.
import { PALETTE } from './config.js';

export function buildAircraft(THREE, airframeId) {
  const group = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: PALETTE.planeRed, roughness: 0.55, metalness: 0.25 });
  const cream = new THREE.MeshStandardMaterial({ color: PALETTE.planeCream, roughness: 0.6, metalness: 0.1 });
  const teal = new THREE.MeshStandardMaterial({ color: PALETTE.planeTeal, roughness: 0.5, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22201c, roughness: 0.8, metalness: 0.2 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd4e0, roughness: 0.15, metalness: 0.6 });

  // Fuselage: a tapered cylinder along -Z (nose at -Z), plus a rounded nose.
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 5.6, 12), red);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.set(0, 0, 0.4);
  group.add(fuselage);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), red);
  nose.scale.set(1, 1, 0.9);
  nose.position.set(0, 0, -2.4);
  group.add(nose);
  // Belly stripe and tail cone
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.18, 4.6), cream);
  stripe.position.set(0, -0.28, 0.5);
  group.add(stripe);
  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.12, 2.2, 10), red);
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.set(0, 0.25, 4.2);
  group.add(tailCone);

  // High wing with slight dihedral, plus struts down to the fuselage.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.16, 1.9), cream);
  wing.position.set(0, 0.95, -0.2);
  wing.rotation.z = 0.03;
  group.add(wing);
  const wingTipL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 1.9), teal);
  wingTipL.position.set(-5.6, 1.12, -0.2);
  group.add(wingTipL);
  const wingTipR = wingTipL.clone();
  wingTipR.position.x = 5.6;
  group.add(wingTipR);
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), dark);
    strut.position.set(side * 2.1, 0.35, -0.2);
    strut.rotation.z = side * 0.5;
    group.add(strut);
  }

  // Tail: horizontal stabiliser + vertical fin with the mail-star roundel.
  const stab = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 1.1), cream);
  stab.position.set(0, 0.5, 5.0);
  group.add(stab);
  for (const side of [-1, 1]) {
    const stabTip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 1.1), teal);
    stabTip.position.set(side * 1.75, 0.5, 5.0);
    group.add(stabTip);
  }
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 1.2), teal);
  fin.position.set(0, 1.1, 5.0);
  fin.rotation.x = -0.25;
  group.add(fin);
  // Mail-star roundel on both sides of the fin: cream disc, red star dot.
  const roundelMat = new THREE.MeshBasicMaterial({ color: 0xf2e6c9 });
  const roundelDot = new THREE.MeshBasicMaterial({ color: 0xc23b2a });
  for (const side of [-1, 1]) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), roundelMat);
    disc.position.set(side * 0.07, 1.15, 5.0);
    disc.rotation.y = side * Math.PI / 2;
    disc.rotation.x = -0.25;
    group.add(disc);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), roundelDot);
    dot.position.set(side * 0.075, 1.15, 5.0);
    dot.rotation.y = side * Math.PI / 2;
    dot.rotation.x = -0.25;
    group.add(dot);
  }
  // Teal cheatline along each fuselage side, over the red — angled a
  // touch so it hugs the fuselage taper (narrow nose, wide tail).
  for (const side of [-1, 1]) {
    const cheat = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 4.4), teal);
    cheat.position.set(side * 0.7, 0.15, 0.4);
    cheat.rotation.y = side * 0.068;
    group.add(cheat);
  }
  // Roof antenna, exhaust stubs, tail position light.
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5), dark);
  antenna.position.set(0, 1.25, -0.6);
  antenna.rotation.x = 0.35;
  group.add(antenna);
  for (const side of [-1, 1]) {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.5, 6), dark);
    exhaust.rotation.z = Math.PI / 2;
    exhaust.position.set(side * 0.8, -0.25, -2.2);
    group.add(exhaust);
  }
  const tailLight = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xfff2c8 }));
  tailLight.position.set(0, 0.25, 5.35);
  group.add(tailLight);
  // Wingtip navigation lights: red port, green starboard.
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff2a1a }));
  navL.position.set(-5.85, 1.05, -0.2);
  group.add(navL);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x2aff5a }));
  navR.position.set(5.85, 1.05, -0.2);
  group.add(navR);
  // Wing-root fairings so the wing meets the fuselage like a built plane.
  for (const side of [-1, 1]) {
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 2.0), red);
    fairing.position.set(side * 0.95, 0.85, -0.2);
    group.add(fairing);
  }

  // Windscreen + side windows.
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 0.1), glass);
  screen.position.set(0, 0.55, -1.55);
  screen.rotation.x = -0.5;
  group.add(screen);

  // Prop: spinner + two blades, spun by the flight model.
  const prop = new THREE.Group();
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 10), dark);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.set(0, 0, -3.15);
  prop.add(spinner);
  for (const a of [0, Math.PI]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.08), dark);
    blade.position.set(0, 0, -3.0);
    blade.rotation.z = a;
    blade.rotation.y = 0.35;
    prop.add(blade);
  }
  prop.position.set(0, 0, 0);
  group.add(prop);

  // Tundra gear: two big wheels + tail wheel.
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), dark);
    leg.position.set(side * 0.95, -0.9, -0.6);
    leg.rotation.z = side * 0.35;
    group.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 12), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 1.15, -1.45, -0.6);
    group.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10), dark);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, -0.55, 4.6);
  group.add(tailWheel);

  // Mail pods under the wings, stencilled with the run's name.
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.6, 10), teal);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 3.4, 0.35, -0.2);
    group.add(pod);
  }

  // Airframe flavour: the fast ship gets a sleeker cowl, the STOL ship bigger flaps.
  if (airframeId === 'elang') {
    const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.5, 12), teal);
    cowl.rotation.x = Math.PI / 2;
    cowl.position.set(0, 0, -2.5);
    group.add(cowl);
  }
  if (airframeId === 'kakatua') {
    const flap = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.08, 0.7), teal);
    flap.position.set(0, 0.9, 0.75);
    group.add(flap);
  }
  group.userData.prop = prop;
  group.scale.setScalar(1.25); // read the aircraft at a glance, even shrunk
  group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return group;
}

// Sync the mesh to the plane state each frame.
// The mesh is built nose-at-local-(-Z); local -Z maps to world
// (-sin ry, -cos ry), while the flight model flies forward along
// (cos h, -sin h) — so the mesh yaw is heading - 90°, not heading.
// (v1 used heading directly: the plane flew sideways, broadside to the
// chase camera, and the wing ran fore-aft straight through the cockpit
// camera in shot 2.)
export function syncAircraft(mesh, plane) {
  mesh.position.set(plane.x, plane.y, plane.z);
  mesh.rotation.set(0, 0, 0);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.y = plane.heading - Math.PI / 2;
  mesh.rotation.z = plane.roll;
  mesh.rotation.x = -plane.pitch;
  if (mesh.userData.prop) mesh.userData.prop.rotation.z = plane.propAngle;
  // Gear tucks visually when retracted.
  mesh.visible = true;
}
