// Dawn sky: gradient dome, low sun, drifting cloud puffs.
// The sky is one style everywhere — warm dawn over a teal sea.
import { PALETTE } from './config.js';
import { mulberry32, range } from './rng.js';

export function buildSky(THREE, scene) {
  const group = new THREE.Group();

  // Gradient dome: custom shader, top indigo → mid orange → low gold,
  // with a warm glow around the low eastern sun so the sky is never a
  // flat gradient band.
  const skyGeo = new THREE.SphereGeometry(3800, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(PALETTE.dawnSkyTop) },
      mid: { value: new THREE.Color(PALETTE.dawnSkyMid) },
      low: { value: new THREE.Color(PALETTE.dawnSkyLow) },
      sunDir: { value: new THREE.Vector3(3300, 420, -600).normalize() },
      sunGlow: { value: new THREE.Color(0xffc27a) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 mid; uniform vec3 low;
      uniform vec3 sunDir; uniform vec3 sunGlow;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 c = h > 0.25 ? mix(mid, top, smoothstep(0.25, 0.9, h))
                          : mix(low, mid, smoothstep(-0.05, 0.25, h));
        // Warm bloom hugging the sun, strongest near the horizon.
        float g = pow(max(dot(normalize(vPos), sunDir), 0.0), 6.0);
        c = mix(c, sunGlow, g * 0.55 * (1.0 - smoothstep(0.35, 0.85, h)));
        // Faint slow streaks in the mid sky so the gradient never reads flat.
        float band = sin(normalize(vPos).y * 34.0 + sin(normalize(vPos).x * 5.0) * 1.5) * 0.5 + 0.5;
        c += vec3(0.03, 0.02, 0.01) * band * (1.0 - smoothstep(0.0, 0.5, abs(h - 0.18)));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(skyGeo, skyMat);
  group.add(dome);

  // Low sun disc in the east, with a soft glow sprite.
  const sunCanvas = document.createElement('canvas');
  sunCanvas.width = 128; sunCanvas.height = 128;
  const sg = sunCanvas.getContext('2d');
  const grad = sg.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,240,200,1)');
  grad.addColorStop(0.35, 'rgba(255,190,110,0.9)');
  grad.addColorStop(1, 'rgba(255,150,60,0)');
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 128, 128);
  const sunTex = new THREE.CanvasTexture(sunCanvas);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false }));
  sun.scale.set(900, 900, 1);
  sun.position.set(3300, 420, -600);
  group.add(sun);

  // Cloud puffs: flattened spheres, pink-lit underneath by the dawn.
  // Forty of them, in two sizes — a few big low banks near the horizon
  // so the sky has depth from the cockpit as well as from the chase.
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf6c9a8, roughness: 1, flatShading: true, transparent: true, opacity: 0.92 });
  const cloudMat2 = new THREE.MeshStandardMaterial({ color: 0xe8a887, roughness: 1, flatShading: true, transparent: true, opacity: 0.9 });
  const rng = mulberry32(777);
  const clouds = [];
  for (let i = 0; i < 40; i++) {
    const puff = new THREE.Group();
    const n = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < n; j++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(range(rng, 40, 95), 8, 6),
        rng() > 0.5 ? cloudMat : cloudMat2);
      s.position.set(range(rng, -90, 90), range(rng, -8, 14), range(rng, -40, 40));
      s.scale.y = 0.42;
      puff.add(s);
    }
    const lowBank = i < 8; // big low banks hugging the horizon
    puff.position.set(range(rng, -2100, 2100), lowBank ? range(rng, 150, 260) : range(rng, 240, 520), range(rng, -2100, 2100));
    if (lowBank) puff.scale.setScalar(1.6);
    group.add(puff);
    clouds.push(puff);
  }
  group.userData.clouds = clouds;

  // Storm cells: dark slate puffs at squall height, scattered across the
  // sea. In clear air they read as weather on the horizon; inside the
  // squall they are the clouds the cockpit flies through.
  const stormMat = new THREE.MeshStandardMaterial({ color: 0x453e52, roughness: 1, flatShading: true, transparent: true, opacity: 0.96 });
  const stormMat2 = new THREE.MeshStandardMaterial({ color: 0x5a4a52, roughness: 1, flatShading: true, transparent: true, opacity: 0.94 });
  const srng = mulberry32(31337);
  const stormClouds = [];
  for (let i = 0; i < 14; i++) {
    const puff = new THREE.Group();
    const n = 4 + Math.floor(srng() * 3);
    for (let j = 0; j < n; j++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(range(srng, 45, 110), 8, 6),
        srng() > 0.5 ? stormMat : stormMat2);
      s.position.set(range(srng, -110, 110), range(srng, -10, 18), range(srng, -50, 50));
      s.scale.y = 0.5;
      puff.add(s);
    }
    puff.position.set(range(srng, -2200, 2200), range(srng, 120, 320), range(srng, -2200, 2200));
    group.add(puff);
    stormClouds.push(puff);
  }
  group.userData.stormClouds = stormClouds;

  // Fog warms the distance so the islands sit in dawn haze.
  scene.fog = new THREE.Fog(0xe8a06a, 900, 3400);
  scene.add(group);
  return group;
}

export function driftClouds(skyGroup, dt, t) {
  for (const c of skyGroup.userData.clouds) {
    c.position.x += dt * 2.2;
    if (c.position.x > 2300) c.position.x = -2300;
    c.position.y += Math.sin(t * 0.1 + c.position.z * 0.01) * dt * 0.4;
  }
  for (const c of skyGroup.userData.stormClouds || []) {
    c.position.x += dt * 3.5; // storm cells march with the front
    if (c.position.x > 2400) c.position.x = -2400;
  }
}
