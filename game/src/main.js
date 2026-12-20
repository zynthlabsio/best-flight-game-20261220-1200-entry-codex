// BANDA SEA MAIL — main loop, state machine, scoring, shots.
// Boots the Three.js scene, runs the sortie, grades the landing, tells the
// debrief. Everything the other modules compute, this file wires together.
import { WORLD, ISLANDS, SORTIES, AIRFRAMES, REFITS, islandById, airframeById } from './config.js';
import { createInput, bindInput, pollInput, consumePress } from './input.js';
import { createAudio, startAudio, updateAudio, blip, warnTone, chime } from './audio.js';
import { createPlane, resolveStats, stepFlight, distanceTo } from './flightModel.js';
import { buildAircraft, syncAircraft } from './aircraft.js';
import { buildTerrain, groundHeightAt } from './terrain.js';
import { buildSky, driftClouds } from './sky.js';
import { createWeather, stepWeather, squallFactor, gust, visibilityAt, stepEngineHeat, flameoutRisk } from './squallWeather.js';
import { buildRings, checkRings, nextRing, ringsPassed, pulseRings } from './rings.js';
import { createCameraRig, stepCamera, toggleCamera } from './chaseCamera.js';
import { buildHudRefs, updateHud } from './hud.js';
import { drawInstruments } from './instruments.js';
import { drawMinimap } from './minimap.js';
import { createCareer, currentSortie, completeSortie } from './missions.js';
import { createHangar, currentAirframe, activeRefits } from './progression.js';
import { createDamage, addDamage, worstDamage, damageEffects, landingDamage, squallDamagePerSecond } from './damageModel.js';
import { createFuel, stepFuel, rangeNm, reachMargin, divertRisk } from './fuelPlanner.js';
import { gradeLanding } from './landingGrader.js';
import { investigateCrash } from './crashInvestigator.js';
import { createRecorder, record } from './flightRecorder.js';
import { buildDebrief } from './debrief.js';
import { radioSay, radioIdleTick } from './radio.js';
import { createParticles, volcanoSmoke, squallRain, crashSmoke } from './particles.js';
import { showScreen, hideScreens, renderTitle, renderBriefing, renderDebrief, renderHangar } from './ui.js';
import { createAutopilot, autopilotStep, stageShot, stageFullSortie, stripHeadingRad, buildPattern } from './shots.js';

const THREE = window.THREE;

const G = {
  phase: 'title', // title | briefing | hangar | flying | landed | crashed | debrief | paused
  phaseLabel: 'TITLE',
  career: createCareer(),
  hangar: createHangar(),
  sortie: SORTIES[0],
  fromName: 'Banda Neira', toName: 'Pulau Run',
  destIsland: islandById('run'), altName: 'Banda Neira (home)',
  altIsland: islandById('neira'), altDist: 0,
  elapsed: 0, timeLeft: 360, score: 0,
  mailDelivered: 0, mailTotal: 12,
  fuel: 100, fuelRange: 0, engineHeat: 12, peakHeat: 12,
  squallF: 0, visibility: 3400, divertRisk: 0,
  damage: createDamage(), worstDamage: 0,
  diverted: false, throughSquall: false,
  ringsPassed: 0, ringsTotal: 3, nextRing: null,
  radio: [], radioTimer: 0,
  recorder: createRecorder(),
  landingGrade: null, crashReport: null, outcomeLabel: '',
  landed: false, touchdownVs: null, flameout: false,
  timeScale: 1, paused: false,
  shotMode: 0, shotReady: false, shotTimer: 0,
  prevStalled: false, prevSquall: false, prevFuelWarn: false,
  debriefData: null, endTimer: 0,
};

let renderer, scene, camera, rig, plane, planeMesh, terrainGroup, skyGroup;
let rings, weather, fuelState, smokePool, rainPool, crashPool;
let hudRefs, autopilot, input, audio, stats;
let lastTs = 0, simTime = 0;

function $(id) { return document.getElementById(id); }

