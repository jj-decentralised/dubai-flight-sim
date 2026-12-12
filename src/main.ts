import * as THREE from 'three';
import './style.css';
import { AIRCRAFT_SPECS, AircraftId, BuiltAircraft, buildAircraftMesh } from './aircraft/aircraftModels';
import { FlightAudio } from './sim/flightAudio';
import { FlightControls, FlightPhysics } from './sim/flightPhysics';
import { CockpitHUD, TimeOfDay } from './ui/cockpitHud';
import { DubaiWorldLandmarks } from './world/dubaiLandmarks';
import { SPAWN_PRESETS } from './world/geo';
import { SatelliteTerrain } from './world/satelliteTerrain';

const canvas = document.getElementById('sim-canvas') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 95000);

// Lighting & Atmospheric Sky
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0xc2a878, 0.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e0, 2.2);
sunLight.position.set(14000, 18000, 12000);
scene.add(sunLight);

// World: Real-World 1:1 Streaming Satellite Dubai Terrain + Exact GPS 3D Landmarks
const terrain = new SatelliteTerrain();
scene.add(terrain.group);

const landmarks = new DubaiWorldLandmarks();
scene.add(landmarks.group);

// High-altitude scattered Arabian cumulus clouds
const cloudGroup = new THREE.Group();
const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
const cloudGeo = new THREE.SphereGeometry(1, 10, 8);
for (let i = 0; i < 42; i++) {
  const cg = new THREE.Group();
  const angle = (i / 42) * Math.PI * 2 + (i % 5) * 0.2;
  const dist = 3000 + (i % 7) * 4200;
  cg.position.set(Math.cos(angle) * dist, 2400 + (i % 4) * 450, Math.sin(angle) * dist);
  for (let p = 0; p < 4; p++) {
    const puff = new THREE.Mesh(cloudGeo, cloudMat);
    puff.scale.set(220 + p * 60, 75 + p * 18, 170 + p * 40);
    puff.position.set((p - 1.5) * 160, (p % 2) * 28, (p % 3 - 1) * 90);
    cg.add(puff);
  }
  cloudGroup.add(cg);
}
scene.add(cloudGroup);

// Simulation State
const hud = new CockpitHUD();
const audio = new FlightAudio();
let active = false;
let currentAircraftId: AircraftId = 'a380';
let currentTime: TimeOfDay = 'day';
let cameraMode: 'chase' | 'cockpit' | 'wingman' = 'chase';

let physics = new FlightPhysics('a380', SPAWN_PRESETS[1]);
let aircraftModel: BuiltAircraft | null = null;

// Mouse orbit offset in Chase Cam
let orbitYaw = 0;
let orbitPitch = 0;
let mouseDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;

function applyTimeOfDay(t: TimeOfDay) {
  currentTime = t;
  const btn = document.getElementById('btn-time')!;
  if (t === 'day') {
    scene.background = new THREE.Color(0x7eb6e6);
    scene.fog = new THREE.FogExp2(0xc4d8e8, 0.000024);
    sunLight.color.setHex(0xfff6e5);
    sunLight.intensity = 2.25;
    sunLight.position.set(16000, 19000, 11000);
    hemiLight.color.setHex(0xdbeafe);
    hemiLight.groundColor.setHex(0xc2a878);
    hemiLight.intensity = 0.85;
    landmarks.setNightMode(false);
    btn.textContent = '☀️ DAY';
  } else if (t === 'sunset') {
    scene.background = new THREE.Color(0xd97757);
    scene.fog = new THREE.FogExp2(0xe29568, 0.000032);
    sunLight.color.setHex(0xff944d);
    sunLight.intensity = 2.1;
    sunLight.position.set(-22000, 4200, 9000);
    hemiLight.color.setHex(0xffb085);
    hemiLight.groundColor.setHex(0x5c3c28);
    hemiLight.intensity = 0.72;
    landmarks.setNightMode(true);
    btn.textContent = '🌅 SUNSET';
  } else {
    scene.background = new THREE.Color(0x070d1a);
    scene.fog = new THREE.FogExp2(0x0b1526, 0.000028);
    sunLight.color.setHex(0x6b8cc7);
    sunLight.intensity = 0.45;
    sunLight.position.set(-10000, 15000, -10000);
    hemiLight.color.setHex(0x1e3a5f);
    hemiLight.groundColor.setHex(0x111827);
    hemiLight.intensity = 0.42;
    landmarks.setNightMode(true);
    btn.textContent = '🌙 NIGHT';
  }
}

