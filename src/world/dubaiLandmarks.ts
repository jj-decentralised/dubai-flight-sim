import * as THREE from 'three';
import { latLonToWorld } from './geo';

function makeDubaiCurtainWallTexture(baseHex: string, glassHex: string, mullionHex: string, litHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 256);

  // Sleek reflective Dubai glass curtain wall with fine horizontal floor bands & vertical silver mullions
  for (let y = 0; y < 256; y += 10) {
    ctx.fillStyle = mullionHex;
    ctx.fillRect(0, y, 128, 2);
    for (let x = 0; x < 128; x += 8) {
      const shimmer = Math.sin(x * 0.7 + y * 0.12) * 0.5 + 0.5;
      ctx.fillStyle = shimmer > 0.72 ? litHex : glassHex;
      ctx.fillRect(x + 1, y + 2, 6, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeRunwayTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2c2f33';
  ctx.fillRect(0, 0, 256, 1024);

  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(10, 0, 5, 1024);
  ctx.fillRect(241, 0, 5, 1024);

  for (let y = 70; y < 954; y += 44) ctx.fillRect(125, y, 6, 26);
  for (let x = 24; x <= 216; x += 24) {
    ctx.fillRect(x, 12, 12, 42);
    ctx.fillRect(x, 970, 12, 42);
  }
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

interface OsmBuilding {
  h: number;
  p: [number, number][];
  n: string;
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
    this.loadRealOsmDubaiBuildings();
  }

  public setNightMode(isNight: boolean) {
    for (const m of this.glassMaterials) {
      m.emissiveIntensity = isNight ? 0.78 : 0.05;
    }
  }

  public update(elapsed: number) {
    const blink = Math.sin(elapsed * 3.5) > 0.25 ? 2.0 : 0.2;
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

  // 1. HYPER-ACCURATE 828m BURJ KHALIFA + SHIMMERING BURJ LAKE AT EXACT GPS (25.1972°N, 55.2744°E)
  private buildBurjKhalifa() {
    const pos = latLonToWorld(25.1972, 55.2744);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);

    const bkTex = makeDubaiCurtainWallTexture('#8ca3b8', '#b8d2e6', '#d8e4ee', '#eef7ff');
    bkTex.repeat.set(3, 14);
    const bkGlass = new THREE.MeshStandardMaterial({
      map: bkTex,
      color: 0xe6f0fa,
      metalness: 0.82,
      roughness: 0.16,
      emissive: new THREE.Color('#93c5fd'),
      emissiveIntensity: 0.06,
    });
    const chromeTrim = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.92,
      roughness: 0.12,
    });
    this.glassMaterials.push(bkGlass);

    // Central hexagonal structural core rising to 615m
    const core = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 22, 615, 6), bkGlass);
    core.position.y = 307.5;
    root.add(core);

    // Authentic 3-wing Y-plan with 24 spiraling setbacks + glowing mechanical sky-bands!
    for (let wing = 0; wing < 3; wing++) {
      const ang = (wing * Math.PI * 2) / 3 + 0.35;
      const tiers = 8;
      for (let t = 0; t < tiers; t++) {
        const h = 595 - t * 64 - wing * 18;
        if (h < 70) continue;
        const dist = 14 + (tiers - 1 - t) * 6.8;
        const r = 9.5 + (tiers - 1 - t) * 1.15;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, h, 10), bkGlass);
        seg.position.set(Math.cos(ang) * dist, h / 2, Math.sin(ang) * dist);
        root.add(seg);

        // Silver architectural setback cap ring
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.92, 3.2, 10), chromeTrim);
        cap.position.set(Math.cos(ang) * dist, h + 1.2, Math.sin(ang) * dist);
        root.add(cap);
      }
    }

    // Upper tapered glass pinnacle (615m -> 742m) + Iconic 828m Telescopic Chrome Spire
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 9.8, 130, 10), bkGlass);
    upper.position.y = 678;
    root.add(upper);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 3.4, 88, 10), chromeTrim);
    spire.position.y = 784;
    root.add(spire);

    // Turquoise Burj Khalifa Lake (Dubai Fountain basin right beside Burj Khalifa!)
    const lakePos = latLonToWorld(25.1952, 55.2752);
    const lake = new THREE.Mesh(
      new THREE.CircleGeometry(145, 32),
      new THREE.MeshStandardMaterial({ color: 0x1e90a8, metalness: 0.7, roughness: 0.15 }),
    );
    lake.rotation.x = -Math.PI / 2;
    lake.scale.set(1.35, 0.78, 1);
    lake.position.set(lakePos.x - pos.x, 0.45, lakePos.z - pos.z);
    root.add(lake);

    this.group.add(root);
    this.addBeacon(pos.x, 830, pos.z, 4.2);
  }

  // 2. BURJ AL ARAB — 321m tall curved white sail hotel
  private buildBurjAlArab() {
    const pos = latLonToWorld(25.1412, 55.1853);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = 0.65;

    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(72, 84, 7, 16),
      new THREE.MeshLambertMaterial({ color: 0xd8c7a3 }),
    );
    island.position.y = 3.5;
    root.add(island);

    const sailMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.3,
      metalness: 0.2,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.06,
    });
    this.glassMaterials.push(sailMat);

    for (let i = 0; i < 16; i++) {
      const f = i / 15;
      const w = Math.sin(f * Math.PI * 0.85 + 0.18) * 38 + 10;
      const d = (1 - f * 0.55) * 44;
      const slice = new THREE.Mesh(new THREE.BoxGeometry(w, 18, d), sailMat);
      slice.position.set(0, 10 + i * 17.5, -f * 14);
      root.add(slice);
    }

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 3.5, 321, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.2 }),
    );
    mast.position.set(0, 160.5, -24);
    root.add(mast);

    const heli = new THREE.Mesh(
      new THREE.CylinderGeometry(13, 12, 2.5, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
    );
    heli.position.set(0, 212, 28);
    root.add(heli);

    this.group.add(root);
    this.addBeacon(pos.x, 324, pos.z, 3.2);
  }

  // 3. DUBAI FRAME — 150m × 93m hollow golden frame
  private buildDubaiFrame() {
    const pos = latLonToWorld(25.2355, 55.3003);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = -0.52;

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe5b84b,
      metalness: 0.88,
      roughness: 0.2,
      emissive: new THREE.Color('#b45309'),
      emissiveIntensity: 0.12,
    });
    this.glassMaterials.push(goldMat);

    const lp = new THREE.Mesh(new THREE.BoxGeometry(16, 150, 16), goldMat);
    lp.position.set(-46.5, 75, 0);
    const rp = new THREE.Mesh(new THREE.BoxGeometry(16, 150, 16), goldMat);
    rp.position.set(46.5, 75, 0);
    const tb = new THREE.Mesh(new THREE.BoxGeometry(109, 16, 16), goldMat);
    tb.position.set(0, 146, 0);
    const base = new THREE.Mesh(new THREE.BoxGeometry(124, 10, 32), goldMat);
    base.position.set(0, 5, 0);
    root.add(lp, rp, tb, base);

    this.group.add(root);
    this.addBeacon(pos.x, 158, pos.z, 2.5);
  }

  // 4. MUSEUM OF THE FUTURE
  private buildMuseumOfTheFuture() {
    const pos = latLonToWorld(25.2192, 55.2819);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = 0.72;

    const mat = new THREE.MeshStandardMaterial({
      color: 0xe2eaf2,
      metalness: 0.9,
      roughness: 0.16,
      emissive: new THREE.Color('#93c5fd'),
      emissiveIntensity: 0.08,
    });
    this.glassMaterials.push(mat);

    const mound = new THREE.Mesh(
      new THREE.CylinderGeometry(42, 60, 14, 20),
      new THREE.MeshLambertMaterial({ color: 0x4d7c41 }),
    );
    mound.position.y = 7;
    const torus = new THREE.Mesh(new THREE.TorusGeometry(30, 12, 16, 32), mat);
    torus.scale.set(1.25, 1.0, 0.8);
    torus.position.y = 46;
    root.add(mound, torus);
    this.group.add(root);
  }

  // 5. ATLANTIS THE PALM & ATLANTIS THE ROYAL
  private buildAtlantisPalm() {
    const pos = latLonToWorld(25.1304, 55.1171);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = 0.7;

    const pinkStone = new THREE.MeshStandardMaterial({ color: 0xdba98d, roughness: 0.5, metalness: 0.1 });
    const lw = new THREE.Mesh(new THREE.BoxGeometry(110, 82, 42), pinkStone);
    lw.position.set(-88, 41, 0);
    const rw = new THREE.Mesh(new THREE.BoxGeometry(110, 82, 42), pinkStone);
    rw.position.set(88, 41, 0);
    const arch = new THREE.Mesh(new THREE.BoxGeometry(82, 28, 36), pinkStone);
    arch.position.set(0, 74, 0);
    root.add(lw, rw, arch);
    this.group.add(root);
  }

  // 6. AIN DUBAI
  private buildAinDubai() {
    const pos = latLonToWorld(25.0796, 55.1204);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = 0.6;

    const whiteSteel = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.65, roughness: 0.22 });
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5, 145, 8), whiteSteel);
      leg.position.set(sx * 36, 70, 0);
      leg.rotation.z = sx * 0.28;
      root.add(leg);
    }
    const wheel = new THREE.Group();
    wheel.position.y = 135;
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(112, 3.8, 12, 48), whiteSteel));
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

  // 7. DUBAI INTERNATIONAL AIRPORT (OMDB / DXB)
  private buildDXBAirport() {
    const rwyTex = makeRunwayTexture();
    const rwyMat = new THREE.MeshLambertMaterial({ map: rwyTex });
    const headingRad = (300 * Math.PI) / 180;

    for (const rw of [
      { lat: 25.2528, lon: 55.3644, len: 4000, wid: 60 },
      { lat: 25.2562, lon: 55.3666, len: 4000, wid: 60 },
    ]) {
      const pos = latLonToWorld(rw.lat, rw.lon);
      const rGroup = new THREE.Group();
      rGroup.position.set(pos.x, 0.35, pos.z);
      rGroup.rotation.y = -headingRad;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(rw.wid, rw.len), rwyMat);
      strip.rotation.x = -Math.PI / 2;
      rGroup.add(strip);
      this.group.add(rGroup);
    }
  }

  // 8. REAL OPENSTREETMAP 3D DUBAI BUILDINGS (746 Exact Footprints & Exact Heights!)
  private async loadRealOsmDubaiBuildings() {
    try {
      const resp = await fetch('./dubai-buildings.json');
      if (!resp.ok) return;
      const list = (await resp.json()) as OsmBuilding[];

      // Sleek, authentic Dubai architectural glass & pearl-limestone materials (NO cartoon blocks!)
      const silverGlassTex = makeDubaiCurtainWallTexture('#8fa4b8', '#adc2d4', '#cbd5e1', '#e2eff8');
      silverGlassTex.repeat.set(0.018, 0.018);
      const champagneTex = makeDubaiCurtainWallTexture('#c9bfa8', '#dcd3bf', '#ebe4d5', '#f5f0e4');
      champagneTex.repeat.set(0.018, 0.018);
      const iceGlassTex = makeDubaiCurtainWallTexture('#64829c', '#88a8c2', '#b4cadb', '#d4e8f7');
      iceGlassTex.repeat.set(0.018, 0.018);

      const mats = [
        new THREE.MeshStandardMaterial({ map: silverGlassTex, metalness: 0.72, roughness: 0.22, emissive: new THREE.Color('#93c5fd'), emissiveIntensity: 0.05 }),
        new THREE.MeshStandardMaterial({ map: champagneTex, metalness: 0.35, roughness: 0.38, emissive: new THREE.Color('#fde68a'), emissiveIntensity: 0.05 }),
        new THREE.MeshStandardMaterial({ map: iceGlassTex, metalness: 0.78, roughness: 0.18, emissive: new THREE.Color('#7dd3fc'), emissiveIntensity: 0.05 }),
      ];
      this.glassMaterials.push(...mats);

      const burjPos = latLonToWorld(25.1972, 55.2744);
      const motfPos = latLonToWorld(25.2192, 55.2819);

      const osmGroup = new THREE.Group();
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (!b.p || b.p.length < 3) continue;

        // Convert real GPS polygon vertices to local 1:1 meters
        const pts2d: THREE.Vector2[] = [];
        let cx = 0;
        let cz = 0;
        for (const [lat, lon] of b.p) {
          const w = latLonToWorld(lat, lon);
          pts2d.push(new THREE.Vector2(w.x, -w.z)); // Shape Y maps to -Z after rotateX(-PI/2)
          cx += w.x;
          cz += w.z;
        }
        cx /= pts2d.length;
        cz /= pts2d.length;

        // Skip footprint directly overlapping our bespoke 828m Burj Khalifa or Museum of the Future
        if (Math.hypot(cx - burjPos.x, cz - burjPos.z) < 135) continue;
        if (Math.hypot(cx - motfPos.x, cz - motfPos.z) < 75) continue;

        try {
          const shape = new THREE.Shape(pts2d);
          const geo = new THREE.ExtrudeGeometry(shape, { depth: b.h, bevelEnabled: false });
          geo.rotateX(-Math.PI / 2);

          // Taller towers use sleek silver/ice glass; mid-rises mix champagne limestone
          const mat = b.h > 140 ? mats[i % 2 === 0 ? 0 : 2] : mats[i % 3];
          const mesh = new THREE.Mesh(geo, mat);
          osmGroup.add(mesh);

          if (b.h > 290) {
            this.addBeacon(cx, b.h + 3, cz, 2.2);
          }
        } catch {
          // Skip rare degenerate OSM polygon
        }
      }

      this.group.add(osmGroup);
    } catch {
      // Silent fallback if JSON unavailable
    }
  }
}
