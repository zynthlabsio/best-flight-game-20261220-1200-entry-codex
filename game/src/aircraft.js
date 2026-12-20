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
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 1.2), teal);
  fin.position.set(0, 1.1, 5.0);
  fin.rotation.x = -0.25;
  group.add(fin);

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
export function syncAircraft(mesh, plane) {
  mesh.position.set(plane.x, plane.y, plane.z);
  mesh.rotation.set(0, 0, 0);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.y = plane.heading;
  mesh.rotation.z = plane.roll;
  mesh.rotation.x = -plane.pitch;
  if (mesh.userData.prop) mesh.userData.prop.rotation.z = plane.propAngle;
  // Gear tucks visually when retracted.
  mesh.visible = true;
}
