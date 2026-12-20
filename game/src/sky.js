// Dawn sky: gradient dome, low sun, drifting cloud puffs.
// The sky is one style everywhere — warm dawn over a teal sea.
import { PALETTE } from './config.js';
import { mulberry32, range } from './rng.js';

export function buildSky(THREE, scene) {
  const group = new THREE.Group();

  // Gradient dome: custom shader, top indigo → mid orange → low gold.
  const skyGeo = new THREE.SphereGeometry(3800, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(PALETTE.dawnSkyTop) },
      mid: { value: new THREE.Color(PALETTE.dawnSkyMid) },
      low: { value: new THREE.Color(PALETTE.dawnSkyLow) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 mid; uniform vec3 low;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 c = h > 0.25 ? mix(mid, top, smoothstep(0.25, 0.9, h))
                          : mix(low, mid, smoothstep(-0.05, 0.25, h));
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
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf6c9a8, roughness: 1, flatShading: true, transparent: true, opacity: 0.92 });
  const cloudMat2 = new THREE.MeshStandardMaterial({ color: 0xe8a887, roughness: 1, flatShading: true, transparent: true, opacity: 0.9 });
  const rng = mulberry32(777);
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const puff = new THREE.Group();
    const n = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < n; j++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(range(rng, 40, 95), 8, 6),
        rng() > 0.5 ? cloudMat : cloudMat2);
      s.position.set(range(rng, -90, 90), range(rng, -8, 14), range(rng, -40, 40));
      s.scale.y = 0.42;
      puff.add(s);
    }
    puff.position.set(range(rng, -2100, 2100), range(rng, 240, 520), range(rng, -2100, 2100));
    group.add(puff);
    clouds.push(puff);
  }
  group.userData.clouds = clouds;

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
}