function init() {
  const params = new URLSearchParams(location.search);
  G.shotMode = parseInt(params.get('shot') || '0', 10) || 0;
  G.sortieNo = parseInt(params.get('sortie') || '1', 10) || 1;

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  // In shot mode the software renderer is slow: smaller shadow maps, and
  // the debrief shot (mostly a screen overlay) skips shadows entirely.
  renderer.shadowMap.enabled = G.shotMode !== 4;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('view').appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 8000);
  rig = createCameraRig(THREE, camera);

  // Dawn light: warm sun low in the east, cool ambient from the sky.
  const sun = new THREE.DirectionalLight(0xffc98a, 2.5);
  sun.position.set(3300, 500, -600);
  sun.castShadow = true;
  sun.shadow.mapSize.set(G.shotMode > 0 ? 1024 : 2048, G.shotMode > 0 ? 1024 : 2048);
  sun.shadow.camera.left = -1600; sun.shadow.camera.right = 1600;
  sun.shadow.camera.top = 1600; sun.shadow.camera.bottom = -1600;
  sun.shadow.camera.far = 8000;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x8a7bb8, 0x2a4a3a, 1.15));

  terrainGroup = buildTerrain(THREE, scene);
  skyGroup = buildSky(THREE, scene);
  smokePool = createParticles(THREE, scene, 240, 0x8a8078, 26);
  rainPool = createParticles(THREE, scene, 500, 0xaac4d8, 1.3);
  crashPool = createParticles(THREE, scene, 160, 0x2a2a2a, 18);

  input = createInput();
  bindInput(input, window);
  audio = createAudio();
  autopilot = createAutopilot();
  G.autopilot = autopilot;
  hudRefs = buildHudRefs();

  // The hangar the briefing screen edits.
  G.hangar.airframes = AIRFRAMES;
  G.hangar.refits = REFITS;
  G.hangar.refitIds = new Set(['stol-kit']);

  setupMenuButtons();
  window.addEventListener('resize', onResize);
  document.addEventListener('pointerdown', () => startAudio(audio), { once: true });
  document.addEventListener('keydown', () => startAudio(audio), { once: true });

  if (G.shotMode > 0) startShotMode();
  else { renderTitle(G); showScreen('screen-title'); G.phaseLabel = 'TITLE'; }
  // Debug hook for playtests (harmless in the shipped game).
  window.__banda = { G, camera, scene, get rings() { return rings; }, get plane() { return plane; } };
  requestAnimationFrame(loop);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// ---------- sortie setup ----------

function startSortie(sortieNo) {
  const s = SORTIES[sortieNo - 1] || SORTIES[0];
  G.sortie = s;
  const from = islandById(s.from), to = islandById(s.to), alt = islandById(s.alt);
  G.fromName = from.name; G.toName = to.name;
  G.destIsland = to; G.altIsland = alt; G.altName = s.altName;
  G.altDist = Math.round(Math.hypot(alt.x - from.x, alt.z - from.z));

  // Rebuild rings for this sortie.
  if (rings) { scene.remove(rings.group); }
  rings = buildRings(THREE, scene, s);
  G.ringsTotal = s.rings; G.ringsPassed = 0;
  G.rings = rings.rings;
  // The autopilot's "all rings passed → land" flip reads G.nextRing, and
  // it starts null: on the first frame of a shot that stages the plane
  // already flying, the flip fired at once and the plane flew the landing
  // glide to the destination strip instead of the route (shot 2 veered
  // ~60° off the ring and dived). Initialise it here, with the rings.
  G.nextRing = nextRing(rings.rings);

  weather = createWeather(s);
  G.weather = weather;
  G.groundAhead = groundHeightAt; // terrain-clearance floor for the autopilot
  const airframe = currentAirframe(G.hangar);
  stats = resolveStats(airframe, [...G.hangar.refitIds], REFITS);
  plane = createPlane(airframe, stats);
  G.plane = plane;
  if (planeMesh) scene.remove(planeMesh);
  planeMesh = buildAircraft(THREE, airframe.id);
  scene.add(planeMesh);

  const strip = from.strip;
  plane.x = strip.x; plane.z = strip.z; plane.y = 2.5;
  plane.heading = stripHeadingRad(strip);
  plane.speed = 0; plane.throttle = 0; plane.onGround = true;
  rig.pos.set(plane.x - Math.cos(plane.heading) * 26, 12, plane.z + Math.sin(plane.heading) * 26);

  fuelState = createFuel(stats);
  G.fuel = fuelState.level;
  G.damage = createDamage();
  G.recorder = createRecorder();
  G.radio = [];
  G.elapsed = 0; G.timeLeft = s.timeLimit; G.score = 0;
  G.mailTotal = parseInt(s.cargo, 10) || 12;
  G.mailDelivered = 0;
  G.engineHeat = 12; G.peakHeat = 12; G.squallF = 0; G.visibility = 3400;
  G.diverted = false; G.throughSquall = false; G.flameout = false;
  G.landingGrade = null; G.crashReport = null; G.outcomeLabel = '';
  G.landed = false; G.touchdownVs = null; G.timeScale = 1;
  G.prevStalled = false; G.prevSquall = false; G.prevFuelWarn = false;
  G.endTimer = 0;
  G.phase = 'flying'; G.phaseLabel = 'FLYING — ' + s.name;
  input.throttle = 0; input.flaps = 0; input.gearDown = true;
  $('landing-banner').classList.add('hidden');
  record(G.recorder, 'takeoff', { t: 0, from: from.name });
  radioSay(G, 'takeoff');
  hideScreens();
  $('hud').classList.remove('hidden');
}

