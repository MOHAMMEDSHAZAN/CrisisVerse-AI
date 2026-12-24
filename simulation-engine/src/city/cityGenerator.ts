import type {
  BuildingCategory,
  BuildingNode,
  CityLayout,
  CivilianVehicleProp,
  RoadEdge,
  RoadNode,
  StreetlightProp,
  TreeProp,
  WaterBody,
} from "../types/city";
import type { Coordinates3D } from "../types/domain";
import { SeededRandom } from "../utils/prng";

const GRID_COORDS = [-25, -15, -5, 5, 15, 25] as const;
const BLOCK_CENTERS_X = [-20, -10, 0, 10, 20] as const;
const BLOCK_CENTERS_Z = [-20, -10, 10, 20] as const;

interface CivicSlot {
  bx: number;
  bz: number;
  category: BuildingCategory;
  name: string;
  height: number;
  width: number;
  depth: number;
  color: string;
  capacity: number;
}

const CIVIC_SLOTS: CivicSlot[] = [
  {
    bx: 0,
    bz: 0,
    category: "HOSPITAL",
    name: "Indira Civic Hospital",
    height: 4.8,
    width: 5.4,
    depth: 4.8,
    color: "#e2e8f0",
    capacity: 180,
  },
  {
    bx: 4,
    bz: 3,
    category: "HOSPITAL",
    name: "East Basin Medical Center",
    height: 4.4,
    width: 5.0,
    depth: 4.6,
    color: "#cbd5e1",
    capacity: 150,
  },
  {
    bx: 3,
    bz: 0,
    category: "SHELTER",
    name: "North Civic Dome Shelter",
    height: 3.2,
    width: 5.8,
    depth: 5.4,
    color: "#10b981",
    capacity: 300,
  },
  {
    bx: 0,
    bz: 3,
    category: "SHELTER",
    name: "South Highlands Shelter",
    height: 3.0,
    width: 5.6,
    depth: 5.2,
    color: "#059669",
    capacity: 260,
  },
  {
    bx: 1,
    bz: 0,
    category: "FIRE_STATION",
    name: "Sector 2 Fire Station",
    height: 2.8,
    width: 4.8,
    depth: 4.4,
    color: "#dc2626",
    capacity: 40,
  },
  {
    bx: 4,
    bz: 0,
    category: "POLICE_STATION",
    name: "East Metro Police HQ",
    height: 3.1,
    width: 4.6,
    depth: 4.4,
    color: "#2563eb",
    capacity: 50,
  },
  {
    bx: 2,
    bz: 3,
    category: "RESCUE_STATION",
    name: "Basin Disaster Rescue Hub",
    height: 2.9,
    width: 5.0,
    depth: 4.6,
    color: "#ea580c",
    capacity: 60,
  },
  {
    bx: 1,
    bz: 2,
    category: "SCHOOL",
    name: "Banyan Tree Public School",
    height: 2.6,
    width: 5.2,
    depth: 4.4,
    color: "#eab308",
    capacity: 220,
  },
  {
    bx: 3,
    bz: 1,
    category: "PARK",
    name: "Lakeview Eco Park",
    height: 0.25,
    width: 6.4,
    depth: 6.4,
    color: "#15803d",
    capacity: 0,
  },
  {
    bx: 1,
    bz: 3,
    category: "PARK",
    name: "Jacaranda Commons Park",
    height: 0.25,
    width: 6.4,
    depth: 6.4,
    color: "#166534",
    capacity: 0,
  },
];

function nodeId(row: number, col: number): string {
  return `N_${row}_${col}`;
}

function distance3D(a: Coordinates3D, b: Coordinates3D): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.hypot(dx, dz);
}

function findClosestNodeId(
  nodes: Record<string, RoadNode>,
  pos: Coordinates3D,
): string {
  let bestId = "N_0_0";
  let bestDist = Infinity;
  for (const [id, node] of Object.entries(nodes)) {
    const d = distance3D(node.position, pos);
    if (d < bestDist) {
      bestDist = d;
      bestId = id;
    }
  }
  return bestId;
}

