import type { BuildingDamageState } from "./disaster";
import type { Coordinates3D } from "./domain";

export type BuildingCategory =
  | "RESIDENTIAL"
  | "APARTMENT"
  | "COMMERCIAL"
  | "OFFICE"
  | "HOSPITAL"
  | "FIRE_STATION"
  | "POLICE_STATION"
  | "RESCUE_STATION"
  | "SHELTER"
  | "SCHOOL"
  | "PARK";

export interface BuildingNode {
  id: string;
  name: string;
  category: BuildingCategory;
  position: Coordinates3D;
  size: { width: number; depth: number };
  height: number;
  color: string;
  capacity: number;
  occupied: number;
  flooded: boolean;
  powerOnline: boolean;
  roadNodeId: string;
  damageState?: BuildingDamageState;
  onFire?: boolean;
}

export interface RoadNode {
  id: string;
  position: Coordinates3D;
  isIntersection: boolean;
  hasTrafficSignal: boolean;
  flooded: boolean;
}

export interface RoadEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  length: number;
  isBridge: boolean;
  blocked: boolean;
  floodDepth: number; // meters
  speedLimit: number; // units per second
  congestionFactor?: number; // 1.0 = normal, > 1.0 = delayed
}

export interface RoadGraph {
  nodes: Record<string, RoadNode>;
  edges: Record<string, RoadEdge>;
  adjacency: Record<string, string[]>; // nodeId -> edgeIds
}

export interface WaterBody {
  id: string;
  name: string;
  center: Coordinates3D;
  width: number;
  depth: number;
}

export interface TreeProp {
  id: string;
  position: Coordinates3D;
  scale: number;
}

export interface StreetlightProp {
  id: string;
  position: Coordinates3D;
}

export interface CivilianVehicleProp {
  id: string;
  position: Coordinates3D;
  rotationY: number;
  color: string;
}

export interface CityLayout {
  seed: number;
  name: string;
  disclaimer: string;
  gridSize: number;
  buildings: BuildingNode[];
  roadGraph: RoadGraph;
  waterBodies: WaterBody[];
  trees: TreeProp[];
  streetlights: StreetlightProp[];
  civilianVehicles: CivilianVehicleProp[];
}