function mountAircraft(id: AircraftId) {
  if (aircraftModel) {
    scene.remove(aircraftModel.root);
  }
  currentAircraftId = id;
  aircraftModel = buildAircraftMesh(id);
  scene.add(aircraftModel.root);
}

function launchFlight(aircraftId: AircraftId, spawnId: string, time: TimeOfDay) {
  const sp = SPAWN_PRESETS.find((s) => s.id === spawnId) || SPAWN_PRESETS[0];
  mountAircraft(aircraftId);
  physics.reset(aircraftId, sp);
  applyTimeOfDay(time);
  terrain.update(physics.position.x, physics.position.z, physics.position.y);
  hud.showHUD(AIRCRAFT_SPECS[aircraftId].name);
  audio.start();
  orbitYaw = 0;
  orbitPitch = 0;
  active = true;
}

hud.onLaunch = launchFlight;
hud.onTeleport = (spawnId) => {
  const sp = SPAWN_PRESETS.find((s) => s.id === spawnId);
  if (!sp) return;
  physics.reset(currentAircraftId, sp);
  terrain.update(physics.position.x, physics.position.z, physics.position.y);
};

// HUD Top Buttons
document.getElementById('btn-cam')!.addEventListener('click', cycleCamera);
document.getElementById('btn-time')!.addEventListener('click', () => {
  applyTimeOfDay(currentTime === 'day' ? 'sunset' : currentTime === 'sunset' ? 'night' : 'day');
});
document.getElementById('btn-sound')!.addEventListener('click', (e) => {
  audio.muted = !audio.muted;
  (e.currentTarget as HTMLButtonElement).textContent = audio.muted ? '🔇' : '🔊';
});
document.getElementById('btn-menu')!.addEventListener('click', () => {
  active = false;
  hud.showPreFlight();
});

function cycleCamera() {
  cameraMode = cameraMode === 'chase' ? 'cockpit' : cameraMode === 'cockpit' ? 'wingman' : 'chase';
  document.getElementById('btn-cam')!.textContent =
    cameraMode === 'chase' ? '📷 CHASE' : cameraMode === 'cockpit' ? '🛩️ COCKPIT' : '🎥 WINGMAN';
  if (aircraftModel) {
    aircraftModel.root.visible = cameraMode !== 'cockpit';
  }
}

