// Exact 1:1 Real-World Geodetic Projection centered on Downtown Dubai (1 unit = 1 meter)
export const ORIGIN_LAT = 25.2048;
export const ORIGIN_LON = 55.2708;

const EARTH_R = 6378137.0;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const COS_ORIGIN = Math.cos(ORIGIN_LAT * DEG2RAD);

// Convert WGS84 Lat/Lon -> Local Three.js ENU meters (+X = East, -Z = North)
export function latLonToWorld(lat: number, lon: number): { x: number; z: number } {
  const x = (lon - ORIGIN_LON) * DEG2RAD * EARTH_R * COS_ORIGIN;
  const north = (lat - ORIGIN_LAT) * DEG2RAD * EARTH_R;
  return { x, z: -north };
}

// Convert Local Three.js meters -> WGS84 Lat/Lon
export function worldToLatLon(x: number, z: number): { lat: number; lon: number } {
  const north = -z;
  const lat = ORIGIN_LAT + (north / EARTH_R) * RAD2DEG;
  const lon = ORIGIN_LON + (x / (EARTH_R * COS_ORIGIN)) * RAD2DEG;
  return { lat, lon };
}

// Slippy Map Web Mercator tile math (matches Esri World Imagery exactly)
export function latLonToTile(lat: number, lon: number, zoom: number): { tx: number; ty: number } {
  const n = Math.pow(2, zoom);
  const tx = Math.floor(((lon + 180) / 360) * n);
  const latRad = lat * DEG2RAD;
  const ty = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return { tx, ty };
}

export function tileToLatLon(tx: number, ty: number, zoom: number): { lat: number; lon: number } {
  const n = Math.pow(2, zoom);
  const lon = (tx / n) * 360 - 180;
  const mercN = Math.PI - (2 * Math.PI * ty) / n;
  const lat = RAD2DEG * Math.atan(0.5 * (Math.exp(mercN) - Math.exp(-mercN)));
  return { lat, lon };
}

export function tileWorldBounds(tx: number, ty: number, zoom: number) {
  const nw = tileToLatLon(tx, ty, zoom);
  const se = tileToLatLon(tx + 1, ty + 1, zoom);
  const pNW = latLonToWorld(nw.lat, nw.lon);
  const pSE = latLonToWorld(se.lat, se.lon);
  return {
    minX: pNW.x,
    maxX: pSE.x,
    minZ: pNW.z,
    maxZ: pSE.z,
    cx: (pNW.x + pSE.x) * 0.5,
    cz: (pNW.z + pSE.z) * 0.5,
    width: Math.abs(pSE.x - pNW.x),
    depth: Math.abs(pSE.z - pNW.z),
  };
}

export interface DubaiWaypoint {
  id: string;
  name: string;
  shortName: string;
  lat: number;
  lon: number;
  elevMeters: number;
  description: string;
}

export const DUBAI_WAYPOINTS: DubaiWaypoint[] = [
  { id: 'burj_khalifa', name: 'Burj Khalifa (828m)', shortName: 'BURJ', lat: 25.1972, lon: 55.2744, elevMeters: 828, description: 'World\'s tallest building in Downtown Dubai' },
  { id: 'dxb', name: 'Dubai Int\'l Airport (DXB)', shortName: 'OMDB', lat: 25.2528, lon: 55.3644, elevMeters: 19, description: 'Runways 12R/30L & 12L/30R (4,000m)' },
  { id: 'palm', name: 'Palm Jumeirah & Atlantis', shortName: 'PALM', lat: 25.1304, lon: 55.1171, elevMeters: 120, description: 'Iconic palm-shaped island & Atlantis crescent' },
  { id: 'burj_arab', name: 'Burj Al Arab (321m)', shortName: 'ARAB', lat: 25.1412, lon: 55.1853, elevMeters: 321, description: 'Sail-shaped hotel on Jumeirah Beach' },
  { id: 'marina', name: 'Dubai Marina & Ain Dubai', shortName: 'MARN', lat: 25.0805, lon: 55.1403, elevMeters: 350, description: 'Dense waterfront skyscraper canyon & 250m wheel' },
  { id: 'frame', name: 'Dubai Frame (150m)', shortName: 'FRAM', lat: 25.2355, lon: 55.3003, elevMeters: 150, description: 'Golden rectangular landmark in Zabeel Park' },
  { id: 'motf', name: 'Museum of the Future', shortName: 'MOTF', lat: 25.2192, lon: 55.2819, elevMeters: 77, description: 'Silver calligraphic torus on Sheikh Zayed Rd' },
];

export interface SpawnPreset {
  id: string;
  title: string;
  subtitle: string;
  lat: number;
  lon: number;
  altMeters: number;
  headingDeg: number; // 0 = North, 90 = East, 180 = South, 270 = West
  speedKnots: number;
  onGround: boolean;
}

export const SPAWN_PRESETS: SpawnPreset[] = [
  {
    id: 'dxb_rwy',
    title: 'DXB Runway 30L Takeoff',
    subtitle: 'Full takeoff roll from Dubai International Airport heading toward Downtown & Burj Khalifa',
    lat: 25.2436,
    lon: 55.3822,
    altMeters: 0,
    headingDeg: 300,
    speedKnots: 0,
    onGround: true,
  },
  {
    id: 'burj_khalifa',
    title: 'Burj Khalifa Fighter Pass',
    subtitle: 'Screaming down Downtown Dubai at 1,450 ft & 360 kt straight past the gleaming 828m Burj Khalifa spire',
    lat: 25.1795,
    lon: 55.2575,
    altMeters: 440,
    headingDeg: 41,
    speedKnots: 360,
    onGround: false,
  },
  {
    id: 'palm_jumeirah',
    title: 'Palm Jumeirah & Atlantis',
    subtitle: 'Low scenic pass over the Palm Jumeirah fronds, Atlantis, and Dubai Marina skyline',
    lat: 25.1060,
    lon: 55.1460,
    altMeters: 420,
    headingDeg: 318,
    speedKnots: 165,
    onGround: false,
  },
  {
    id: 'burj_al_arab',
    title: 'Jumeirah Coast & Burj Al Arab',
    subtitle: 'Coastal flight along Jumeirah Beach passing the 321m Burj Al Arab sail toward Downtown',
    lat: 25.1255,
    lon: 55.1650,
    altMeters: 340,
    headingDeg: 48,
    speedKnots: 160,
    onGround: false,
  },
  {
    id: 'dubai_frame',
    title: 'Dubai Frame Fly-Through',
    subtitle: 'Lined up at 350 ft directly on final for the 93m-wide golden Dubai Frame opening',
    lat: 25.2230,
    lon: 55.2915,
    altMeters: 105,
    headingDeg: 32,
    speedKnots: 140,
    onGround: false,
  },
  {
    id: 'dxb_approach',
    title: 'DXB Runway 30L Final Approach',
    subtitle: 'Stabilized 3° ILS glide slope 3.2 NM out from Dubai International Runway 30L — land it!',
    lat: 25.2175,
    lon: 55.4325,
    altMeters: 310,
    headingDeg: 300,
    speedKnots: 142,
    onGround: false,
  },
];