export function generateBengaluruInspiredCity(seed: number): CityLayout {
  const rng = new SeededRandom(seed);

  const nodes: Record<string, RoadNode> = {};
  const edges: Record<string, RoadEdge> = {};
  const adjacency: Record<string, string[]> = {};

  // 1. Build 6x6 connected road graph
  for (let r = 0; r < GRID_COORDS.length; r++) {
    for (let c = 0; c < GRID_COORDS.length; c++) {
      const id = nodeId(r, c);
      nodes[id] = {
        id,
        position: { x: GRID_COORDS[c], y: 0, z: GRID_COORDS[r] },
        isIntersection: true,
        hasTrafficSignal: r >= 1 && r <= 4 && c >= 1 && c <= 4,
        flooded: false,
      };
      adjacency[id] = [];
    }
  }

  const addEdge = (from: string, to: string, isBridge: boolean) => {
    const id = `E_${from}_${to}`;
    const len = distance3D(nodes[from].position, nodes[to].position);
    edges[id] = {
      id,
      fromNodeId: from,
      toNodeId: to,
      length: len,
      isBridge,
      blocked: false,
      floodDepth: 0,
      speedLimit: isBridge ? 7.5 : 6.5,
    };
    adjacency[from].push(id);
    adjacency[to].push(id);
  };

  for (let r = 0; r < GRID_COORDS.length; r++) {
    for (let c = 0; c < GRID_COORDS.length; c++) {
      if (c + 1 < GRID_COORDS.length) {
        addEdge(nodeId(r, c), nodeId(r, c + 1), false);
      }
      if (r + 1 < GRID_COORDS.length) {
        // Row 2 is z=-5, Row 3 is z=+5: edges between row 2 and row 3 cross the central canal!
        const crossesCanal = r === 2;
        addEdge(nodeId(r, c), nodeId(r + 1, c), crossesCanal);
      }
    }
  }

  // 2. Water bodies (central canal running east-west)
  const waterBodies: WaterBody[] = [
    {
      id: "water-basin-canal",
      name: "Ulsoor-Inspired Drainage Canal",
      center: { x: 0, y: 0.02, z: 0 },
      width: 56,
      depth: 4.2,
    },
  ];

  // 3. Buildings & Parks across the 20 city blocks
  const buildings: BuildingNode[] = [];
  const trees: TreeProp[] = [];
  let buildingCounter = 1;
  let treeCounter = 1;

  for (let bz = 0; bz < BLOCK_CENTERS_Z.length; bz++) {
    for (let bx = 0; bx < BLOCK_CENTERS_X.length; bx++) {
      const cx = BLOCK_CENTERS_X[bx];
      const cz = BLOCK_CENTERS_Z[bz];
      const civic = CIVIC_SLOTS.find((s) => s.bx === bx && s.bz === bz);

      if (civic) {
        const pos = { x: cx, y: 0, z: cz };
        buildings.push({
          id: `bld-${civic.category.toLowerCase()}-${buildingCounter++}`,
          name: civic.name,
          category: civic.category,
          position: pos,
          size: { width: civic.width, depth: civic.depth },
          height: civic.height,
          color: civic.color,
          capacity: civic.capacity,
          occupied:
            civic.category === "SHELTER" || civic.category === "HOSPITAL"
              ? rng.int(15, 45)
              : 0,
          flooded: false,
          powerOnline: true,
          roadNodeId: findClosestNodeId(nodes, pos),
        });

        if (civic.category === "PARK") {
          for (let t = 0; t < 7; t++) {
            trees.push({
              id: `tree-${treeCounter++}`,
              position: {
                x: cx + rng.range(-2.5, 2.5),
                y: 0,
                z: cz + rng.range(-2.5, 2.5),
              },
              scale: rng.range(0.85, 1.35),
            });
          }
        }
        continue;
      }

      // Subdivide standard urban block into 2-3 varied buildings
      const subCount = rng.int(2, 3);
      for (let s = 0; s < subCount; s++) {
        const offsetX = subCount === 2 ? (s === 0 ? -1.8 : 1.8) : (s - 1) * 2.1;
        const offsetZ = rng.range(-1.5, 1.5);
        const pos = { x: cx + offsetX, y: 0, z: cz + offsetZ };

        const roll = rng.next();
        let category: BuildingCategory = "RESIDENTIAL";
        let height = rng.range(1.6, 2.8);
        let color = rng.pick(["#475569", "#64748b", "#52525b"]);
        let capacity = rng.int(18, 40);
        let labelPrefix = "Residency";

        if (roll > 0.78) {
          category = "OFFICE";
          height = rng.range(4.5, 7.2);
          color = rng.pick(["#1e3a5f", "#1e293b", "#334155"]);
          capacity = rng.int(60, 120);
          labelPrefix = "Tech Tower";
        } else if (roll > 0.52) {
          category = "COMMERCIAL";
          height = rng.range(2.6, 4.2);
          color = rng.pick(["#3b4252", "#4c566a", "#374151"]);
          capacity = rng.int(30, 70);
          labelPrefix = "Commercial Complex";
        } else if (roll > 0.25) {
          category = "APARTMENT";
          height = rng.range(3.0, 4.8);
          color = rng.pick(["#57534e", "#44403c", "#475569"]);
          capacity = rng.int(40, 85);
          labelPrefix = "Apartments";
        }

        buildings.push({
          id: `bld-${buildingCounter}`,
          name: `${labelPrefix} #${buildingCounter}`,
          category,
          position: pos,
          size: {
            width: rng.range(1.8, 2.4),
            depth: rng.range(1.8, 2.6),
          },
          height,
          color,
          capacity,
          occupied: rng.int(10, Math.floor(capacity * 0.7)),
          flooded: false,
          powerOnline: true,
          roadNodeId: findClosestNodeId(nodes, pos),
        });
        buildingCounter++;
      }

      // Add a roadside tree near block corner
      trees.push({
        id: `tree-${treeCounter++}`,
        position: { x: cx + rng.range(-3.2, 3.2), y: 0, z: cz + 3.2 },
        scale: rng.range(0.75, 1.15),
      });
    }
  }

  // 4. Streetlights at intersections
  const streetlights: StreetlightProp[] = [];
  let lightCounter = 1;
  for (const node of Object.values(nodes)) {
    streetlights.push({
      id: `light-${lightCounter++}`,
      position: { x: node.position.x + 1.1, y: 0, z: node.position.z + 1.1 },
    });
  }

  // 5. Parked / ambient civilian vehicles along edges
  const civilianVehicles: CivilianVehicleProp[] = [];
  const edgeList = Object.values(edges).filter((e) => !e.isBridge);
  const vehicleColors = ["#94a3b8", "#e2e8f0", "#60a5fa", "#fbbf24", "#f87171"];
  for (let i = 0; i < 14 && i < edgeList.length; i++) {
    const edge = edgeList[rng.int(0, edgeList.length - 1)];
    const from = nodes[edge.fromNodeId].position;
    const to = nodes[edge.toNodeId].position;
    const t = rng.range(0.25, 0.75);
    const horizontal = Math.abs(to.x - from.x) > Math.abs(to.z - from.z);
    civilianVehicles.push({
      id: `civ-veh-${i + 1}`,
      position: {
        x: from.x + (to.x - from.x) * t + (horizontal ? 0 : 0.45),
        y: 0.18,
        z: from.z + (to.z - from.z) * t + (horizontal ? 0.45 : 0),
      },
      rotationY: horizontal ? 0 : Math.PI / 2,
      color: rng.pick(vehicleColors),
    });
  }

  return {
    seed,
    name: "Indiranagar-Ulsoor Basin Sector",
    disclaimer:
      "Fictional Bengaluru-inspired educational simulation. Not a live or geographically exact representation.",
    gridSize: 60,
    buildings,
    roadGraph: { nodes, edges, adjacency },
    waterBodies,
    trees,
    streetlights,
    civilianVehicles,
  };
}