// Keyboard & Mouse Orbit Controls
const keys = new Set<string>();
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (!active) return;

  if (k === 'f') physics.cycleFlaps();
  else if (k === 'g') physics.toggleGear();
  else if (k === 'c') cycleCamera();
  else if (k === 't') applyTimeOfDay(currentTime === 'day' ? 'sunset' : currentTime === 'sunset' ? 'night' : 'day');
  else if (k === 'escape') {
    active = false;
    hud.showPreFlight();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('mousedown', (e) => {
  if (!active) return;
  mouseDragging = true;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});
window.addEventListener('mousemove', (e) => {
  if (!mouseDragging) return;
  orbitYaw -= (e.clientX - lastMouseX) * 0.005;
  orbitPitch = Math.max(-0.5, Math.min(0.8, orbitPitch + (e.clientY - lastMouseY) * 0.004));
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});
window.addEventListener('mouseup', () => (mouseDragging = false));
canvas.addEventListener('dblclick', () => {
  orbitYaw = 0;
  orbitPitch = 0;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Initialize default scenic background behind Pre-Flight screen (orbiting Downtown Dubai!)
applyTimeOfDay('day');
mountAircraft('a380');
terrain.update(physics.position.x, physics.position.z, physics.position.y);

const smoothCamPos = new THREE.Vector3();
const smoothCamTarget = new THREE.Vector3();
let lastTime = performance.now();
let elapsed = 0;

function animate(now: number) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  landmarks.update(elapsed);

  if (!active) {
    // Cinematic Pre-Flight Orbit around the 828m Burj Khalifa & Downtown Dubai!
    const a = elapsed * 0.06;
    camera.position.set(Math.cos(a) * 1800, 620, Math.sin(a) * 1800);
    camera.lookAt(350, 320, 820);
    renderer.render(scene, camera);
    return;
  }

  // Read Flight Controls
  const ctrl: FlightControls = {
    pitch: (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0),
    roll: (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0),
    yaw: (keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0),
    throttleDelta: (keys.has('shift') || keys.has('=') || keys.has('+') ? 1 : 0) - (keys.has('control') || keys.has('-') ? 1 : 0),
    brakes: keys.has('b') || keys.has(' '),
    autoLevel: keys.has('l'),
  };

  physics.update(dt, ctrl);
  terrain.update(physics.position.x, physics.position.z, physics.position.y);

  // Sync 3D Aircraft Model + Animations
  if (aircraftModel) {
    aircraftModel.root.position.copy(physics.position);
    aircraftModel.root.quaternion.copy(physics.quaternion);
    aircraftModel.gearGroup.visible = physics.gearDown;

    if (aircraftModel.propeller) {
      aircraftModel.propeller.rotation.z += dt * (18 + physics.throttle * 65);
    }
    if (aircraftModel.afterburner) {
      aircraftModel.afterburner.visible = physics.throttle > 0.35;
      const s = 0.5 + physics.throttle * 1.1 + Math.sin(elapsed * 45) * 0.08;
      aircraftModel.afterburner.scale.set(0.85, 0.85, s);
    }
    const strobeOn = Math.sin(elapsed * 8) > 0.85;
    for (const st of aircraftModel.strobes) st.visible = strobeOn;
  }

  // Update Camera Mode
  const spec = physics.spec;
  if (cameraMode === 'cockpit') {
    const offset = new THREE.Vector3(...spec.cockpitOffset).applyQuaternion(physics.quaternion);
    camera.position.copy(physics.position).add(offset);
    const lookFwd = new THREE.Vector3(0, 0, -250).applyQuaternion(physics.quaternion);
    camera.up.set(0, 1, 0).applyQuaternion(physics.quaternion);
    camera.lookAt(camera.position.clone().add(lookFwd));
  } else if (cameraMode === 'wingman') {
    camera.up.set(0, 1, 0);
    const wingOff = new THREE.Vector3(spec.chaseDistance * 0.55, spec.chaseHeight * 0.5, spec.chaseDistance * 0.45).applyQuaternion(physics.quaternion);
    camera.position.copy(physics.position).add(wingOff);
    camera.lookAt(physics.position);
  } else {
    // MSFS Smooth Dynamic Chase Camera with Mouse Orbit!
    camera.up.set(0, 1, 0);
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(physics.quaternion);
    back.y = 0;
    if (back.lengthSq() < 0.01) back.set(0, 0, 1);
    back.normalize();

    const orbQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(orbitPitch, orbitYaw, 0, 'YXZ'));
    const camOffset = back.multiplyScalar(spec.chaseDistance).applyQuaternion(orbQuat);
    camOffset.y += spec.chaseHeight;

    const desiredPos = physics.position.clone().add(camOffset);
    desiredPos.y = Math.max(2.5, desiredPos.y);
    if (smoothCamPos.lengthSq() === 0) smoothCamPos.copy(desiredPos);
    smoothCamPos.lerp(desiredPos, Math.min(1, dt * 7.5));
    camera.position.copy(smoothCamPos);

    const lookAhead = new THREE.Vector3(0, 0, -spec.chaseDistance * 0.5).applyQuaternion(physics.quaternion);
    const desiredTarget = physics.position.clone().add(lookAhead);
    if (smoothCamTarget.lengthSq() === 0) smoothCamTarget.copy(desiredTarget);
    smoothCamTarget.lerp(desiredTarget, Math.min(1, dt * 10));
    camera.lookAt(smoothCamTarget);
  }

  hud.update(physics, ctrl.brakes, cameraMode === 'cockpit');
  audio.update(physics.throttle, physics.airspeedKt, physics.stalling, spec, elapsed);
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
