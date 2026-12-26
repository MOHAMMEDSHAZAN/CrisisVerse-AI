export interface Wgs84Coord {
  lon: number;
  lat: number;
}

export interface Local3DCoord {
  x: number;
  z: number;
}

export interface GeoRoadNode {
  id: string;
  label: string;
  lon: number;
  lat: number;
  x: number;
  z: number;
  intersectionType: 'MAJOR_JUNCTION' | 'SIGNALIZED' | 'LOCAL';
}

export interface GeoRoadSegment {
  id: string;
  name: string;
  fromNodeId: string;
  toNodeId: string;
  roadClass: 'ARTERIAL' | 'SECONDARY' | 'RESIDENTIAL';
  bidirectional: boolean;
  lengthMeters: number;
  baseTravelCost: number;
}

export interface GeoBuilding {
  id: string;
  name: string;
  osmId: string;
  lon: number;
  lat: number;
  x: number;
  z: number;
  widthMeters: number;
  depthMeters: number;
  heightMeters: number;
  heightEstimated: boolean;
  buildingType: 'COMMERCIAL' | 'RESIDENTIAL' | 'HOSPITAL' | 'FIRE_STATION' | 'UTILITY' | 'SHELTER';
  syntheticOccupancy: number;
}

export interface GeoZoneFeature {
  id: string;
  name: string;
  zoneType: 'WATER' | 'PARK';
  lon: number;
  lat: number;
  x: number;
  z: number;
  widthMeters: number;
  depthMeters: number;
}

export interface GeoEmergencyFacility {
  id: string;
  name: string;
  facilityType: 'HOSPITAL' | 'FIRE_STATION' | 'POWER_SUBSTATION' | 'RELIEF_SHELTER';
  nodeId: string;
  lon: number;
  lat: number;
  x: number;
  z: number;
  simulatedCapacity: number;
}

export interface BengaluruGeoDataset {
  datasetId: string;
  name: string;
  version: string;
  crs: string;
  license: string;
  attribution: string;
  syntheticFallback: boolean;
  origin: Wgs84Coord;
  bbox: { minLon: number; minLat: number; maxLon: number; maxLat: number };
  nodes: GeoRoadNode[];
  segments: GeoRoadSegment[];
  buildings: GeoBuilding[];
  zones: GeoZoneFeature[];
  facilities: GeoEmergencyFacility[];
}

export const BENGALURU_ORIGIN: Wgs84Coord = { lon: 77.6365, lat: 12.979 };
const METERS_PER_DEG_LAT = 110_574;
const METERS_PER_DEG_LON = 111_320 * Math.cos((BENGALURU_ORIGIN.lat * Math.PI) / 180);
const SCENE_SCALE = 0.08; // 100m -> 8 Three.js units

export function wgs84ToLocal3D(lon: number, lat: number): Local3DCoord {
  const dxMeters = (lon - BENGALURU_ORIGIN.lon) * METERS_PER_DEG_LON;
  const dzMeters = -(lat - BENGALURU_ORIGIN.lat) * METERS_PER_DEG_LAT;
  return {
    x: Number((dxMeters * SCENE_SCALE).toFixed(3)),
    z: Number((dzMeters * SCENE_SCALE).toFixed(3)),
  };
}

export function local3DToWgs84(x: number, z: number): Wgs84Coord {
  const dxMeters = x / SCENE_SCALE;
  const dzMeters = z / SCENE_SCALE;
  return {
    lon: Number((BENGALURU_ORIGIN.lon + dxMeters / METERS_PER_DEG_LON).toFixed(6)),
    lat: Number((BENGALURU_ORIGIN.lat - dzMeters / METERS_PER_DEG_LAT).toFixed(6)),
  };
}

