import * as THREE from 'three';

export type AircraftId = 'f22' | 'f16' | 'a380' | 'c172';

export interface AircraftSpec {
  id: AircraftId;
  name: string;
  tagline: string;
  role: string;
  wingspanM: number;
  lengthM: number;
  massKg: number;
  wingAreaM2: number;
  maxThrustN: number;
  stallSpeedKt: number;
  cruiseSpeedKt: number;
  maxSpeedKt: number;
  pitchRate: number;
  rollRate: number;
  yawRate: number;
  gearHeightM: number;
  cockpitOffset: [number, number, number];
  chaseDistance: number;
  chaseHeight: number;
  wingtipOffsets: [[number, number, number], [number, number, number]];
  retractableGear: boolean;
  engineType: 'jet_heavy' | 'prop' | 'jet_fighter';
}

export const AIRCRAFT_SPECS: Record<AircraftId, AircraftSpec> = {
  f22: {
    id: 'f22',
    name: 'F-22A Raptor',
    tagline: '5th-Gen Stealth Air Superiority Fighter · Twin Vectoring Afterburners · Mach 2.0',
    role: 'Stealth Fighter Jet',
    wingspanM: 13.56,
    lengthM: 18.92,
    massKg: 19700,
    wingAreaM2: 78.04,
    maxThrustN: 312000,
    stallSpeedKt: 105,
    cruiseSpeedKt: 480,
    maxSpeedKt: 1120,
    pitchRate: 1.75,
    rollRate: 2.95,
    yawRate: 0.95,
    gearHeightM: 2.3,
    cockpitOffset: [0, 1.25, -4.6],
    chaseDistance: 30,
    chaseHeight: 7.2,
    wingtipOffsets: [[-6.78, 0.05, 2.8], [6.78, 0.05, 2.8]],
    retractableGear: true,
    engineType: 'jet_fighter',
  },
  f16: {
    id: 'f16',
    name: 'F-16C Fighting Falcon',
    tagline: 'Agile Supersonic Multirole Fighter · 9G Razor-Sharp Handling',
    role: 'Supersonic Fighter',
    wingspanM: 9.96,
    lengthM: 15.06,
    massKg: 12000,
    wingAreaM2: 27.87,
    maxThrustN: 129000,
    stallSpeedKt: 112,
    cruiseSpeedKt: 420,
    maxSpeedKt: 880,
    pitchRate: 1.65,
    rollRate: 2.75,
    yawRate: 0.9,
    gearHeightM: 2.1,
    cockpitOffset: [0, 1.05, -2.8],
    chaseDistance: 26,
    chaseHeight: 6.2,
    wingtipOffsets: [[-4.98, 0.05, 2.7], [4.98, 0.05, 2.7]],
    retractableGear: true,
    engineType: 'jet_fighter',
  },
  a380: {
    id: 'a380',
    name: 'Emirates Airbus A380-800',
    tagline: 'Flagship Double-Deck Superjumbo · 79.75m Wingspan',
    role: 'Heavy Airliner',
    wingspanM: 79.75,
    lengthM: 72.7,
    massKg: 380000,
    wingAreaM2: 845,
    maxThrustN: 1380000,
    stallSpeedKt: 122,
    cruiseSpeedKt: 320,
    maxSpeedKt: 510,
    pitchRate: 0.55,
    rollRate: 0.72,
    yawRate: 0.35,
    gearHeightM: 5.4,
    cockpitOffset: [0, 3.8, -28.5],
    chaseDistance: 118,
    chaseHeight: 26,
    wingtipOffsets: [[-39.8, 1.2, 13.5], [39.8, 1.2, 13.5]],
    retractableGear: true,
    engineType: 'jet_heavy',
  },
  c172: {
    id: 'c172',
    name: 'Cessna 172 Skyhawk',
    tagline: 'Agile Sightseeing Trainer · Fly Through Dubai Frame',
    role: 'Light Prop',
    wingspanM: 11.0,
    lengthM: 8.28,
    massKg: 1110,
    wingAreaM2: 16.2,
    maxThrustN: 3400,
    stallSpeedKt: 48,
    cruiseSpeedKt: 118,
    maxSpeedKt: 162,
    pitchRate: 1.05,
    rollRate: 1.45,
    yawRate: 0.75,
    gearHeightM: 1.65,
    cockpitOffset: [0, 0.72, -0.6],
    chaseDistance: 20,
    chaseHeight: 5.2,
    wingtipOffsets: [[-5.5, 1.0, -0.5], [5.5, 1.0, -0.5]],
    retractableGear: false,
    engineType: 'prop',
  },
};

