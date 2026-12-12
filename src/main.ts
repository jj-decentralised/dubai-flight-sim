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
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 95000);

// Lighting & Real-Time Directional Sun Shadows
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0xcab693, 0.92);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e0, 2.4);
sunLight.position.set(1400, 2200, 1100);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 100;
sunLight.shadow.camera.far = 7000;
const shSize = 2000;
sunLight.shadow.camera.left = -shSize;
sunLight.shadow.camera.right = shSize;
sunLight.shadow.camera.top = shSize;
sunLight.shadow.camera.bottom = -shSize;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

// World: Real-World 1:1 Streaming Satellite Dubai Terrain + Exact GPS 3D Landmarks
const terrain = new SatelliteTerrain();
scene.add(terrain.group);

const landmarks = new DubaiWorldLandmarks();
scene.add(landmarks.group);

// Photorealistic Rayleigh Atmospheric Sky Dome (Golden Arabian Horizon -> Deep Cobalt Zenith)
const skyCanvas = document.createElement('canvas');
skyCanvas.width = 16;
skyCanvas.height = 256;
const skyCtx = skyCanvas.getContext('2d')!;
const skyTex = new THREE.CanvasTexture(skyCanvas);
skyTex.colorSpace = THREE.SRGBColorSpace;
const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false });
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(85000, 32, 24), skyMat);
scene.add(skyDome);

// Real-time PMREMGenerator Environment Map so glass skyscrapers & titanium F-22 reflect the real Arabian sky & sun!
const pmremGen = new THREE.PMREMGenerator(renderer);
pmremGen.compileEquirectangularShader();
let envRT: THREE.WebGLRenderTarget | null = null;

function paintSkyDome(zenith: string, mid: string, horizon: string, ground: string) {
  const g = skyCtx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, zenith);
  g.addColorStop(0.38, mid);
  g.addColorStop(0.50, horizon);
  g.addColorStop(0.55, ground);
  g.addColorStop(1.0, ground);
  skyCtx.fillStyle = g;
  skyCtx.fillRect(0, 0, 16, 256);
  skyTex.needsUpdate = true;

  // Rebuild PBR reflection cubemap from the sky dome texture!
  const envScene = new THREE.Scene();
  const envSphere = new THREE.Mesh(
    new THREE.SphereGeometry(50, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide }),
  );
  envScene.add(envSphere);
  // Bright Arabian sun glare disc inside the reflection environment
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(6, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff8e7 }),
  );
  sunDisc.position.set(22, 26, 15);
  envScene.add(sunDisc);

  if (envRT) envRT.dispose();
  envRT = pmremGen.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
}

// Dynamic Wingtip Vapor Trails (2 crisp ribbon lines trailing behind the fighter's wingtips!)
const TRAIL_PTS = 48;
function makeVaporTrail() {
  const pos = new Float32Array(TRAIL_PTS * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  scene.add(line);
  return { line, geo, pts: pos, initialized: false };
}
const leftTrail = makeVaporTrail();
const rightTrail = makeVaporTrail();

function resetTrails() {
  leftTrail.initialized = false;
  rightTrail.initialized = false;
}

function updateVaporTrail(trail: ReturnType<typeof makeVaporTrail>, tipPos: THREE.Vector3, visible: boolean) {
  trail.line.visible = visible;
  const arr = trail.pts;
  if (!trail.initialized) {
    for (let i = 0; i < TRAIL_PTS; i++) {
      arr[i * 3] = tipPos.x;
      arr[i * 3 + 1] = tipPos.y;
      arr[i * 3 + 2] = tipPos.z;
    }
    trail.initialized = true;
  } else {
    for (let i = TRAIL_PTS - 1; i > 0; i--) {
      arr[i * 3] = arr[(i - 1) * 3];
      arr[i * 3 + 1] = arr[(i - 1) * 3 + 1];
      arr[i * 3 + 2] = arr[(i - 1) * 3 + 2];
    }
    arr[0] = tipPos.x;
    arr[1] = tipPos.y;
    arr[2] = tipPos.z;
  }
  trail.geo.attributes.position.needsUpdate = true;
}

// Simulation State
const hud = new CockpitHUD();
const audio = new FlightAudio();
let active = false;
let currentAircraftId: AircraftId = 'f22';
let currentTime: TimeOfDay = 'day';
let cameraMode: 'chase' | 'cockpit' | 'wingman' = 'chase';

let physics = new FlightPhysics('f22', SPAWN_PRESETS[1]);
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
    paintSkyDome('#1f63b8', '#7bb3e3', '#e8e0cc', '#d4c39e');
    scene.fog = new THREE.FogExp2(0xe6dec9, 0.000052);
    sunLight.color.setHex(0xfff6e5);
    sunLight.intensity = 2.45;
    hemiLight.color.setHex(0xdbeafe);
    hemiLight.groundColor.setHex(0xcab693);
    hemiLight.intensity = 0.92;
    landmarks.setNightMode(false);
    btn.textContent = '☀️ DAY';
  } else if (t === 'sunset') {
    paintSkyDome('#1e2952', '#a8556a', '#f59e6c', '#5c3c28');
    scene.fog = new THREE.FogExp2(0xec9b6b, 0.000056);
    sunLight.color.setHex(0xff944d);
    sunLight.intensity = 2.3;
    hemiLight.color.setHex(0xffb085);
    hemiLight.groundColor.setHex(0x5c3c28);
    hemiLight.intensity = 0.78;
    landmarks.setNightMode(true);
    btn.textContent = '🌅 SUNSET';
  } else {
    paintSkyDome('#030712', '#0b1529', '#1e293b', '#070b12');
    scene.fog = new THREE.FogExp2(0x0b1526, 0.000046);
    sunLight.color.setHex(0x6b8cc7);
    sunLight.intensity = 0.5;
    hemiLight.color.setHex(0x1e3a5f);
    hemiLight.groundColor.setHex(0x111827);
    hemiLight.intensity = 0.48;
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
  resetTrails();
  smoothCamPos.set(0, 0, 0);
  smoothCamTarget.set(0, 0, 0);
  active = true;
}

