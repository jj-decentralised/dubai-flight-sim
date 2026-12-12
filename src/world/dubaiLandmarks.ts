import * as THREE from 'three';
import { latLonToWorld } from './geo';

function makeGlassTexture(baseHex: string, windowHex: string, litRatio = 0.35): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 256);

  // Horizontal floor spandrels & glass curtain-wall mullions
  for (let y = 0; y < 256; y += 12) {
    ctx.fillStyle = 'rgba(10, 18, 28, 0.55)';
    ctx.fillRect(0, y, 128, 3);
    for (let x = 2; x < 128; x += 10) {
      const lit = Math.sin(x * 13.7 + y * 29.3) * 0.5 + 0.5 < litRatio;
      ctx.fillStyle = lit ? windowHex : 'rgba(180, 215, 240, 0.25)';
      ctx.fillRect(x, y + 3, 7, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRunwayTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2c2f33';
  ctx.fillRect(0, 0, 256, 1024);

  // Tire skid darkening in touchdown zones
  const g = ctx.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.18, 'rgba(10,10,12,0.45)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.08)');
  g.addColorStop(0.82, 'rgba(10,10,12,0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(40, 0, 176, 1024);

  // Side edge lines
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(10, 0, 5, 1024);
  ctx.fillRect(241, 0, 5, 1024);

  // Dashed centerline
  for (let y = 70; y < 954; y += 44) {
    ctx.fillRect(125, y, 6, 26);
  }

  // Threshold piano keys (both ends)
  for (let x = 24; x <= 216; x += 24) {
    ctx.fillRect(x, 12, 12, 42);
    ctx.fillRect(x, 970, 12, 42);
  }

  // Runway numbers (12R / 30L)
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('30L', 128, 945);
  ctx.save();
  ctx.translate(128, 84);
  ctx.rotate(Math.PI);
  ctx.fillText('12R', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class DubaiWorldLandmarks {
  public group = new THREE.Group();
  public beacons: THREE.Mesh[] = [];
  public ainDubaiWheel: THREE.Group | null = null;
  private glassMaterials: THREE.MeshStandardMaterial[] = [];

  constructor() {
    this.buildBurjKhalifa();
    this.buildBurjAlArab();
    this.buildDubaiFrame();
    this.buildMuseumOfTheFuture();
    this.buildAtlantisPalm();
    this.buildAinDubai();
    this.buildDXBAirport();
    this.buildRealDensitySkyline();
  }

  public setNightMode(isNight: boolean) {
    for (const m of this.glassMaterials) {
      m.emissiveIntensity = isNight ? 0.85 : 0.08;
    }
  }

  public update(elapsed: number) {
    // Blink red aviation obstruction beacons
    const blink = Math.sin(elapsed * 3.5) > 0.25 ? 1.8 : 0.2;
    for (const b of this.beacons) {
      (b.material as THREE.MeshBasicMaterial).color.setRGB(blink, 0.08, 0.08);
    }
    if (this.ainDubaiWheel) {
      this.ainDubaiWheel.rotation.z = elapsed * 0.05;
    }
  }

  private addBeacon(x: number, y: number, z: number, radius = 3.2) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2222 }),
    );
    m.position.set(x, y, z);
    this.group.add(m);
    this.beacons.push(m);
  }

  // 1. BURJ KHALIFA — 828m tall exact Y-shaped stepped megatall spire at 25.1972°N, 55.2744°E
  private buildBurjKhalifa() {
    const pos = latLonToWorld(25.1972, 55.2744);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);

    const glassTex = makeGlassTexture('#6d859e', '#dceeff', 0.45);
    glassTex.repeat.set(3, 10);
    const mat = new THREE.MeshStandardMaterial({
      map: glassTex,
      metalness: 0.72,
      roughness: 0.22,
      emissive: new THREE.Color('#6fb8ff'),
      emissiveIntensity: 0.1,
    });
    this.glassMaterials.push(mat);

    // Central hexagonal core rising to 600m
    const core = new THREE.Mesh(new THREE.CylinderGeometry(11, 24, 600, 6), mat);
    core.position.y = 300;
    root.add(core);

    // Iconic 3-wing Y-plan with spiraling setbacks every ~32m!
    for (let wing = 0; wing < 3; wing++) {
      const ang = (wing * Math.PI * 2) / 3 + 0.3;
      const tiers = 7;
      for (let t = 0; t < tiers; t++) {
        const h = 580 - t * 68 - wing * 22;
        if (h < 90) continue;
        const dist = 16 + (tiers - 1 - t) * 7.2;
        const r = 10.5 + (tiers - 1 - t) * 1.1;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, h, 8), mat);
        seg.position.set(Math.cos(ang) * dist, h / 2, Math.sin(ang) * dist);
        root.add(seg);
      }
    }

    // Upper tapered glass tower (600m -> 740m) + Iconic Steel Spire (740m -> 828m)
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 11, 140, 8), mat);
    upper.position.y = 670;
    root.add(upper);

    const spireMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 3.8, 88, 8), spireMat);
    spire.position.y = 784;
    root.add(spire);

    this.group.add(root);
    this.addBeacon(pos.x, 830, pos.z, 4.5);
  }

  // 2. BURJ AL ARAB — 321m tall iconic curved sail hotel at 25.1412°N, 55.1853°E
  private buildBurjAlArab() {
    const pos = latLonToWorld(25.1412, 55.1853);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = 0.65;

    // Island plinth
    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(72, 84, 7, 16),
      new THREE.MeshLambertMaterial({ color: 0xd8c7a3 }),
    );
    island.position.y = 3.5;
    root.add(island);

    // Sail silhouette built from stacked tapering elliptical ribs (0m -> 280m)
    const sailMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.35,
      metalness: 0.15,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.08,
    });
    this.glassMaterials.push(sailMat);

    for (let i = 0; i < 16; i++) {
      const f = i / 15;
      const h = 18;
      const w = Math.sin(f * Math.PI * 0.85 + 0.18) * 38 + 10;
      const d = (1 - f * 0.55) * 44;
      const slice = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sailMat);
      slice.position.set(0, 10 + i * 17.5, -f * 14);
      root.add(slice);
    }

    // Diagonal steel exoskeleton spine & 321m mast
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 3.5, 321, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.25 }),
    );
    mast.position.set(0, 160.5, -24);
    root.add(mast);

    // Iconic cantilevered helipad at 212m!
    const heli = new THREE.Mesh(
      new THREE.CylinderGeometry(13, 12, 2.5, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
    );
    heli.position.set(0, 212, 28);
    root.add(heli);

    this.group.add(root);
    this.addBeacon(pos.x, 324, pos.z, 3.2);
  }

  // 3. DUBAI FRAME — 150m tall × 93m wide hollow golden frame (FLY RIGHT THROUGH IT!)
  private buildDubaiFrame() {
    const pos = latLonToWorld(25.2355, 55.3003);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = -0.52;

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe5b84b,
      metalness: 0.85,
      roughness: 0.22,
      emissive: new THREE.Color('#b45309'),
      emissiveIntensity: 0.15,
    });
    this.glassMaterials.push(goldMat);

    // Two 150m vertical pillars separated by 93m clear opening!
    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(16, 150, 16), goldMat);
    leftPillar.position.set(-46.5, 75, 0);
    root.add(leftPillar);

    const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(16, 150, 16), goldMat);
    rightPillar.position.set(46.5, 75, 0);
    root.add(rightPillar);

    // Top 109m sky-bridge & base museum plinth
    const topBridge = new THREE.Mesh(new THREE.BoxGeometry(109, 16, 16), goldMat);
    topBridge.position.set(0, 146, 0);
    root.add(topBridge);

    const base = new THREE.Mesh(new THREE.BoxGeometry(124, 10, 32), goldMat);
    base.position.set(0, 5, 0);
    root.add(base);

    this.group.add(root);
    this.addBeacon(pos.x, 158, pos.z, 2.5);
  }

  // 4. MUSEUM OF THE FUTURE — 77m silver calligraphic torus ring on Sheikh Zayed Rd
  private buildMuseumOfTheFuture() {
    const pos = latLonToWorld(25.2192, 55.2819);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = 0.72;

    const mat = new THREE.MeshStandardMaterial({
      color: 0xdbe4ee,
      metalness: 0.88,
      roughness: 0.18,
      emissive: new THREE.Color('#93c5fd'),
      emissiveIntensity: 0.12,
    });
    this.glassMaterials.push(mat);

    const mound = new THREE.Mesh(
      new THREE.CylinderGeometry(42, 60, 14, 20),
      new THREE.MeshLambertMaterial({ color: 0x4d7c41 }),
    );
    mound.position.y = 7;
    root.add(mound);

    const torus = new THREE.Mesh(new THREE.TorusGeometry(30, 12, 16, 32), mat);
    torus.scale.set(1.25, 1.0, 0.8);
    torus.position.y = 46;
    root.add(torus);

    this.group.add(root);
  }

  // 5. ATLANTIS THE PALM & ATLANTIS THE ROYAL on Palm Jumeirah Crescent
  private buildAtlantisPalm() {
    const pos = latLonToWorld(25.1304, 55.1171);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = 0.7;

    const pinkStone = new THREE.MeshStandardMaterial({ color: 0xdba98d, roughness: 0.55, metalness: 0.1 });
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(110, 82, 42), pinkStone);
    leftWing.position.set(-88, 41, 0);
    root.add(leftWing);

    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(110, 82, 42), pinkStone);
    rightWing.position.set(88, 41, 0);
    root.add(rightWing);

    // Iconic Arabian arch bridge connecting the two wings
    const archBridge = new THREE.Mesh(new THREE.BoxGeometry(82, 28, 36), pinkStone);
    archBridge.position.set(0, 74, 0);
    root.add(archBridge);

    // Turret domes
    const domeMat = new THREE.MeshStandardMaterial({ color: 0x3b8278, metalness: 0.5, roughness: 0.35 });
    for (const ox of [-88, 0, 88]) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(16, 12, 10), domeMat);
      dome.position.set(ox, 92, 0);
      root.add(dome);
    }
    this.group.add(root);

    // Atlantis The Royal (stepped cantilevered blocks nearby)
    const rPos = latLonToWorld(25.1394, 55.1282);
    const royal = new THREE.Group();
    royal.position.set(rPos.x, 0, rPos.z);
    const rMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd5, metalness: 0.35, roughness: 0.35 });
    for (let i = 0; i < 6; i++) {
      const h = 95 + (i % 3) * 32;
      const blk = new THREE.Mesh(new THREE.BoxGeometry(36, h, 28), rMat);
      blk.position.set((i - 2.5) * 44, h / 2, 0);
      royal.add(blk);
    }
    this.group.add(royal);
  }

  // 6. AIN DUBAI — 250m tall giant observation wheel on Bluewaters Island
  private buildAinDubai() {
    const pos = latLonToWorld(25.0796, 55.1204);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = 0.6;

    const whiteSteel = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.6, roughness: 0.25 });

    // Support A-frame legs
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5, 145, 8), whiteSteel);
      leg.position.set(sx * 36, 70, 0);
      leg.rotation.z = sx * 0.28;
      root.add(leg);
    }

    const wheel = new THREE.Group();
    wheel.position.y = 135;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(112, 3.8, 12, 48), whiteSteel);
    wheel.add(rim);
    for (let i = 0; i < 12; i++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 224, 6), whiteSteel);
      spoke.rotation.z = (i * Math.PI) / 12;
      wheel.add(spoke);
    }
    root.add(wheel);
    this.ainDubaiWheel = wheel;

    this.group.add(root);
    this.addBeacon(pos.x, 252, pos.z, 3.0);
  }

  // 7. DUBAI INTERNATIONAL AIRPORT (OMDB / DXB) — Exact 4,000m Runway 12R/30L & 12L/30R + Terminals!
  private buildDXBAirport() {
    const rwyTex = makeRunwayTexture();
    const rwyMat = new THREE.MeshLambertMaterial({ map: rwyTex });

    // DXB Runways aligned to true heading 120° / 300°
    const runways = [
      { lat: 25.2528, lon: 55.3644, len: 4000, wid: 60 }, // 12R / 30L
      { lat: 25.2562, lon: 55.3666, len: 4000, wid: 60 }, // 12L / 30R
    ];

    const headingRad = (300 * Math.PI) / 180; // 300° NW-SE

    for (const rw of runways) {
      const pos = latLonToWorld(rw.lat, rw.lon);
      const rGroup = new THREE.Group();
      rGroup.position.set(pos.x, 0.35, pos.z);
      rGroup.rotation.y = -headingRad;

      const strip = new THREE.Mesh(new THREE.PlaneGeometry(rw.wid, rw.len), rwyMat);
      strip.rotation.x = -Math.PI / 2;
      rGroup.add(strip);

      // Glowing Runway Edge Lights + Green/Red Threshold Lights
      const edgeLightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const greenLightMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      for (let z = -rw.len / 2; z <= rw.len / 2; z += 160) {
        for (const sx of [-rw.wid / 2 - 2, rw.wid / 2 + 2]) {
          const l = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 2.5), edgeLightMat);
          l.position.set(sx, 1.5, z);
          rGroup.add(l);
        }
      }
      // Threshold lights at 30L end
      for (let x = -rw.wid / 2; x <= rw.wid / 2; x += 10) {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), greenLightMat);
        tl.position.set(x, 1.5, rw.len / 2 - 5);
        rGroup.add(tl);
      }

      this.group.add(rGroup);
    }

    // DXB Concourse A / B / C Terminal Buildings (curved silver roofs!)
    const termMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, metalness: 0.6, roughness: 0.3 });
    const terminals = [
      { lat: 25.2492, lon: 55.3560, len: 620, wid: 85 },
      { lat: 25.2470, lon: 55.3635, len: 540, wid: 80 },
    ];
    for (const tm of terminals) {
      const p = latLonToWorld(tm.lat, tm.lon);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(tm.wid, 24, tm.len), termMat);
      mesh.position.set(p.x, 12, p.z);
      mesh.rotation.y = -headingRad;
      this.group.add(mesh);
    }
  }

  // 8. REAL-DENSITY DUBAI SKYLINE (~320 Skyscrapers placed in true GPS districts!)
  private buildRealDensitySkyline() {
    const texA = makeGlassTexture('#3d546e', '#fde68a', 0.38);
    const texB = makeGlassTexture('#4d6375', '#bae6fd', 0.42);
    const texC = makeGlassTexture('#7d7263', '#fef3c7', 0.34);

    const mats = [
      new THREE.MeshStandardMaterial({ map: texA, metalness: 0.65, roughness: 0.28, emissive: new THREE.Color('#f59e0b'), emissiveIntensity: 0.08 }),
      new THREE.MeshStandardMaterial({ map: texB, metalness: 0.72, roughness: 0.22, emissive: new THREE.Color('#38bdf8'), emissiveIntensity: 0.08 }),
      new THREE.MeshStandardMaterial({ map: texC, metalness: 0.45, roughness: 0.4, emissive: new THREE.Color('#fcd34d'), emissiveIntensity: 0.08 }),
    ];
    this.glassMaterials.push(...mats);

    // Real-world Dubai skyscraper districts (exact GPS envelopes + authentic height ranges in meters)
    const districts = [
      { name: 'Downtown Dubai', lat: 25.197, lon: 55.276, spreadLat: 0.011, spreadLon: 0.013, count: 65, minH: 95, maxH: 340, avoidBurj: true },
      { name: 'Business Bay', lat: 25.184, lon: 55.270, spreadLat: 0.010, spreadLon: 0.014, count: 55, minH: 85, maxH: 290 },
      { name: 'Sheikh Zayed Rd / DIFC', lat: 25.214, lon: 55.280, spreadLat: 0.014, spreadLon: 0.006, count: 55, minH: 130, maxH: 380 },
      { name: 'Dubai Marina & JBR', lat: 25.084, lon: 55.143, spreadLat: 0.013, spreadLon: 0.010, count: 80, minH: 120, maxH: 414 },
      { name: 'JLT', lat: 25.072, lon: 55.146, spreadLat: 0.008, spreadLon: 0.009, count: 40, minH: 100, maxH: 270 },
      { name: 'Dubai Creek Harbour', lat: 25.205, lon: 55.346, spreadLat: 0.008, spreadLon: 0.008, count: 28, minH: 90, maxH: 240 },
    ];

    const burjPos = latLonToWorld(25.1972, 55.2744);
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // InstancedMesh per glass material for ultra-fast 60fps rendering of 320+ skyscrapers!
    const perMat: { pos: THREE.Vector3; scale: THREE.Vector3; rotY: number }[][] = [[], [], []];

    for (const d of districts) {
      for (let i = 0; i < d.count; i++) {
        const lat = d.lat + (rand() - 0.5) * 2 * d.spreadLat;
        const lon = d.lon + (rand() - 0.5) * 2 * d.spreadLon;
        const p = latLonToWorld(lat, lon);
        if (d.avoidBurj && Math.hypot(p.x - burjPos.x, p.z - burjPos.z) < 220) continue;

        const h = d.minH + Math.pow(rand(), 1.45) * (d.maxH - d.minH);
        const w = 24 + rand() * 34;
        const depth = 24 + rand() * 34;
        const mIdx = Math.floor(rand() * mats.length);

        perMat[mIdx].push({
          pos: new THREE.Vector3(p.x, h / 2, p.z),
          scale: new THREE.Vector3(w, h, depth),
          rotY: rand() * Math.PI * 0.5,
        });

        if (h > 320) {
          this.addBeacon(p.x, h + 3, p.z, 2.4);
        }
      }
    }

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const dummy = new THREE.Object3D();
    perMat.forEach((list, mIdx) => {
      const im = new THREE.InstancedMesh(unitBox, mats[mIdx], list.length);
      list.forEach((item, idx) => {
        dummy.position.copy(item.pos);
        dummy.scale.copy(item.scale);
        dummy.rotation.set(0, item.rotY, 0);
        dummy.updateMatrix();
        im.setMatrixAt(idx, dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      this.group.add(im);
    });
  }
}