// ---------- shot modes ----------

function startShotMode() {
  const shot = G.shotMode;
  const sortieNo = shot === 2 ? 4 : 1; // shot 2 flies the squall sortie
  startSortie(sortieNo);
  input.autopilot = true;
  autopilot.active = true;
  if (shot === 1) {
    stageShot(G, 'route');
    G.shotTimer = 0;
  } else if (shot === 2) {
    rig.mode = 'cockpit';
    stageShot(G, 'squall');
    G.shotTimer = 0;
  } else if (shot === 3) {
    // Final approach to the emergency strip on Pulau Run (the destination).
    stageShot(G, 'final');
    G.timeScale = 2; // final approach is short; keep the flare readable
    G.shotTimer = 0;
  } else if (shot === 4) {
    stageFullSortie(G);
    autopilot.active = true;
  }
  G.phaseLabel = 'FLYING — ' + G.sortie.name;
  // Shot mode never shows the debug phase label mid-screen: the sortie
  // name is already in the top bar, and the landing banner carries the
  // grade. Hide the element outright so no phase change can leak a
  // "FLYING — SHOT n" / "LANDED" label into a screenshot.
  if (G.shotMode > 0) $('hud-phase').style.display = 'none';
}

function shotCheck(dt) {
  if (G.shotMode === 0 || G.shotReady) return;
  G.shotTimer += dt;
  if (G.shotMode === 1 && G.shotTimer > 7) setShotReady();
  if (G.shotMode === 2 && G.shotTimer > 3) setShotReady();
  if (G.shotMode === 3 && (G.phase === 'landed' || G.phase === 'debrief')) setShotReady();
  if (G.shotMode === 4 && G.phase === 'debrief') setShotReady();
  // Safety: never hang the screenshot run.
  if (G.shotTimer > 240 && G.shotMode === 4) setShotReady();
}

function setShotReady() {
  G.shotReady = true;
  window.__shotReady = true;
  document.title = 'SHOT-READY';
}

// ---------- main loop ----------

function loop(ts) {
  requestAnimationFrame(loop);
  const rawDt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  const dt = rawDt * G.timeScale;
  simTime += dt;
  handleKeys(rawDt);

  if (G.phase === 'flying' && !G.paused) {
    stepGame(dt, rawDt);
  } else if (G.phase === 'title') {
    // Slow orbit over the islands behind the title screen.
    const t = simTime * 0.02;
    camera.position.set(Math.cos(t) * 1500, 420, Math.sin(t) * 1500);
    camera.lookAt(0, 40, 0);
  }
  driftClouds(skyGroup, rawDt, simTime);
  const api = islandById('api');
  volcanoSmoke(smokePool, api, simTime, rawDt);
  if (G.phase === 'crashed' && G.crashPos) crashSmoke(crashPool, G.crashPos.x, G.crashPos.y, G.crashPos.z, rawDt);
  renderer.render(scene, camera);
}