export interface BuiltAircraft {
  root: THREE.Group;
  gearGroup: THREE.Group;
  propeller?: THREE.Object3D;
  afterburners: THREE.Group[];
  strobes: THREE.Mesh[];
  sonicCone?: THREE.Mesh;
}

// High-Resolution Procedural Aerospace Titanium Panel-Line, Have-Glass Camo & Rivet Texture
function makeStealthPanelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7e8b99';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle Have-Glass V two-tone stealth camouflage patches
  ctx.fillStyle = '#637180';
  ctx.beginPath();
  ctx.moveTo(0, 80);
  ctx.lineTo(220, 40);
  ctx.lineTo(310, 210);
  ctx.lineTo(120, 290);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(290, 260);
  ctx.lineTo(512, 220);
  ctx.lineTo(512, 460);
  ctx.lineTo(240, 420);
  ctx.closePath();
  ctx.fill();

  // Crisp aerospace panel seams & sawtooth stealth access hatches
  ctx.strokeStyle = 'rgba(22, 30, 40, 0.55)';
  ctx.lineWidth = 1.5;
  for (let y = 32; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 32; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  // Subtle metallic highlight edges next to panel seams
  ctx.strokeStyle = 'rgba(220, 232, 245, 0.25)';
  ctx.lineWidth = 1;
  for (let y = 34; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.18, 0.18);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeAfterburnerPlume(scale = 1): THREE.Group {
  const g = new THREE.Group();
  // Outer translucent blue-violet plasma cone
  const outerGeo = new THREE.ConeGeometry(0.56 * scale, 6.5 * scale, 16, 1, true);
  outerGeo.rotateX(Math.PI / 2);
  outerGeo.translate(0, 0, 3.25 * scale);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x3b82f6,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  g.add(new THREE.Mesh(outerGeo, outerMat));

  // Inner hot white-gold core + Mach shock diamonds!
  const innerGeo = new THREE.ConeGeometry(0.34 * scale, 4.2 * scale, 14);
  innerGeo.rotateX(Math.PI / 2);
  innerGeo.translate(0, 0, 2.1 * scale);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  g.add(new THREE.Mesh(innerGeo, innerMat));

  const diamondMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false });
  for (let i = 0; i < 3; i++) {
    const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.24 * scale * (1 - i * 0.2)), diamondMat);
    d.scale.set(0.9, 0.9, 1.8);
    d.position.z = (1.1 + i * 1.25) * scale;
    g.add(d);
  }
  return g;
}

