import * as THREE from 'three';

export type AircraftId = 'a380' | 'c172' | 'f16';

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
  retractableGear: boolean;
  engineType: 'jet_heavy' | 'prop' | 'jet_fighter';
}

export const AIRCRAFT_SPECS: Record<AircraftId, AircraftSpec> = {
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
    retractableGear: false,
    engineType: 'prop',
  },
  f16: {
    id: 'f16',
    name: 'F-16C Fighting Falcon',
    tagline: 'Supersonic Afterburner Fighter · Mach 1.5 Over Burj Khalifa',
    role: 'Supersonic Jet',
    wingspanM: 9.96,
    lengthM: 15.06,
    massKg: 12000,
    wingAreaM2: 27.87,
    maxThrustN: 129000,
    stallSpeedKt: 112,
    cruiseSpeedKt: 420,
    maxSpeedKt: 880,
    pitchRate: 1.55,
    rollRate: 2.65,
    yawRate: 0.9,
    gearHeightM: 2.1,
    cockpitOffset: [0, 1.05, -2.8],
    chaseDistance: 27,
    chaseHeight: 6.5,
    retractableGear: true,
    engineType: 'jet_fighter',
  },
};

export interface BuiltAircraft {
  root: THREE.Group;
  gearGroup: THREE.Group;
  propeller?: THREE.Object3D;
  afterburner?: THREE.Mesh;
  strobes: THREE.Mesh[];
  leftAileron?: THREE.Object3D;
  rightAileron?: THREE.Object3D;
}

export function buildAircraftMesh(id: AircraftId): BuiltAircraft {
  const root = new THREE.Group();
  const gearGroup = new THREE.Group();
  const strobes: THREE.Mesh[] = [];
  let propeller: THREE.Object3D | undefined;
  let afterburner: THREE.Mesh | undefined;

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.35, roughness: 0.28 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.25 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.1 });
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

  if (id === 'a380') {
    // True 1:1 Scale Emirates Airbus A380-800 (72.7m length, 79.75m wingspan, nose pointing -Z)
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 54, 24), whiteMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.scale.set(1.0, 1.0, 1.18); // Tall double-deck oval cross-section
    root.add(fuse);

    // Nose cone & tail cone
    const nose = new THREE.Mesh(new THREE.SphereGeometry(3.6, 20, 16), whiteMat);
    nose.scale.set(1.0, 1.15, 2.5);
    nose.position.set(0, -0.2, -27);
    root.add(nose);

    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(3.6, 17, 20), whiteMat);
    tailCone.rotation.x = Math.PI / 2;
    tailCone.position.set(0, 0.7, 35.5);
    root.add(tailCone);

    // Cockpit wraparound windshield
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.3, 3.8), darkGlass);
    cockpit.position.set(0, 1.7, -30.5);
    root.add(cockpit);

    // Emirates Gold belly stripe & red tail livery
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.55, 48), goldMat);
    stripe.position.set(0, -1.6, 0);
    root.add(stripe);

    // Swept Main Wings (79.75m span!)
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
    rWing.rotation.z = 0.06; // subtle dihedral
    root.add(rWing);

    const lWing = rWing.clone();
    lWing.scale.x = -1;
    lWing.rotation.z = -0.06;
    root.add(lWing);

    // 4 Under-wing Trent 900 Turbofan Engines
    const engGeo = new THREE.CylinderGeometry(1.75, 1.55, 6.2, 16);
    engGeo.rotateX(Math.PI / 2);
    const fanGeo = new THREE.CircleGeometry(1.5, 16);
    const fanMat = new THREE.MeshBasicMaterial({ color: 0x111827 });

    for (const [ex, ez] of [[-14, -2.5], [14, -2.5], [-26, 4.5], [26, 4.5]]) {
      const eng = new THREE.Mesh(engGeo, whiteMat);
      eng.position.set(ex, -3.1, ez);
      root.add(eng);
      const fan = new THREE.Mesh(fanGeo, fanMat);
      fan.position.set(ex, -3.1, ez - 3.12);
      fan.rotation.y = Math.PI;
      root.add(fan);
    }

    // Iconic Emirates Tall Vertical Tailfin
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

    // Horizontal Stabilizers
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(28, 0.55, 5.2), silverMat);
    hStab.position.set(0, 2.2, 34);
    root.add(hStab);

    // Retractable Landing Gear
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
  } else if (id === 'c172') {
    // True 1:1 Scale Cessna 172 Skyhawk (11m wingspan, 8.28m length)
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

    // High-mounted straight wing (11.0m span)
    const wing = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.16, 1.55), whiteMat);
    wing.position.set(0, 0.98, -0.5);
    root.add(wing);

    const wingTipL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 1.56), navyMat);
    wingTipL.position.set(-5.3, 0.98, -0.5);
    const wingTipR = wingTipL.clone();
    wingTipR.position.x = 5.3;
    root.add(wingTipL, wingTipR);

    // Classic Cessna diagonal wing struts
    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 6), silverMat);
      strut.position.set(sx * 1.8, 0.35, -0.5);
      strut.rotation.z = sx * -1.05;
      root.add(strut);
    }

    // Tailfin & Horizontal Stabilizer
    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.65, 1.15), navyMat);
    vTail.position.set(0, 1.1, 4.7);
    root.add(vTail);
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.8), whiteMat);
    hStab.position.set(0, 0.35, 4.8);
    root.add(hStab);

    // Spinning Nose Propeller + translucent blur disc
    const propGroup = new THREE.Group();
    propGroup.position.set(0, 0.08, -3.62);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.04), tireMat);
    propGroup.add(blade);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 20),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.22, side: THREE.DoubleSide }),
    );
    propGroup.add(disc);
    root.add(propGroup);
    propeller = propGroup;

    // Fixed Tricycle Gear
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
  } else {
    // True 1:1 Scale F-16C Fighting Falcon (9.96m wingspan, 15.06m length)
    const jetGrey = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.35 });
    const darkGrey = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
    const goldCanopy = new THREE.MeshStandardMaterial({ color: 0x92400e, metalness: 0.92, roughness: 0.08 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, 11.2, 14), jetGrey);
    body.rotation.x = Math.PI / 2;
    body.scale.set(1.3, 1.0, 0.85);
    root.add(body);

    const radome = new THREE.Mesh(new THREE.ConeGeometry(0.72, 4.2, 14), darkGrey);
    radome.rotation.x = -Math.PI / 2;
    radome.position.set(0, 0, -7.7);
    root.add(radome);

    // Bubble canopy
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), goldCanopy);
    canopy.scale.set(0.85, 0.85, 2.8);
    canopy.position.set(0, 0.62, -3.2);
    root.add(canopy);

    // Swept fighter wings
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

    // Tall F-16 vertical tailfin + horizontal stabilators
    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.2, 2.6), darkGrey);
    vTail.position.set(0, 1.85, 4.2);
    root.add(vTail);
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 1.7), darkGrey);
    hStab.position.set(0, 0, 5.1);
    root.add(hStab);

    // Glowing Dynamic Afterburner Exhaust Cone
    const abGeo = new THREE.ConeGeometry(0.62, 5.2, 14);
    abGeo.rotateX(Math.PI / 2);
    const abMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
    afterburner = new THREE.Mesh(abGeo, abMat);
    afterburner.position.set(0, 0, 8.2);
    root.add(afterburner);

    // Retractable gear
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
  }

  return { root, gearGroup, propeller, afterburner, strobes };
}