function stepGame(dt, rawDt) {
  G.elapsed += dt;
  G.timeLeft = Math.max(0, G.sortie.timeLimit - G.elapsed);
  stepWeather(weather, dt);

  // Autopilot drives the same input the player uses.
  if (autopilot.active) {
    if (G.autopilot.mode === 'land' || G.autopilot.mode === 'final') {
      G.autopilot.target = { x: G.destIsland.strip.x, y: 3, z: G.destIsland.strip.z };
      const dStrip = distanceTo(plane, G.destIsland.strip.x, G.destIsland.strip.z);
      if (G.autopilot.mode === 'final' && dStrip < 350) G.autopilot.mode = 'land';
    } else if (G.autopilot.mode === 'pattern') {
      // Fly the downwind/base pattern, one waypoint at a time; reaching
      // the last waypoint (the final gate) hands over to the proven
      // final logic. Steering is the route branch of autopilotStep.
      const pat = G.autopilot.pattern;
      const wp = pat.points[pat.i];
      G.autopilot.target = wp;
      const dWp = Math.hypot(plane.x - wp.x, plane.z - wp.z);
      if (dWp < 160) {
        pat.i += 1;
        if (pat.i >= pat.points.length) {
          G.autopilot.mode = 'final';
          G.autopilot.target = { x: G.destIsland.strip.x, y: 3, z: G.destIsland.strip.z };
        }
      }
    } else if (G.nextRing) {
      G.autopilot.target = G.nextRing;
    }
    autopilotStep(G, input, dt);
    // Takeoff roll: hold the strip until rotation speed, then rotate.
    if (plane.onGround && !plane.flying && G.autopilot.mode === 'route') {
      input.throttle = 1;
      input.pitch = plane.speed > 26 ? 0.5 : 0;
    }
    if (G.phase === 'flying' && G.autopilot.mode === 'route' && plane.flying
      && G.ringsPassed >= G.ringsTotal) {
      // All rings passed: fly the downwind/base pattern instead of diving
      // straight for the strip — the direct line arrives too high and off
      // the centreline and lands in the field (v2: grade D). The pattern
      // joins final at the shot-3 gate (620 m out, ~62 m).
      G.autopilot.pattern = buildPattern(G);
      G.autopilot.mode = 'pattern';
    }
  } else {
    pollInput(input, dt);
  }

  // Damage bends the model: apply before the physics step.
  const eff = damageEffects(G.damage);
  const preSpeed = plane.speed;
  const wasFlying = plane.flying;
  const wasOnGround = plane.onGround;
  const prevVs = plane.vs;

  // Squall state at the plane.
  G.squallF = squallFactor(weather, plane.x, plane.z, plane.y);
  G.visibility = visibilityAt(weather, plane);
  const g = gust(weather, plane.x, plane.z, plane.y);
  const weatherForModel = { windX: weather.windX, windZ: weather.windZ, gust: () => g, groundHeight: groundHeightAt };

  // Flameout / fuel-out kills thrust.
  if (G.flameout || G.fuel <= 0) input.throttle = 0;
  if (G.damage.parts.engine >= 50 && Math.random() < 0.02) input.throttle *= 0.5; // cough

  stepFlight(plane, input, weatherForModel, dt);
  // Damage effects on the result.
  plane.speed = Math.min(plane.speed, plane.stats.maxSpeed * eff.maxSpeedMul + 4);
  if (eff.rollBias) plane.roll += eff.rollBias * dt;
  if (eff.avionicsOut) G.avionicsOut = true; else G.avionicsOut = false;

  // Fuel + heat.
  stepFuel(fuelState, plane, dt);
  G.fuel = fuelState.level;
  G.fuelRange = rangeNm(fuelState, plane);
  G.engineHeat = stepEngineHeat(G.engineHeat, plane, weather, plane.stats, dt);
  G.peakHeat = Math.max(G.peakHeat, G.engineHeat);

  // Squall damage + flameout roll.
  for (const [part, amt, cause] of squallDamagePerSecond(G.squallF, plane.stats)) {
    addDamage(G.damage, part, amt * dt, cause, G.elapsed);
  }
  if (!G.flameout && flameoutRisk(G.engineHeat, plane.stats) > 0 && Math.random() < flameoutRisk(G.engineHeat, plane.stats) * dt) {
    G.flameout = true;
    record(G.recorder, 'flameout', { t: G.elapsed, alt: plane.y, heat: G.engineHeat });
    radioSay(G, 'flameout');
    warnTone(audio);
  }

  // Rings.
  const hit = checkRings(rings.rings, plane);
  if (hit) {
    G.ringsPassed = ringsPassed(rings.rings);
    G.score += 100;
    record(G.recorder, 'ring', { t: G.elapsed, n: G.ringsPassed, total: G.ringsTotal });
    radioSay(G, 'ring');
    blip(audio, 990, 0.12, 0.1);
  }
  G.nextRing = nextRing(rings.rings);

  // Squall enter/exit.
  const inSquall = G.squallF > 0.3;
  if (inSquall && !G.prevSquall) {
    record(G.recorder, 'squall-enter', { t: G.elapsed });
    radioSay(G, 'squallEnter');
    G.throughSquall = true;
  }
  if (!inSquall && G.prevSquall) record(G.recorder, 'squall-exit', { t: G.elapsed });
  G.prevSquall = inSquall;

  // Stall callout.
  if (plane.stalled && !G.prevStalled) {
    record(G.recorder, 'stall', { t: G.elapsed, alt: plane.y, speed: plane.speed });
    radioSay(G, 'stall');
    warnTone(audio);
  }
  G.prevStalled = plane.stalled;

  // Low fuel warning.
  if (G.fuel < 15 && !G.prevFuelWarn) {
    record(G.recorder, 'low-fuel', { t: G.elapsed });
    radioSay(G, 'lowFuel');
    warnTone(audio);
  }
  G.prevFuelWarn = G.fuel < 15;

  // Divert maths.
  G.divertRisk = divertRisk(G);
  G.altDist = Math.round(distanceTo(plane, G.altIsland.x, G.altIsland.z));
  G.worstDamage = worstDamage(G.damage);

  // Touchdown / impact.
  if (wasFlying && plane.onGround) handleTouchdown(prevVs, wasFlying);
  else if (!wasFlying && plane.onGround && plane.speed < 1 && G.elapsed > 2 && G.tookOff) {
    // rolled to a stop after landing — handled by handleTouchdown already
  }
  if (wasFlying && !plane.flying && plane.onGround) G.tookOff = true;
  if (plane.flying) G.tookOff = true;

  // Time out.
  if (G.timeLeft <= 0 && G.phase === 'flying') {
    endSortie(false, 'OUT OF TIME — the boat left without the mail.');
  }

  // World sync.
  syncAircraft(planeMesh, plane);
  stepCamera(rig, plane, G.squallF, rawDt, simTime);
  // In the cockpit the prop disc sits 1.4 m ahead of the camera and a
  // frozen blade would bar the frame — hide it there (the nose stays,
  // and the DOM cockpit frame below carries the cabin).
  if (planeMesh.userData.prop) planeMesh.userData.prop.visible = rig.mode !== 'cockpit';
  $('cockpit-frame').classList.toggle('hidden', rig.mode !== 'cockpit');
  squallRain(rainPool, plane, G.squallF, rawDt);
  pulseRings(rings.rings, simTime);
  terrainGroup.userData.seaTex.offset.y += rawDt * 0.004;

  // HUD + instruments + minimap.
  updateHud(hudRefs, G, rawDt);
  drawInstruments($('instruments'), G);
  drawMinimap($('minimap'), G);
  updateAudio(audio, plane, inSquall, rawDt);
  radioIdleTick(G, dt);
  shotCheck(dt);

  // Fog follows visibility.
  scene.fog.far = Math.max(700, G.visibility);
  scene.fog.near = Math.max(120, G.visibility * 0.25);
}

