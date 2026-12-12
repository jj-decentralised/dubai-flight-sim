import * as THREE from 'three';
import { latLonToTile, tileWorldBounds, worldToLatLon } from './geo';

const ESRI_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile';

interface TileEntry {
  key: string;
  mesh: THREE.Mesh;
  lastUsed: number;
}

/**
 * Real-World 1:1 Streaming Satellite Imagery Terrain Engine.
 * Streams live Esri World Imagery satellite tiles at two LOD tiers:
 *  - Tier 1 (zoom 12): Wide 65 km × 65 km horizon covering all of Dubai, Palm Jumeirah, DXB, Sharjah & Arabian Desert.
 *  - Tier 2 (zoom 15): Crisp high-resolution ground tiles dynamically streaming underneath the aircraft.
 */
export class SatelliteTerrain {
  public group = new THREE.Group();
  private loader = new THREE.TextureLoader();
  private tiles = new Map<string, TileEntry>();
  private frameCounter = 0;
  private lastCenterKey = '';

  constructor() {
    this.loader.setCrossOrigin('anonymous');

    // Deep Persian Gulf ocean + Arabian desert base horizon plane (250km × 250km)
    const baseGeo = new THREE.PlaneGeometry(260000, 260000);
    baseGeo.rotateX(-Math.PI / 2);
    const baseMat = new THREE.MeshLambertMaterial({ color: 0xc8b28e });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -4.0;
    this.group.add(baseMesh);
  }

  public update(aircraftX: number, aircraftZ: number, altMeters: number) {
    this.frameCounter++;
    const { lat, lon } = worldToLatLon(aircraftX, aircraftZ);

    const c12 = latLonToTile(lat, lon, 12);
    const c15 = latLonToTile(lat, lon, 15);
    const hiZoom = altMeters > 2600 ? 14 : 15;
    const cHi = altMeters > 2600 ? latLonToTile(lat, lon, 14) : c15;

    const centerKey = `${c12.tx},${c12.ty}|${hiZoom}:${cHi.tx},${cHi.ty}`;
    if (centerKey === this.lastCenterKey) return;
    this.lastCenterKey = centerKey;

    const now = this.frameCounter;

    // Tier 1: Wide regional satellite tiles (zoom 12, radius 4 -> ~80km × 80km real Dubai!)
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        this.ensureTile(12, c12.tx + dx, c12.ty + dy, -1.2, now);
      }
    }

    // Tier 2: High-resolution local satellite tiles right underneath the aircraft
    const hiRad = hiZoom === 15 ? 4 : 3;
    for (let dy = -hiRad; dy <= hiRad; dy++) {
      for (let dx = -hiRad; dx <= hiRad; dx++) {
        this.ensureTile(hiZoom, cHi.tx + dx, cHi.ty + dy, 0.0, now);
      }
    }

    // Prune distant cached tiles to keep GPU memory clean
    for (const [key, entry] of this.tiles.entries()) {
      if (now - entry.lastUsed > 6) {
        this.group.remove(entry.mesh);
        entry.mesh.geometry.dispose();
        const mat = entry.mesh.material as THREE.MeshLambertMaterial;
        mat.map?.dispose();
        mat.dispose();
        this.tiles.delete(key);
      }
    }
  }

  private ensureTile(zoom: number, tx: number, ty: number, yOffset: number, stamp: number) {
    const key = `${zoom}/${ty}/${tx}`;
    const existing = this.tiles.get(key);
    if (existing) {
      existing.lastUsed = stamp;
      return;
    }

    const b = tileWorldBounds(tx, ty, zoom);
    const geo = new THREE.PlaneGeometry(b.width + 2, b.depth + 2);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      polygonOffset: zoom < 14,
      polygonOffsetFactor: zoom < 14 ? 2 : 0,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(b.cx, yOffset, b.cz);
    mesh.receiveShadow = true;
    this.group.add(mesh);

    const url = `${ESRI_URL}/${zoom}/${ty}/${tx}`;
    this.loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        mat.map = tex;
        mat.needsUpdate = true;
      },
      undefined,
      () => {
        // Silent fallback on rare network miss
      },
    );

    this.tiles.set(key, { key, mesh, lastUsed: stamp });
  }
}
