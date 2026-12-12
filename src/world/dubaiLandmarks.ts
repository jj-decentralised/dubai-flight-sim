import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { latLonToWorld } from './geo';

function makePhotoGlassTexture(
  skyReflectHex: string,
  darkGlassHex: string,
  spandrelHex: string,
  warmOfficeHex: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Vertical atmospheric glass reflection gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, skyReflectHex);
  grad.addColorStop(0.55, darkGlassHex);
  grad.addColorStop(1, '#3b4a59');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Realistic curtain-wall floors, mullions, and varied interior office lighting
  for (let y = 0; y < 512; y += 16) {
    // Aluminum floor slab spandrel
    ctx.fillStyle = spandrelHex;
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, y, 256, 1);

    for (let x = 0; x < 256; x += 12) {
      // Vertical mullion
      ctx.fillStyle = 'rgba(20, 28, 38, 0.45)';
      ctx.fillRect(x, y + 4, 2, 12);

      // Subtle interior depth / curtains / warm lit rooms
      const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const frac = h - Math.floor(h);
      if (frac > 0.78) {
        ctx.fillStyle = warmOfficeHex;
        ctx.fillRect(x + 2, y + 5, 10, 10);
      } else if (frac > 0.45) {
        ctx.fillStyle = 'rgba(215, 236, 255, 0.22)';
        ctx.fillRect(x + 2, y + 5, 10, 10);
      } else {
        ctx.fillStyle = 'rgba(15, 26, 38, 0.28)';
        ctx.fillRect(x + 2, y + 5, 10, 10);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeRunwayTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2a2d31';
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
      m.emissiveIntensity = isNight ? 0.72 : 0.04;
    }
  }

  public update(elapsed: number) {
    const blink = Math.sin(elapsed * 3.5) > 0.25 ? 2.2 : 0.18;
    for (const b of this.beacons) {
      (b.material as THREE.MeshBasicMaterial).color.setRGB(blink, 0.06, 0.06);
    }
    if (this.ainDubaiWheel) {
      this.ainDubaiWheel.rotation.z = elapsed * 0.045;
    }
  }

  private addBeacon(x: number, y: number, z: number, radius = 3.0) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2222 }),
    );
    m.position.set(x, y, z);
    this.group.add(m);
    this.beacons.push(m);
  }

  // 1. PHOTOREALISTIC 828m BURJ KHALIFA — Tightly-Clustered Y-Plan Tapering Silver-Glass Needle!
  private buildBurjKhalifa() {
    const pos = latLonToWorld(25.1972, 55.2744);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);

    const bkTex = makePhotoGlassTexture('#cde3f5', '#87a7c2', '#dce6f0', 'rgba(255, 244, 214, 0.55)');
    bkTex.repeat.set(3, 18);
    const bkGlass = new THREE.MeshStandardMaterial({
      map: bkTex,
      color: 0xf4f8fc,
      metalness: 0.88,
      roughness: 0.14,
      envMapIntensity: 1.85,
      emissive: new THREE.Color('#93c5fd'),
      emissiveIntensity: 0.05,
    });
    const aluminumFin = new THREE.MeshStandardMaterial({
      color: 0xe8eef5,
      metalness: 0.94,
      roughness: 0.12,
      envMapIntensity: 2.0,
    });
    this.glassMaterials.push(bkGlass);

    // Central hexagonal structural spine tapering gracefully up to 625m
    const core = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 20, 625, 6), bkGlass);
    core.position.y = 312.5;
    core.castShadow = true;
    core.receiveShadow = true;
    root.add(core);

    // Tightly-clustered 3-wing Y-plan (wings hug the core seamlessly so it reads as ONE iconic tapering needle!)
    for (let wing = 0; wing < 3; wing++) {
      const ang = (wing * Math.PI * 2) / 3 + 0.35;
      const tiers = 9;
      for (let t = 0; t < tiers; t++) {
        // Spiraling setback heights around the 3 wings (exact Burj Khalifa rhythm!)
        const h = 585 - t * 56 - wing * 19;
        if (h < 55) continue;
        // Tight radial clustering so wings merge seamlessly into the central spine
        const dist = 5.5 + (tiers - 1 - t) * 4.4;
        const r = 7.8 + (tiers - 1 - t) * 1.15;

        const seg = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h, 14), bkGlass);
        seg.position.set(Math.cos(ang) * dist, h / 2, Math.sin(ang) * dist);
        seg.castShadow = true;
        seg.receiveShadow = true;
        root.add(seg);

        // Polished silver terrace cap ring at every setback
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r * 0.94, 2.4, 14), aluminumFin);
        cap.position.set(Math.cos(ang) * dist, h + 1.0, Math.sin(ang) * dist);
        root.add(cap);
      }
    }

    // Mechanical sky-tier horizontal silver bands (At The Top 452m & 555m)
    for (const bandY of [160, 270, 385, 452, 555, 620]) {
      const bandR = Math.max(8, 28 - bandY * 0.032);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(bandR, bandR, 4.5, 18), aluminumFin);
      band.position.y = bandY;
      root.add(band);
    }

    // Upper tapered pinnacle (625m -> 742m) + Iconic 828m Telescopic Chrome Spire
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 7.6, 122, 12), bkGlass);
    upper.position.y = 682;
    root.add(upper);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 2.8, 88, 10), aluminumFin);
    spire.position.y = 784;
    root.add(spire);

    // Reflective Burj Khalifa Lake (Dubai Fountain basin)
    const lakePos = latLonToWorld(25.1952, 55.2752);
    const lake = new THREE.Mesh(
      new THREE.CircleGeometry(142, 36),
      new THREE.MeshStandardMaterial({
        color: 0x168ea8,
        metalness: 0.85,
        roughness: 0.08,
        envMapIntensity: 1.6,
      }),
    );
    lake.rotation.x = -Math.PI / 2;
    lake.scale.set(1.35, 0.78, 1);
    lake.position.set(lakePos.x - pos.x, 0.45, lakePos.z - pos.z);
    root.add(lake);

    this.group.add(root);
    this.addBeacon(pos.x, 830, pos.z, 3.8);
  }

  // 2. BURJ AL ARAB — 321m sail hotel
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
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.25,
      envMapIntensity: 1.3,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.05,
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
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.18, envMapIntensity: 1.6 }),
    );
    mast.position.set(0, 160.5, -24);
    root.add(mast);

    const heli = new THREE.Mesh(
      new THREE.CylinderGeometry(13, 12, 2.5, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }),
    );
    heli.position.set(0, 212, 28);
    root.add(heli);

    this.group.add(root);
    this.addBeacon(pos.x, 324, pos.z, 3.0);
  }

  // 3. DUBAI FRAME
  private buildDubaiFrame() {
    const pos = latLonToWorld(25.2355, 55.3003);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = -0.52;

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xeec458,
      metalness: 0.92,
      roughness: 0.16,
      envMapIntensity: 1.8,
      emissive: new THREE.Color('#b45309'),
      emissiveIntensity: 0.08,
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
    this.addBeacon(pos.x, 158, pos.z, 2.4);
  }

  // 4. MUSEUM OF THE FUTURE
  private buildMuseumOfTheFuture() {
    const pos = latLonToWorld(25.2192, 55.2819);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = 0.72;

    const mat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.95,
      roughness: 0.12,
      envMapIntensity: 2.0,
      emissive: new THREE.Color('#93c5fd'),
      emissiveIntensity: 0.06,
    });
    this.glassMaterials.push(mat);

    const mound = new THREE.Mesh(
      new THREE.CylinderGeometry(42, 60, 14, 20),
      new THREE.MeshLambertMaterial({ color: 0x4d7c41 }),
    );
    mound.position.y = 7;
    const torus = new THREE.Mesh(new THREE.TorusGeometry(30, 12, 18, 36), mat);
    torus.scale.set(1.25, 1.0, 0.8);
    torus.position.y = 46;
    root.add(mound, torus);
    this.group.add(root);
  }

  // 5. ATLANTIS THE PALM
  private buildAtlantisPalm() {
    const pos = latLonToWorld(25.1304, 55.1171);
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);
    root.rotation.y = 0.7;

    const pinkStone = new THREE.MeshStandardMaterial({ color: 0xdeb094, roughness: 0.48, metalness: 0.1 });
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

    const whiteSteel = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.75, roughness: 0.2, envMapIntensity: 1.5 });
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

  // 8. REAL OPENSTREETMAP 3D DUBAI BUILDINGS — Batched into 3 GPU Draw Calls for Photorealistic 60fps!
  private async loadRealOsmDubaiBuildings() {
    try {
      const resp = await fetch('./dubai-buildings.json');
      if (!resp.ok) return;
      const list = (await resp.json()) as OsmBuilding[];

      const silverGlassTex = makePhotoGlassTexture('#b9d6ee', '#7896b0', '#cfdbe6', 'rgba(255, 240, 200, 0.45)');
      silverGlassTex.repeat.set(0.015, 0.015);
      const sandPearlTex = makePhotoGlassTexture('#e8decb', '#cabca3', '#dfd4bf', 'rgba(255, 236, 185, 0.45)');
      sandPearlTex.repeat.set(0.015, 0.015);
      const azureGlassTex = makePhotoGlassTexture('#98c5e8', '#527799', '#a6c2d9', 'rgba(235, 248, 255, 0.5)');
      azureGlassTex.repeat.set(0.015, 0.015);

      const mats = [
        new THREE.MeshStandardMaterial({
          map: silverGlassTex,
          metalness: 0.82,
          roughness: 0.16,
          envMapIntensity: 1.75,
          emissive: new THREE.Color('#93c5fd'),
          emissiveIntensity: 0.04,
        }),
        new THREE.MeshStandardMaterial({
          map: sandPearlTex,
          metalness: 0.28,
          roughness: 0.42,
          envMapIntensity: 1.1,
          emissive: new THREE.Color('#fde68a'),
          emissiveIntensity: 0.04,
        }),
        new THREE.MeshStandardMaterial({
          map: azureGlassTex,
          metalness: 0.86,
          roughness: 0.14,
          envMapIntensity: 1.85,
          emissive: new THREE.Color('#7dd3fc'),
          emissiveIntensity: 0.04,
        }),
      ];
      this.glassMaterials.push(...mats);

      const burjPos = latLonToWorld(25.1972, 55.2744);
      const motfPos = latLonToWorld(25.2192, 55.2819);

      const buckets: THREE.BufferGeometry[][] = [[], [], []];
      const roofGeos: THREE.BufferGeometry[] = [];

      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (!b.p || b.p.length < 3) continue;

        const pts2d: THREE.Vector2[] = [];
        let cx = 0;
        let cz = 0;
        for (const [lat, lon] of b.p) {
          const w = latLonToWorld(lat, lon);
          pts2d.push(new THREE.Vector2(w.x, -w.z));
          cx += w.x;
          cz += w.z;
        }
        cx /= pts2d.length;
        cz /= pts2d.length;

        if (Math.hypot(cx - burjPos.x, cz - burjPos.z) < 135) continue;
        if (Math.hypot(cx - motfPos.x, cz - motfPos.z) < 75) continue;

        try {
          const shape = new THREE.Shape(pts2d);
          const geo = new THREE.ExtrudeGeometry(shape, { depth: b.h, bevelEnabled: false });
          geo.rotateX(-Math.PI / 2);

          const mIdx = b.h > 130 ? (i % 2 === 0 ? 0 : 2) : i % 3;
          buckets[mIdx].push(geo);

          // Dedicated sunlit concrete rooftop cap (cleanly eliminates stretched window roofs!)
          const rGeo = new THREE.ShapeGeometry(shape).toNonIndexed();
          rGeo.rotateX(-Math.PI / 2);
          rGeo.translate(0, b.h + 0.2, 0);
          roofGeos.push(rGeo);

          if (b.h > 300) {
            this.addBeacon(cx, b.h + 3, cz, 2.2);
          }
        } catch {
          // Skip degenerate polygon
        }
      }

      // Realistic sunlit architectural concrete/gravel roof material
      const roofMat = new THREE.MeshStandardMaterial({
        color: 0xd8d2c5,
        roughness: 0.88,
        metalness: 0.04,
        envMapIntensity: 0.55,
      });

      // Merge each wall bucket into ONE fast single-material GPU mesh
      buckets.forEach((geos, idx) => {
        if (geos.length === 0) return;
        const merged = mergeGeometries(geos, false);
        geos.forEach((g) => g.dispose());
        if (merged) {
          const mesh = new THREE.Mesh(merged, mats[idx]);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.group.add(mesh);
        }
      });

      // Merge all 1,514 concrete roofs into ONE fast GPU mesh
      if (roofGeos.length > 0) {
        const mergedRoofs = mergeGeometries(roofGeos, false);
        roofGeos.forEach((g) => g.dispose());
        if (mergedRoofs) {
          const rMesh = new THREE.Mesh(mergedRoofs, roofMat);
          rMesh.receiveShadow = true;
          this.group.add(rMesh);
        }
      }
    } catch {
      // Silent fallback
    }
  }
}