function stripAt(x, z) {
  for (const isl of ISLANDS) {
    if (!isl.strip) continue;
    const s = isl.strip;
    const dx = x - s.x, dz = z - s.z;
    const hd = s.heading * Math.PI / 180;
    const along = Math.abs(dx * Math.cos(hd) + dz * Math.sin(hd));
    const across = Math.abs(-dx * Math.sin(hd) + dz * Math.cos(hd));
    if (along < s.length / 2 && across < s.width / 2) return { island: isl, along, across };
  }
  return null;
}

function handleTouchdown(prevVs, wasFlying) {
  const ground = groundHeightAt(plane.x, plane.z);
  const strip = stripAt(plane.x, plane.z);
  const onSea = ground <= 0.6 && !strip;
  const onVolcano = ground > 120;
  const vs = prevVs;
  const speed = plane.speed;

  // A gentle touchdown on a strip or a field: a landing, graded.
  if (Math.abs(vs) <= 6 && speed < 55 && !onSea && !onVolcano) {
    const centerOffset = strip ? strip.across : 24;
    const td = {
      vs, centerOffset, speed,
      flared: input.pitch > 0.2,
      onStrip: !!strip, gearDown: plane.gearDown, squallF: G.squallF,
    };
    G.landingGrade = gradeLanding(td);
    G.touchdownVs = vs;
    G.landed = true;
    for (const [part, amt, cause] of landingDamage(vs, centerOffset, plane.gearDown, plane.stats)) {
      addDamage(G.damage, part, amt, cause, G.elapsed);
      record(G.recorder, 'damage', { t: G.elapsed, part, amount: Math.round(amt), cause });
    }
    record(G.recorder, 'touchdown', { t: G.elapsed, vs, offset: centerOffset });
    record(G.recorder, 'landing', { t: G.elapsed, grade: G.landingGrade.grade });
    const landedAtAlt = strip && strip.island.id === G.altIsland.id && G.diverted;
    const landedAtDest = strip && strip.island.id === G.destIsland.id;
    G.mailDelivered = landedAtDest ? G.mailTotal
      : landedAtAlt ? Math.floor(G.mailTotal / 2)
      : Math.floor(G.mailTotal * (G.ringsPassed / Math.max(1, G.ringsTotal)));
    let bonus = G.landingGrade.score;
    if (landedAtDest) bonus += 150;
    if (landedAtAlt) bonus += 40;
    if (G.timeLeft > 60) bonus += 50;
    bonus -= Math.round(worstDamage(G.damage) * 0.8);
    G.score += Math.max(0, bonus);
    G.outcomeLabel = landedAtDest
      ? `DELIVERED — ${G.mailDelivered}/${G.mailTotal} bags to ${G.toName}, grade ${G.landingGrade.grade}`
      : landedAtAlt
        ? `DIVERTED SAFE — ${G.mailDelivered}/${G.mailTotal} bags to ${G.altName}, grade ${G.landingGrade.grade}`
        : `FIELD LANDING — ${G.mailDelivered}/${G.mailTotal} bags saved, grade ${G.landingGrade.grade}`;
    radioSay(G, 'landing');
    chime(audio);
    const banner = $('landing-banner');
    banner.innerHTML = `LANDED — GRADE ${G.landingGrade.grade} (${G.landingGrade.score}/100) · ` +
      `TOUCHDOWN ${Math.abs(G.landingGrade.vs).toFixed(1)} M/S · ${Math.abs(G.landingGrade.centerOffset).toFixed(0)} M OFF CENTRELINE · ${G.outcomeLabel}`;
    banner.classList.remove('hidden');
    endSortie(true, G.outcomeLabel);
    return;
  }
  // Anything else is a crash.
  const groundKind = onSea ? 'sea' : onVolcano ? 'volcano' : 'terrain';
  record(G.recorder, 'impact', { t: G.elapsed, vs, speed, alt: plane.y, ground: groundKind });
  crashSortie(groundKind);
}