export function buildAircraftMesh(id: AircraftId): BuiltAircraft {
  const root = new THREE.Group();
  const gearGroup = new THREE.Group();
  const strobes: THREE.Mesh[] = [];
  const afterburners: THREE.Group[] = [];
  let propeller: THREE.Object3D | undefined;

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.35, roughness: 0.28 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.22 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.92, roughness: 0.08 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.3, roughness: 0.35 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.25 });

  const addNavLights = (wingHalfSpan: number, wingY: number, wingZ: number, size: number) => {
    const redL = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
    redL.position.set(-wingHalfSpan, wingY, wingZ);
    root.add(redL);

    const grnL = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22ff44 }));
    grnL.position.set(wingHalfSpan, wingY, wingZ);
    root.add(grnL);

    const stL = new THREE.Mesh(new THREE.SphereGeometry(size * 0.95, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    stL.position.set(-wingHalfSpan, wingY + size * 0.4, wingZ + size);
    const stR = stL.clone();
    stR.position.x = wingHalfSpan;
    root.add(stL, stR);
    strobes.push(stL, stR);
  };

  if (id === 'f22') {
    // True 1:1 Scale F-22A Raptor Stealth Fighter with Aerospace Titanium Panel-Line PBR Material
    const panelTex = makeStealthPanelTexture();
    const stealthLight = new THREE.MeshStandardMaterial({
      map: panelTex,
      color: 0xa2b0bf,
      metalness: 0.78,
      roughness: 0.26,
      envMapIntensity: 1.9,
    });
    const stealthDark = new THREE.MeshStandardMaterial({
      map: panelTex,
      color: 0x627080,
      metalness: 0.82,
      roughness: 0.22,
      envMapIntensity: 1.9,
    });
    const nozzleMat = new THREE.MeshStandardMaterial({
      color: 0x262e3a,
      metalness: 0.94,
      roughness: 0.2,
      envMapIntensity: 1.8,
    });
    const goldCanopy = new THREE.MeshStandardMaterial({
      color: 0xd49635,
      metalness: 0.96,
      roughness: 0.06,
      envMapIntensity: 2.2,
      transparent: true,
      opacity: 0.88,
    });

    // Chined faceted stealth fuselage spine
    const fuseShape = new THREE.Shape();
    fuseShape.moveTo(0, -9.4);
    fuseShape.lineTo(1.15, -5.0);
    fuseShape.lineTo(2.15, -1.5);
    fuseShape.lineTo(2.1, 6.2);
    fuseShape.lineTo(1.45, 7.6);
    fuseShape.lineTo(-1.45, 7.6);
    fuseShape.lineTo(-2.1, 6.2);
    fuseShape.lineTo(-2.15, -1.5);
    fuseShape.lineTo(-1.15, -5.0);
    fuseShape.closePath();
    const fuseGeo = new THREE.ExtrudeGeometry(fuseShape, { depth: 1.05, bevelEnabled: true, bevelThickness: 0.32, bevelSize: 0.28, bevelSegments: 2 });
    fuseGeo.rotateX(Math.PI / 2);
    const fuse = new THREE.Mesh(fuseGeo, stealthLight);
    fuse.position.y = 0.55;
    root.add(fuse);

    // Sleek stealth radome nose cone
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.12, 4.8, 6), stealthDark);
    nose.rotation.x = -Math.PI / 2;
    nose.scale.set(1.15, 1.0, 0.55);
    nose.position.set(0, 0.12, -9.8);
    root.add(nose);

    // Sculpted caretaker air intakes (left & right)
    for (const sx of [-1, 1]) {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.82, 4.6), stealthDark);
      intake.position.set(sx * 1.48, -0.08, -2.0);
      root.add(intake);
      const duct = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.65), new THREE.MeshBasicMaterial({ color: 0x090d14 }));
      duct.position.set(sx * 1.48, -0.08, -4.32);
      duct.rotation.y = Math.PI;
      root.add(duct);
    }

    // Gold-tinted frameless stealth bubble canopy + pilot helmet inside
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.76, 18, 14), goldCanopy);
    canopy.scale.set(0.95, 0.78, 3.15);
    canopy.position.set(0, 0.86, -4.4);
    root.add(canopy);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3 }));
    helmet.position.set(0, 0.85, -4.5);
    root.add(helmet);

    // Iconic F-22 Diamond-Trapezoid Stealth Wings (13.56m span!)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(1.7, -1.8);
    wingShape.lineTo(6.78, 2.2);
    wingShape.lineTo(6.78, 3.35);
    wingShape.lineTo(1.7, 4.6);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.06, bevelSegments: 1 });
    wingGeo.rotateX(Math.PI / 2);

    const rWing = new THREE.Mesh(wingGeo, stealthLight);
    rWing.position.y = 0.12;
    root.add(rWing);
    const lWing = rWing.clone();
    lWing.scale.x = -1;
    root.add(lWing);

    // Swept horizontal stabilators
    const stabShape = new THREE.Shape();
    stabShape.moveTo(1.4, 5.1);
    stabShape.lineTo(4.3, 6.8);
    stabShape.lineTo(4.1, 8.2);
    stabShape.lineTo(1.4, 7.6);
    stabShape.closePath();
    const stabGeo = new THREE.ExtrudeGeometry(stabShape, { depth: 0.12, bevelEnabled: false });
    stabGeo.rotateX(Math.PI / 2);
    const rStab = new THREE.Mesh(stabGeo, stealthDark);
    rStab.position.y = 0.08;
    root.add(rStab);
    const lStab = rStab.clone();
    lStab.scale.x = -1;
    root.add(lStab);

    // Twin Outward-Canted Stealth Vertical Tailfins (28° cant — unmistakable F-22 silhouette!)
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(3.4, 0);
    finShape.lineTo(4.5, 2.85);
    finShape.lineTo(2.4, 2.85);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.12, bevelEnabled: false });
    finGeo.rotateY(-Math.PI / 2);

    for (const sx of [-1, 1]) {
      const fin = new THREE.Mesh(finGeo, stealthDark);
      fin.position.set(sx * 1.45, 0.55, 3.6);
      fin.rotation.z = sx * -0.46; // 26° outward stealth cant!
      root.add(fin);
    }

    // Twin 2D Thrust-Vectoring Rectangular Nozzles + Glowing Mach-Diamond Afterburners!
    for (const sx of [-0.72, 0.72]) {
      const nozzle = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.65, 1.4), nozzleMat);
      nozzle.position.set(sx, 0.08, 7.9);
      root.add(nozzle);

      const ab = makeAfterburnerPlume(1.0);
      ab.position.set(sx, 0.08, 8.55);
      root.add(ab);
      afterburners.push(ab);
    }

    // Retractable tricycle gear
    for (const [gx, gz] of [[0, -5.6], [-1.7, 1.5], [1.7, 1.5]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.7, 8), silverMat);
      leg.position.set(gx, -1.25, gz);
      gearGroup.add(leg);
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10), tireMat);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(gx, -2.05, gz);
      gearGroup.add(wh);
    }
    root.add(gearGroup);
    addNavLights(6.78, 0.14, 2.75, 0.18);
  } else if (id === 'f16') {
    const jetGrey = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.32 });
    const darkGrey = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.28 });
    const goldCanopy = new THREE.MeshStandardMaterial({ color: 0x92400e, metalness: 0.92, roughness: 0.08 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, 11.2, 16), jetGrey);
    body.rotation.x = Math.PI / 2;
    body.scale.set(1.3, 1.0, 0.85);
    root.add(body);

    const radome = new THREE.Mesh(new THREE.ConeGeometry(0.72, 4.2, 16), darkGrey);
    radome.rotation.x = -Math.PI / 2;
    radome.position.set(0, 0, -7.7);
    root.add(radome);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12), goldCanopy);
    canopy.scale.set(0.85, 0.85, 2.8);
    canopy.position.set(0, 0.62, -3.2);
    root.add(canopy);

    const wShape = new THREE.Shape();
    wShape.moveTo(0, -1.8);
    wShape.lineTo(4.98, 2.2);
    wShape.lineTo(4.98, 3.3);
    wShape.lineTo(0, 3.0);
    wShape.closePath();
    const wGeo = new THREE.ExtrudeGeometry(wShape, { depth: 0.16, bevelEnabled: false });
    wGeo.rotateX(Math.PI / 2);
    const rw = new THREE.Mesh(wGeo, jetGrey);
    root.add(rw);
    const lw = rw.clone();
    lw.scale.x = -1;
    root.add(lw);

    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.2, 2.6), darkGrey);
    vTail.position.set(0, 1.85, 4.2);
    root.add(vTail);
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 1.7), darkGrey);
    hStab.position.set(0, 0, 5.1);
    root.add(hStab);

    const ab = makeAfterburnerPlume(1.1);
    ab.position.set(0, 0, 5.8);
    root.add(ab);
    afterburners.push(ab);

    for (const [gx, gz] of [[0, -4.2], [-1.3, 1.4], [1.3, 1.4]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 6), silverMat);
      leg.position.set(gx, -1.1, gz);
      gearGroup.add(leg);
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10), tireMat);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(gx, -1.85, gz);
      gearGroup.add(wh);
    }
    root.add(gearGroup);
    addNavLights(4.98, 0.08, 2.6, 0.18);
  } else if (id === 'a380') {
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 54, 24), whiteMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.scale.set(1.0, 1.0, 1.18);
    root.add(fuse);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(3.6, 20, 16), whiteMat);
    nose.scale.set(1.0, 1.15, 2.5);
    nose.position.set(0, -0.2, -27);
    root.add(nose);

    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(3.6, 17, 20), whiteMat);
    tailCone.rotation.x = Math.PI / 2;
    tailCone.position.set(0, 0.7, 35.5);
    root.add(tailCone);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.3, 3.8), darkGlass);
    cockpit.position.set(0, 1.7, -30.5);
    root.add(cockpit);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.55, 48), goldMat);
    stripe.position.set(0, -1.6, 0);
    root.add(stripe);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, -9);
    wingShape.lineTo(39.8, 12);
    wingShape.lineTo(39.8, 16.5);
    wingShape.lineTo(0, 7.5);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.9, bevelEnabled: false });
    wingGeo.rotateX(Math.PI / 2);
    const rWing = new THREE.Mesh(wingGeo, silverMat);
    rWing.position.set(0, -1.3, 0);
    rWing.rotation.z = 0.06;
    root.add(rWing);
    const lWing = rWing.clone();
    lWing.scale.x = -1;
    lWing.rotation.z = -0.06;
    root.add(lWing);

    const engGeo = new THREE.CylinderGeometry(1.75, 1.55, 6.2, 16);
    engGeo.rotateX(Math.PI / 2);
    for (const [ex, ez] of [[-14, -2.5], [14, -2.5], [-26, 4.5], [26, 4.5]]) {
      const eng = new THREE.Mesh(engGeo, whiteMat);
      eng.position.set(ex, -3.1, ez);
      root.add(eng);
    }

    const vTailShape = new THREE.Shape();
    vTailShape.moveTo(0, 0);
    vTailShape.lineTo(13, 0);
    vTailShape.lineTo(18, 15.5);
    vTailShape.lineTo(10.5, 15.5);
    vTailShape.closePath();
    const vTailGeo = new THREE.ExtrudeGeometry(vTailShape, { depth: 0.7, bevelEnabled: false });
    vTailGeo.rotateY(-Math.PI / 2);
    const vTail = new THREE.Mesh(vTailGeo, redMat);
    vTail.position.set(0.35, 2.8, 25);
    root.add(vTail);

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(28, 0.55, 5.2), silverMat);
    hStab.position.set(0, 2.2, 34);
    root.add(hStab);

    const strutGeo = new THREE.CylinderGeometry(0.28, 0.28, 3.2, 8);
    const wheelGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.55, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const [gx, gz] of [[0, -25], [-6.5, 2], [6.5, 2]]) {
      const st = new THREE.Mesh(strutGeo, silverMat);
      st.position.set(gx, -3.8, gz);
      gearGroup.add(st);
      const wh = new THREE.Mesh(wheelGeo, tireMat);
      wh.position.set(gx, -5.0, gz);
      gearGroup.add(wh);
    }
    root.add(gearGroup);
    addNavLights(39.8, 1.2, 13.5, 0.75);
  } else {
    const navyMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.35, roughness: 0.35 });
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.35, 3.2), whiteMat);
    cabin.position.set(0, 0.2, -0.4);
    root.add(cabin);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.65, 2.0), darkGlass);
    glass.position.set(0, 0.55, -0.65);
    root.add(glass);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.9, 1.65), whiteMat);
    nose.position.set(0, 0.05, -2.75);
    root.add(nose);
    const tailBoom = new THREE.Mesh(new THREE.ConeGeometry(0.68, 4.4, 8), whiteMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 0.2, 3.3);
    root.add(tailBoom);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.16, 1.55), whiteMat);
    wing.position.set(0, 0.98, -0.5);
    root.add(wing);
    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.65, 1.15), navyMat);
    vTail.position.set(0, 1.1, 4.7);
    root.add(vTail);
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.8), whiteMat);
    hStab.position.set(0, 0.35, 4.8);
    root.add(hStab);

    const propGroup = new THREE.Group();
    propGroup.position.set(0, 0.08, -3.62);
    propGroup.add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.04), tireMat));
    propGroup.add(
      new THREE.Mesh(
        new THREE.CircleGeometry(0.95, 20),
        new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.22, side: THREE.DoubleSide }),
      ),
    );
    root.add(propGroup);
    propeller = propGroup;

    for (const [gx, gz] of [[0, -2.8], [-1.15, 0.1], [1.15, 0.1]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), silverMat);
      leg.position.set(gx, -0.85, gz);
      gearGroup.add(leg);
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 10), tireMat);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(gx, -1.4, gz);
      gearGroup.add(wh);
    }
    root.add(gearGroup);
    addNavLights(5.5, 1.0, -0.5, 0.16);
  }

  // Transonic Mach-1 Condensation Vapor Cone around Fighter Jets!
  let sonicCone: THREE.Mesh | undefined;
  if (id === 'f22' || id === 'f16') {
    const scGeo = new THREE.ConeGeometry(7.2, 6.5, 28, 1, true);
    scGeo.rotateX(-Math.PI / 2);
    const scMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    sonicCone = new THREE.Mesh(scGeo, scMat);
    sonicCone.position.set(0, 0.2, 1.5);
    sonicCone.visible = false;
    root.add(sonicCone);
  }

  return { root, gearGroup, propeller, afterburners, strobes, sonicCone };
}
