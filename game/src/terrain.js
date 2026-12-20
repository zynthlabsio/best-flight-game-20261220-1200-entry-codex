// The Banda Sea: islands, sea, volcano, strips, villages, palms.
// groundHeight() is the same function the flight model lands on, so the
// terrain you see is the terrain you land on.
import { ISLANDS, PALETTE } from './config.js';
import { mulberry32, range } from './rng.js';

export function groundHeightAt(x, z) {
  let h = 0;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z) / isl.r;
    if (d < 1) {
      // smooth hill profile, steeper near the cone for Gunung Api
      const prof = isl.volcano
        ? Math.pow(Math.max(0, 1 - d), 1.15)
        : Math.pow(Math.cos(d * Math.PI * 0.5), 1.4);
      h = Math.max(h, prof * isl.h);
    }
    // flatten the strip so landings are fair: a long flat valley along
    // the strip axis, blending gently into the hill (a hard edge would
    // put a 38 m cliff on the glide path — the approach must be flyable)
    if (isl.strip) {
      const s = isl.strip;
      const dx = x - s.x, dz = z - s.z;
      const hd = s.heading * Math.PI / 180;
      const along = Math.abs(dx * Math.cos(hd) + dz * Math.sin(hd));
      const across = Math.abs(-dx * Math.sin(hd) + dz * Math.cos(hd));
      const L = s.length / 2 + 120, W = s.width / 2 + 12;
      if (along < L && across < W) {
        const stripH = 2.5;
        const edge = Math.max(along / L, across / W);
        const blend = Math.max(0, Math.min(1, (edge - 0.5) / 0.5));
        h = h * blend + stripH * (1 - blend);
      }
    }
  }
  return h;
}

function makeLabelSprite(THREE, text, scale) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.font = 'bold 44px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 10;
  g.fillStyle = '#fff7e0';
  g.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(220 * scale, 41 * scale, 1);
  return sp;
}