function crashSortie(groundKind) {
  G.crashPos = { x: plane.x, y: Math.max(2, plane.y), z: plane.z };
  G.crashReport = investigateCrash(G.recorder, { fuel: G.fuel, diverted: G.diverted });
  G.outcomeLabel = `CRASHED — ${G.crashReport.verdict}`;
  G.mailDelivered = 0;
  radioSay(G, 'crash');
  warnTone(audio);
  G.phase = 'crashed'; G.phaseLabel = 'CRASHED';
  G.endTimer = 0;
  // The debrief opens after the smoke rises.
  setTimeout(() => { if (G.phase === 'crashed') showDebrief(); }, 1600);
}

function endSortie(landed, outcome) {
  G.phase = landed ? 'landed' : 'debrief';
  G.phaseLabel = landed ? 'LANDED' : 'SORTIE OVER';
  G.outcomeLabel = outcome;
  if (landed && G.shotMode === 3) setShotReady(); // banner is up; take it now
  if (landed) {
    // Shot 3 keeps the landing banner up longer so the screenshot
    // reliably catches it (SwiftShader capture is slow; the debrief
    // at 1400 ms sometimes won the race).
    const delay = G.shotMode === 3 ? 4000 : 1400;
    setTimeout(() => { if (G.phase === 'landed') showDebrief(); }, delay);
  } else {
    showDebrief();
  }
}