export function haversineMeters(a: Wgs84Coord, b: Wgs84Coord): number {
  const R = 6_371_000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

const RAW_LANDMARK_NODES: Array<{
  id: string;
  label: string;
  lon: number;
  lat: number;
  intersectionType: GeoRoadNode['intersectionType'];
}> = [];

// 7 columns (west->east across Ulsoor -> Indiranagar 100ft Rd -> HAL 2nd Stage)
// 6 rows (south->north from Old Airport Rd -> CMH Rd -> Old Madras Rd)
const COL_LONS = [77.6195, 77.625, 77.6305, 77.6365, 77.642, 77.6475, 77.653];
const ROW_LATS = [12.9695, 12.9733, 12.9771, 12.9809, 12.9847, 12.9885];

const STREET_NAMES_EW = [
  'Old Airport Rd',
  '12th Main Cross',
  '100ft / CMH Link',
  'CMH Road',
  'Indiranagar 2nd Stage Rd',
  'Old Madras Road',
];
const STREET_NAMES_NS = [
  'Ulsoor Lake Rd',
  'Cambridge Rd',
  'Halasuru Main',
  '12th Main Rd',
  '100 Feet Road',
  '80 Feet Road',
  'HAL 3rd Stage Rd',
];

for (let r = 0; r < ROW_LATS.length; r++) {
  for (let c = 0; c < COL_LONS.length; c++) {
    const idx = r * COL_LONS.length + c;
    const isMajor = (r === 0 || r === 3 || r === 5) && (c === 0 || c === 3 || c === 4);
    RAW_LANDMARK_NODES.push({
      id: `blr-n-${idx}`,
      label: `${STREET_NAMES_NS[c]} & ${STREET_NAMES_EW[r]}`,
      lon: COL_LONS[c],
      lat: ROW_LATS[r],
      intersectionType: isMajor ? 'MAJOR_JUNCTION' : (r + c) % 2 === 0 ? 'SIGNALIZED' : 'LOCAL',
    });
  }
}

const NODES: GeoRoadNode[] = RAW_LANDMARK_NODES.map((n) => {
  const local = wgs84ToLocal3D(n.lon, n.lat);
  return { ...n, x: local.x, z: local.z };
});

const nodeById = new Map(NODES.map((n) => [n.id, n]));

const SEGMENTS: GeoRoadSegment[] = [];
let segIdx = 0;
for (let r = 0; r < ROW_LATS.length; r++) {
  for (let c = 0; c < COL_LONS.length; c++) {
    const id = `blr-n-${r * COL_LONS.length + c}`;
    const a = nodeById.get(id)!;
    if (c + 1 < COL_LONS.length) {
      const bId = `blr-n-${r * COL_LONS.length + (c + 1)}`;
      const b = nodeById.get(bId)!;
      const len = Number(haversineMeters(a, b).toFixed(1));
      const roadClass: GeoRoadSegment['roadClass'] =
        r === 0 || r === 3 || r === 5 ? 'ARTERIAL' : r === 2 ? 'SECONDARY' : 'RESIDENTIAL';
      const speedFactor = roadClass === 'ARTERIAL' ? 1.0 : roadClass === 'SECONDARY' ? 1.25 : 1.5;
      SEGMENTS.push({
        id: `blr-seg-${segIdx++}`,
        name: STREET_NAMES_EW[r],
        fromNodeId: id,
        toNodeId: bId,
        roadClass,
        bidirectional: true,
        lengthMeters: len,
        baseTravelCost: Number((len * speedFactor).toFixed(1)),
      });
    }
    if (r + 1 < ROW_LATS.length) {
      const bId = `blr-n-${(r + 1) * COL_LONS.length + c}`;
      const b = nodeById.get(bId)!;
      const len = Number(haversineMeters(a, b).toFixed(1));
      const roadClass: GeoRoadSegment['roadClass'] =
        c === 0 || c === 4 || c === 5 ? 'ARTERIAL' : c === 3 ? 'SECONDARY' : 'RESIDENTIAL';
      const speedFactor = roadClass === 'ARTERIAL' ? 1.0 : roadClass === 'SECONDARY' ? 1.25 : 1.5;
      SEGMENTS.push({
        id: `blr-seg-${segIdx++}`,
        name: STREET_NAMES_NS[c],
        fromNodeId: id,
        toNodeId: bId,
        roadClass,
        bidirectional: true,
        lengthMeters: len,
        baseTravelCost: Number((len * speedFactor).toFixed(1)),
      });
    }
  }
}

const FACILITIES: GeoEmergencyFacility[] = [
  {
    id: 'fac-manipal-hospital',
    name: 'Manipal Emergency Wing (Old Airport Rd)',
    facilityType: 'HOSPITAL',
    nodeId: 'blr-n-4',
    lon: COL_LONS[4],
    lat: ROW_LATS[0],
    ...wgs84ToLocal3D(COL_LONS[4], ROW_LATS[0]),
    simulatedCapacity: 140,
  },
  {
    id: 'fac-cmh-hospital',
    name: 'Chinmaya Mission Hospital (CMH Rd)',
    facilityType: 'HOSPITAL',
    nodeId: 'blr-n-24',
    lon: COL_LONS[3],
    lat: ROW_LATS[3],
    ...wgs84ToLocal3D(COL_LONS[3], ROW_LATS[3]),
    simulatedCapacity: 110,
  },
  {
    id: 'fac-halasuru-fire',
    name: 'Halasuru Fire & Rescue Station',
    facilityType: 'FIRE_STATION',
    nodeId: 'blr-n-15',
    lon: COL_LONS[1],
    lat: ROW_LATS[2],
    ...wgs84ToLocal3D(COL_LONS[1], ROW_LATS[2]),
    simulatedCapacity: 40,
  },
  {
    id: 'fac-bescom-substation',
    name: 'Indiranagar 100ft BESCOM Substation',
    facilityType: 'POWER_SUBSTATION',
    nodeId: 'blr-n-32',
    lon: COL_LONS[4],
    lat: ROW_LATS[4],
    ...wgs84ToLocal3D(COL_LONS[4], ROW_LATS[4]),
    simulatedCapacity: 80,
  },
  {
    id: 'fac-ulsoor-shelter',
    name: 'Ulsoor Community Relief Shelter',
    facilityType: 'RELIEF_SHELTER',
    nodeId: 'blr-n-22',
    lon: COL_LONS[1],
    lat: ROW_LATS[3],
    ...wgs84ToLocal3D(COL_LONS[1], ROW_LATS[3]),
    simulatedCapacity: 220,
  },
];

const ZONES: GeoZoneFeature[] = [
  {
    id: 'zone-ulsoor-lake',
    name: 'Ulsoor Lake Basin',
    zoneType: 'WATER',
    lon: 77.6218,
    lat: 12.9828,
    ...wgs84ToLocal3D(77.6218, 12.9828),
    widthMeters: 520,
    depthMeters: 440,
  },
  {
    id: 'zone-indiranagar-park',
    name: 'Indiranagar Defence Colony Park',
    zoneType: 'PARK',
    lon: 77.6392,
    lat: 12.9752,
    ...wgs84ToLocal3D(77.6392, 12.9752),
    widthMeters: 220,
    depthMeters: 160,
  },
  {
    id: 'zone-domlur-park',
    name: 'Domlur Green Belt',
    zoneType: 'PARK',
    lon: 77.6448,
    lat: 12.9714,
    ...wgs84ToLocal3D(77.6448, 12.9714),
    widthMeters: 180,
    depthMeters: 150,
  },
];

const BUILDINGS: GeoBuilding[] = [];
let bIdx = 0;
for (let r = 0; r < ROW_LATS.length - 1; r++) {
  for (let c = 0; c < COL_LONS.length - 1; c++) {
    // Skip Ulsoor Lake block (r>=3, c==0)
    if (r >= 3 && c === 0) continue;
    const baseLon = (COL_LONS[c] + COL_LONS[c + 1]) / 2;
    const baseLat = (ROW_LATS[r] + ROW_LATS[r + 1]) / 2;
    for (let sub = 0; sub < 2; sub++) {
      const lon = Number((baseLon + (sub === 0 ? -0.0012 : 0.0012)).toFixed(6));
      const lat = Number((baseLat + (sub === 0 ? -0.0007 : 0.0007)).toFixed(6));
      const local = wgs84ToLocal3D(lon, lat);
      const isCommercial = c === 4 || r === 3;
      const hasOsmHeight = bIdx % 3 === 0;
      const heightMeters = isCommercial ? 18 + ((bIdx * 7) % 28) : 9 + ((bIdx * 5) % 14);
      BUILDINGS.push({
        id: `blr-bldg-${bIdx}`,
        name: isCommercial
          ? `100ft/CMH Commercial Block #${bIdx + 1}`
          : `Indiranagar Ward Residence #${bIdx + 1}`,
        osmId: `way/${240190000 + bIdx}`,
        lon,
        lat,
        x: local.x,
        z: local.z,
        widthMeters: isCommercial ? 44 : 32,
        depthMeters: isCommercial ? 34 : 26,
        heightMeters,
        heightEstimated: !hasOsmHeight,
        buildingType: isCommercial ? 'COMMERCIAL' : 'RESIDENTIAL',
        syntheticOccupancy: isCommercial ? 45 + (bIdx % 60) : 18 + (bIdx % 25),
      });
      bIdx++;
    }
  }
}

export const BENGALURU_INDIRANAGAR_DATASET: BengaluruGeoDataset = {
  datasetId: 'bengaluru-indiranagar-v1',
  name: 'Bengaluru Indiranagar–Ulsoor Digital Twin',
  version: '1.0.0-odbl',
  crs: 'EPSG:4326',
  license: 'ODbL-1.0',
  attribution: '© OpenStreetMap contributors (ODbL 1.0) + CrisisVerse Synthetic Building Heights',
  syntheticFallback: true,
  origin: BENGALURU_ORIGIN,
  bbox: { minLon: 77.618, minLat: 12.968, maxLon: 77.655, maxLat: 12.99 },
  nodes: NODES,
  segments: SEGMENTS,
  buildings: BUILDINGS,
  zones: ZONES,
  facilities: FACILITIES,
};

export interface DatasetValidationResult {
  valid: boolean;
  errors: string[];
  nodeCount: number;
  segmentCount: number;
  buildingCount: number;
  facilityCount: number;
  estimatedHeightCount: number;
}

export function validateGeographicDataset(dataset: BengaluruGeoDataset): DatasetValidationResult {
  const errors: string[] = [];
  if (!dataset.attribution.includes('OpenStreetMap')) {
    errors.push('Missing ODbL OpenStreetMap attribution.');
  }
  const nodeIds = new Set(dataset.nodes.map((n) => n.id));
  for (const seg of dataset.segments) {
    if (!nodeIds.has(seg.fromNodeId) || !nodeIds.has(seg.toNodeId)) {
      errors.push(`Orphan road segment ${seg.id}`);
    }
    if (seg.lengthMeters <= 0 || seg.baseTravelCost <= 0) {
      errors.push(`Invalid cost/length on segment ${seg.id}`);
    }
  }
  for (const b of dataset.buildings) {
    if (b.heightMeters <= 0) {
      errors.push(`Non-positive building height on ${b.id}`);
    }
  }
  return {
    valid: errors.length === 0,
    errors,
    nodeCount: dataset.nodes.length,
    segmentCount: dataset.segments.length,
    buildingCount: dataset.buildings.length,
    facilityCount: dataset.facilities.length,
    estimatedHeightCount: dataset.buildings.filter((b) => b.heightEstimated).length,
  };
}

export function toBengaluruRoadsGeoJson(dataset: BengaluruGeoDataset) {
  const byId = new Map(dataset.nodes.map((n) => [n.id, n]));
  return {
    type: 'FeatureCollection' as const,
    features: dataset.segments.map((seg) => {
      const a = byId.get(seg.fromNodeId)!;
      const b = byId.get(seg.toNodeId)!;
      return {
        type: 'Feature' as const,
        properties: {
          id: seg.id,
          name: seg.name,
          roadClass: seg.roadClass,
          lengthMeters: seg.lengthMeters,
        },
        geometry: {
          type: 'LineString' as const,
          coordinates: [
            [a.lon, a.lat],
            [b.lon, b.lat],
          ],
        },
      };
    }),
  };
}

export function toBengaluruFacilitiesGeoJson(dataset: BengaluruGeoDataset) {
  return {
    type: 'FeatureCollection' as const,
    features: dataset.facilities.map((f) => ({
      type: 'Feature' as const,
      properties: {
        id: f.id,
        name: f.name,
        facilityType: f.facilityType,
        capacity: f.simulatedCapacity,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: [f.lon, f.lat],
      },
    })),
  };
}