export function buildTerrain(THREE, scene) {
  const rng = mulberry32(20261220);
  const group = new THREE.Group();

  // --- sea: one big plane with a canvas speckle texture ---
  const seaCanvas = document.createElement('canvas');
  seaCanvas.width = 256; seaCanvas.height = 256;
  const sg = seaCanvas.getContext('2d');
  sg.fillStyle = '#17586b';
  sg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    sg.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,20,30,0.12)';
    sg.fillRect(rng() * 256, rng() * 256, 1 + rng() * 3, 1 + rng() * 2);
  }
  const seaTex = new THREE.CanvasTexture(seaCanvas);
  seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping;
  seaTex.repeat.set(24, 24);
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE(), WORLD_SIZE(), 1, 1),
    new THREE.MeshPhongMaterial({ map: seaTex, color: 0x2a7d92, shininess: 90, specular: 0x99bbcc })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0.4;
  sea.receiveShadow = true;
  group.add(sea);
  group.userData.seaTex = seaTex;

  const jungleMat = new THREE.MeshStandardMaterial({ color: PALETTE.jungle, roughness: 1, flatShading: true });
  const jungleDark = new THREE.MeshStandardMaterial({ color: PALETTE.jungleDark, roughness: 1, flatShading: true });
  const sandMat = new THREE.MeshStandardMaterial({ color: PALETTE.sand, roughness: 1 });
  const rockMat = new THREE.MeshStandardMaterial({ color: PALETTE.rock, roughness: 1, flatShading: true });
  const ashMat = new THREE.MeshStandardMaterial({ color: PALETTE.volcanoAsh, roughness: 1, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 1 });
  const palmMat = new THREE.MeshStandardMaterial({ color: 0x2f7a33, roughness: 1, flatShading: true });
  const hutMat = new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 1 });
  const hutRoof = new THREE.MeshStandardMaterial({ color: 0xb03a2a, roughness: 1, flatShading: true });

  for (const isl of ISLANDS) {
    // Island body: a wide cone with a jittered rim, so the coast is not a circle.
    const geo = new THREE.ConeGeometry(isl.r, isl.h * 2 + 6, 40, 8);
    const pos = geo.attributes.position;
    const irng = mulberry32(1000 + isl.x);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const ang = Math.atan2(pz, px);
      const jitter = 1 + 0.10 * Math.sin(ang * 3 + irng() * 2) + 0.05 * Math.sin(ang * 7);
      pos.setX(i, px * jitter);
      pos.setZ(i, pz * jitter);
    }
    geo.computeVertexNormals();
    const mat = isl.volcano ? ashMat : (isl.r > 300 ? jungleMat : jungleDark);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(isl.x, isl.h - 3, isl.z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);

    // Sand ring at the waterline, plus a pale reef flat just offshore
    // so the coast reads as shallow water, not a hard green circle.
    const ring = new THREE.Mesh(new THREE.RingGeometry(isl.r * 0.92, isl.r * 1.06, 32), sandMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(isl.x, 0.9, isl.z);
    group.add(ring);
    const reef = new THREE.Mesh(new THREE.RingGeometry(isl.r * 1.06, isl.r * 1.3, 32),
      new THREE.MeshBasicMaterial({ color: 0x2a9d8f, transparent: true, opacity: 0.35, depthWrite: false }));
    reef.rotation.x = -Math.PI / 2;
    reef.position.set(isl.x, 0.7, isl.z);
    group.add(reef);
    // A fainter outer reef flat, so the shallows read in layers, not one band.
    const reef2 = new THREE.Mesh(new THREE.RingGeometry(isl.r * 1.3, isl.r * 1.55, 32),
      new THREE.MeshBasicMaterial({ color: 0x2a9d8f, transparent: true, opacity: 0.16, depthWrite: false }));
    reef2.rotation.x = -Math.PI / 2;
    reef2.position.set(isl.x, 0.6, isl.z);
    group.add(reef2);

    // Anchored boats off the town shore: a hull, a mast, a cream sail.
    // Hamlets get two sail-less canoes instead.
    if (isl.town || isl.hamlet) {
      const brng = mulberry32(9000 + Math.floor(isl.x));
      const boatHull = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.9 });
      const boatSail = new THREE.MeshStandardMaterial({ color: 0xf2e6c9, roughness: 0.9, side: THREE.DoubleSide });
      const boatCount = isl.town ? 5 : 2;
      for (let b = 0; b < boatCount; b++) {
        const a = brng() * Math.PI * 2;
        const d = isl.r * (1.12 + brng() * 0.25);
        const bx = isl.x + Math.cos(a) * d, bz = isl.z + Math.sin(a) * d;
        const boat = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.BoxGeometry(7, 1.4, 2.6), boatHull);
        hull.position.y = 0.7;
        boat.add(hull);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 6.5, 5), trunkMat);
        mast.position.y = 4.4;
        boat.add(mast);
        if (isl.town) {
          const sail = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.2), boatSail);
          sail.position.set(1.6, 4.6, 0);
          sail.rotation.y = Math.PI / 2;
          boat.add(sail);
        }
        boat.position.set(bx, 0.4, bz);
        boat.rotation.y = brng() * Math.PI * 2;
        group.add(boat);
      }
    }

    // Volcano crater glow.
    if (isl.volcano) {
      const crater = new THREE.Mesh(new THREE.CircleGeometry(isl.r * 0.22, 16),
        new THREE.MeshBasicMaterial({ color: 0xff5a1a }));
      crater.rotation.x = -Math.PI / 2;
      crater.position.set(isl.x, isl.h + 3.5, isl.z);
      group.add(crater);
    }

    // Palms and huts near the strip / town.
    const prng = mulberry32(5000 + Math.floor(isl.x));
    const palmCount = isl.town ? 26 : 8;
    for (let i = 0; i < palmCount; i++) {
      const a = prng() * Math.PI * 2;
      const d = isl.r * (0.35 + prng() * 0.55);
      const px = isl.x + Math.cos(a) * d, pz = isl.z + Math.sin(a) * d;
      const gh = groundHeightAt(px, pz);
      if (gh < 2) continue;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 7, 5), trunkMat);
      trunk.position.set(px, gh + 3.5, pz);
      trunk.rotation.z = (prng() - 0.5) * 0.25;
      group.add(trunk);
      const top = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.4, 6), palmMat);
      top.position.set(px, gh + 8, pz);
      group.add(top);
    }
    // Houses: a hut + a red pyramid roof. The strip stays clear — a hut
    // on the runway would read as a crash waiting to happen.
    const nearStrip = (px, pz) => {
      if (!isl.strip) return false;
      const s = isl.strip;
      const dx = px - s.x, dz = pz - s.z;
      const hd = s.heading * Math.PI / 180;
      const along = Math.abs(dx * Math.cos(hd) + dz * Math.sin(hd));
      const across = Math.abs(-dx * Math.sin(hd) + dz * Math.cos(hd));
      return along < s.length / 2 + 30 && across < s.width / 2 + 20;
    };
    const placeHut = (px, pz, s = 1) => {
      const gh = groundHeightAt(px, pz);
      if (gh < 2.5 || nearStrip(px, pz)) return;
      const hut = new THREE.Mesh(new THREE.BoxGeometry(5 * s, 3.4 * s, 4.5 * s), hutMat);
      hut.position.set(px, gh + 1.7 * s, pz);
      hut.rotation.y = prng() * Math.PI;
      group.add(hut);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2 * s, 2.4 * s, 4), hutRoof);
      roof.position.set(px, gh + 4.6 * s, pz);
      roof.rotation.y = Math.PI / 4 + prng() * 0.2;
      group.add(roof);
    };
    if (isl.town) {
      // Town centre: the original scattered cluster.
      for (let i = 0; i < 7; i++) {
        const a = prng() * Math.PI * 2;
        const d = isl.r * (0.3 + prng() * 0.3);
        placeHut(isl.x + Math.cos(a) * d, isl.z + Math.sin(a) * d);
      }
      // Coastal village: a second, tighter cluster on the shore that
      // faces the mail route (villageAngle), the settlement the mail
      // boat actually serves. A wooden jetty runs out from its beach.
      const va = isl.villageAngle ?? prng() * Math.PI * 2;
      for (let i = 0; i < 6; i++) {
        const a = va + (prng() - 0.5) * 0.7;
        const d = isl.r * (0.68 + prng() * 0.2);
        placeHut(isl.x + Math.cos(a) * d, isl.z + Math.sin(a) * d, 0.9 + prng() * 0.3);
      }
      // Whitewashed chapel tower above the town, on the far side from the
      // village — the landmark pilots steer by, visible across the bay.
      const ta = va + Math.PI;
      const tx = isl.x + Math.cos(ta) * isl.r * 0.32, tz = isl.z + Math.sin(ta) * isl.r * 0.32;
      const tgh = groundHeightAt(tx, tz);
      if (tgh >= 2.5 && !nearStrip(tx, tz)) {
        const towerMat = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.9 });
        const tower = new THREE.Mesh(new THREE.BoxGeometry(7, 16, 7), towerMat);
        tower.position.set(tx, tgh + 8, tz);
        group.add(tower);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(5.6, 4, 4), hutRoof);
        cap.position.set(tx, tgh + 18, tz);
        cap.rotation.y = Math.PI / 4;
        group.add(cap);
      }
      // Jetty: planks on posts, running out to sea from the village shore.
      const jettyMat = new THREE.MeshStandardMaterial({ color: 0x7a5a34, roughness: 1 });
      for (let i = 0; i < 6; i++) {
        const d = isl.r * 1.02 + i * 7;
        const px = isl.x + Math.cos(va) * d, pz = isl.z + Math.sin(va) * d;
        const plank = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 3), jettyMat);
        plank.position.set(px, 1.2, pz);
        plank.rotation.y = -va;
        group.add(plank);
        if (i % 2 === 0) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 2.6, 5), jettyMat);
          post.position.set(px, 0.6, pz);
          group.add(post);
        }
      }
    }
    if (isl.hamlet) {
      // A hamlet on the far islets: three huts above the beach.
      for (let i = 0; i < 3; i++) {
        const a = prng() * Math.PI * 2;
        const d = isl.r * (0.3 + prng() * 0.3);
        placeHut(isl.x + Math.cos(a) * d, isl.z + Math.sin(a) * d, 0.85);
      }
    }

    // Airstrip: dark slab, centreline dashes, threshold bars.
    if (isl.strip) {
      const s = isl.strip;
      const gh = 2.5;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(s.length, 0.6, s.width),
        new THREE.MeshStandardMaterial({ color: PALETTE.strip, roughness: 0.95 }));
      slab.position.set(s.x, gh + 0.3, s.z);
      slab.rotation.y = -s.heading * Math.PI / 180;
      slab.receiveShadow = true;
      group.add(slab);
      const markMat = new THREE.MeshBasicMaterial({ color: PALETTE.stripMark });
      for (let i = -4; i <= 4; i++) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(14, 0.15, 1.6), markMat);
        const along = i * (s.length / 9);
        const hd = s.heading * Math.PI / 180;
        dash.position.set(s.x + Math.cos(hd) * along, gh + 0.7, s.z - Math.sin(hd) * along);
        dash.rotation.y = -s.heading * Math.PI / 180;
        group.add(dash);
      }
      // Windsack at the strip edge.
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7, 6),
        new THREE.MeshStandardMaterial({ color: 0xcccccc }));
      pole.position.set(s.x + 40, gh + 3.5, s.z + s.width / 2 + 14);
      group.add(pole);
      const sock = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.2, 8),
        new THREE.MeshStandardMaterial({ color: 0xff7a1a }));
      sock.rotation.z = Math.PI / 2.4;
      sock.position.set(s.x + 41.5, gh + 6.4, s.z + s.width / 2 + 14);
      group.add(sock);
    }

    // Floating name label, readable from the air — scaled to the island
    // so a small islet close to the camera does not fill the frame.
    const label = makeLabelSprite(THREE, isl.label, Math.min(1, isl.r / 400));
    label.position.set(isl.x, isl.h + 90, isl.z);
    group.add(label);
  }

  scene.add(group);
  return group;
}

function WORLD_SIZE() { return 4600; }