function showDebrief() {
  const result = {
    grade: G.landingGrade ? G.landingGrade.grade : null,
    score: G.score, time: G.elapsed, landed: G.landed,
    mailDelivered: G.mailDelivered, mailTotal: G.mailTotal,
    damage: Math.round(G.worstDamage), diverted: G.diverted,
    throughSquall: G.throughSquall, touchdownVs: G.touchdownVs,
    note: G.outcomeLabel,
  };
  completeSortie(G.career, G.sortie.id, result);
  G.debriefData = buildDebrief(G);
  G.phase = 'debrief'; G.phaseLabel = 'DEBRIEF';
  $('hud').classList.add('hidden');
  renderDebrief(G, G.debriefData);
  showScreen('screen-debrief');
  if (G.shotMode === 4) setShotReady();
  if (G.shotMode === 3) setShotReady(); // a crash debrief is still a real outcome
}

// ---------- keys & menus ----------

function handleKeys() {
  const k = input.pressed;
  if (k.size === 0) return;
  if (consumePress(input, 'enter')) {
    if (G.phase === 'title') { renderBriefing(G); showScreen('screen-briefing'); G.phase = 'briefing'; }
    else if (G.phase === 'briefing') startSortie(G.career.current + 1);
    else if (G.phase === 'debrief') { renderBriefing(G); showScreen('screen-briefing'); G.phase = 'briefing'; }
    else if (G.phase === 'hangar') { renderBriefing(G); showScreen('screen-briefing'); G.phase = 'briefing'; }
  }
  if (consumePress(input, 'h')) {
    if (G.phase === 'briefing' || G.phase === 'hangar') {
      if (G.phase === 'briefing') { renderHangar(G); showScreen('screen-hangar'); G.phase = 'hangar'; }
      else { renderBriefing(G); showScreen('screen-briefing'); G.phase = 'briefing'; }
    }
  }
  if (consumePress(input, 'b') && G.phase === 'debrief') {
    startSortie(G.sortie.no);
  }
  if (consumePress(input, 'v') && G.phase === 'flying') {
    toggleCamera(rig);
    blip(audio, 700, 0.06, 0.08);
  }
  if (consumePress(input, 'm')) { audio.muted = !audio.muted; }
  if (consumePress(input, 'p') && G.phase === 'flying') {
    G.paused = !G.paused;
    showScreen(G.paused ? 'screen-pause' : null);
    if (!G.paused) hideScreens();
  }
  if (consumePress(input, 'x') && G.phase === 'flying' && !G.diverted) {
    G.diverted = true;
    G.destIsland = G.altIsland;
    G.toName = G.altIsland.name;
    rings.rings.forEach((r) => { r.passed = true; });
    G.ringsPassed = G.ringsTotal;
    record(G.recorder, 'divert', { t: G.elapsed, to: G.altName });
    radioSay(G, 'divert');
    warnTone(audio);
  }
  if (consumePress(input, 'r') && (G.phase === 'crashed' || G.phase === 'landed')) {
    startSortie(G.sortie.no);
  }
}

function setupMenuButtons() {
  $('btn-fly').addEventListener('click', () => { renderBriefing(G); showScreen('screen-briefing'); G.phase = 'briefing'; });
  $('btn-hangar').addEventListener('click', () => { renderHangar(G); showScreen('screen-hangar'); G.phase = 'hangar'; });
  $('btn-start').addEventListener('click', () => startSortie(G.career.current + 1));
  $('btn-back-title').addEventListener('click', () => { renderTitle(G); showScreen('screen-title'); G.phase = 'title'; });
  $('btn-next').addEventListener('click', () => { renderBriefing(G); showScreen('screen-briefing'); G.phase = 'briefing'; });
  $('btn-refly').addEventListener('click', () => startSortie(G.sortie.no));
  $('btn-resume').addEventListener('click', () => { G.paused = false; hideScreens(); });
  $('screen-hangar').addEventListener('click', (e) => {
    const air = e.target.closest('[data-air]');
    const ref = e.target.closest('[data-refit]');
    if (air) {
      G.hangar.airframeId = air.dataset.air;
      renderHangar(G);
    }
    if (ref) {
      const id = ref.dataset.refit;
      if (G.hangar.refitIds.has(id)) G.hangar.refitIds.delete(id);
      else G.hangar.refitIds.add(id);
      renderHangar(G);
    }
  });
  $('btn-hangar-done').addEventListener('click', () => { renderBriefing(G); showScreen('screen-briefing'); G.phase = 'briefing'; });
}

init();