hud.onLaunch = launchFlight;
hud.onTeleport = (spawnId) => {
  const sp = SPAWN_PRESETS.find((s) => s.id === spawnId);
  if (!sp) return;
  physics.reset(currentAircraftId, sp);
  terrain.update(physics.position.x, physics.position.z, physics.position.y);
  resetTrails();
  smoothCamPos.set(0, 0, 0);
  smoothCamTarget.set(0, 0, 0);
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
mountAircraft('f22');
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

  // Sync 3D Aircraft Model + Directional Shadow Frustum + Twin Afterburners + Wingtip Vapor Trails
  skyDome.position.copy(physics.position);
  sunLight.target.position.set(physics.position.x, 0, physics.position.z);
  const sunOff = currentTime === 'sunset' ? [-2400, 900, 1100] : [1400, 2200, 1100];
  sunLight.position.set(physics.position.x + sunOff[0], sunOff[1], physics.position.z + sunOff[2]);
  if (aircraftModel) {
    aircraftModel.root.position.copy(physics.position);
    aircraftModel.root.quaternion.copy(physics.quaternion);
    aircraftModel.gearGroup.visible = physics.gearDown;

    if (aircraftModel.propeller) {
      aircraftModel.propeller.rotation.z += dt * (18 + physics.throttle * 65);
    }
    const abOn = physics.throttle > 0.35;
    const abScale = 0.55 + physics.throttle * 1.15 + Math.sin(elapsed * 48) * 0.09;
    for (const ab of aircraftModel.afterburners) {
      ab.visible = abOn;
      ab.scale.set(0.9, 0.9, abScale);
    }
    const strobeOn = Math.sin(elapsed * 8) > 0.85;
    for (const st of aircraftModel.strobes) st.visible = strobeOn;

    // Transonic Mach-1 vapor condensation cone
    if (aircraftModel.sonicCone) {
      const transonic = physics.mach > 0.9 && physics.mach < 1.12;
      aircraftModel.sonicCone.visible = transonic;
      if (transonic) {
        const pulse = 0.92 + Math.sin(elapsed * 30) * 0.08;
        aircraftModel.sonicCone.scale.set(pulse, pulse, 1);
      }
    }

    // Dynamic FOV kick at high speed / afterburner
    const targetFov = 58 + Math.min(14, (physics.airspeedKt / 750) * 14);
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }

    // Wingtip vapor ribbons during high-speed flight & banking turns
    const [lt, rt] = physics.spec.wingtipOffsets;
    const lWorld = new THREE.Vector3(...lt).applyQuaternion(physics.quaternion).add(physics.position);
    const rWorld = new THREE.Vector3(...rt).applyQuaternion(physics.quaternion).add(physics.position);
    const showTrails = !physics.onGround && physics.airspeedKt > 180;
    updateVaporTrail(leftTrail, lWorld, showTrails);
    updateVaporTrail(rightTrail, rWorld, showTrails);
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
