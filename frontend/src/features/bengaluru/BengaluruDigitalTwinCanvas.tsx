import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  BENGALURU_INDIRANAGAR_DATASET,
  type GeoBuilding,
} from '@/data/bengaluru/indiranagarUlsoorGeo';
import type { BengaluruSimState } from './bengaluruSimulationEngine';

export type CameraPreset = 'ISOMETRIC' | 'TOP_DOWN' | 'ORBIT';
export type LightingMode = 'DAY' | 'NIGHT';

interface BengaluruDigitalTwinCanvasProps {
  simState: BengaluruSimState;
  cameraPreset: CameraPreset;
  lightingMode: LightingMode;
  rainEnabled: boolean;
  selectedBuildingId: string | null;
  selectedVehicleId: string | null;
  highlightRouteNodeIds: string[];
  onSelectBuilding: (building: GeoBuilding) => void;
  onSelectVehicle: (vehicleId: string) => void;
}

function CameraRig({ preset }: { preset: CameraPreset }) {
  const { camera } = useThree();
  useEffect(() => {
    if (preset === 'TOP_DOWN') {
      camera.position.set(0, 210, 0.1);
    } else if (preset === 'ISOMETRIC') {
      camera.position.set(130, 120, 140);
    } else {
      camera.position.set(95, 85, 115);
    }
    camera.lookAt(0, 0, 0);
  }, [camera, preset]);
  return null;
}

function InstancedBuildings({
  selectedBuildingId,
  onSelectBuilding,
}: {
  selectedBuildingId: string | null;
  onSelectBuilding: (b: GeoBuilding) => void;
}) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const buildings = BENGALURU_INDIRANAGAR_DATASET.buildings;

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    buildings.forEach((b, i) => {
      const h = Math.max(0.8, b.heightMeters * 0.18);
      dummy.position.set(b.x, h / 2, b.z);
      dummy.scale.set(b.widthMeters * 0.08, h, b.depthMeters * 0.08);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      if (b.id === selectedBuildingId) {
        color.set('#22d3ee');
      } else if (b.buildingType === 'COMMERCIAL') {
        color.set(b.heightEstimated ? '#3b82f6' : '#60a5fa');
      } else {
        color.set(b.heightEstimated ? '#475569' : '#64748b');
      }
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [buildings, selectedBuildingId]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, buildings.length]}
      frustumCulled
      onClick={(e) => {
        e.stopPropagation();
        if (typeof e.instanceId === 'number' && buildings[e.instanceId]) {
          onSelectBuilding(buildings[e.instanceId]);
        }
      }}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.65} metalness={0.15} />
    </instancedMesh>
  );
}

export function BengaluruDigitalTwinCanvas({
  simState,
  cameraPreset,
  lightingMode,
  rainEnabled,
  selectedBuildingId,
  selectedVehicleId,
  highlightRouteNodeIds,
  onSelectBuilding,
  onSelectVehicle,
}: BengaluruDigitalTwinCanvasProps) {
  const dataset = BENGALURU_INDIRANAGAR_DATASET;
  const nodeById = useMemo(() => new Map(dataset.nodes.map((n) => [n.id, n])), [dataset.nodes]);
  const closedSet = useMemo(() => new Set(simState.closedSegmentIds), [simState.closedSegmentIds]);
  const routeEdgeSet = useMemo(() => {
    const s = new Set<string>();
    for (let i = 0; i < highlightRouteNodeIds.length - 1; i++) {
      s.add(`${highlightRouteNodeIds[i]}->${highlightRouteNodeIds[i + 1]}`);
      s.add(`${highlightRouteNodeIds[i + 1]}->${highlightRouteNodeIds[i]}`);
    }
    return s;
  }, [highlightRouteNodeIds]);

  const isDay = lightingMode === 'DAY';

  return (
    <Canvas
      camera={{ position: [120, 110, 130], fov: 48, near: 0.5, far: 1200 }}
      dpr={[1, 1.5]}
      className="h-full w-full"
    >
      <color attach="background" args={[isDay ? '#0f1c30' : '#050914']} />
      <fog attach="fog" args={[isDay ? '#0f1c30' : '#050914', 180, 460]} />
      <ambientLight intensity={isDay ? 0.85 : 0.42} />
      <directionalLight position={[90, 140, 70]} intensity={isDay ? 1.2 : 0.55} />
      <CameraRig preset={cameraPreset} />
      <OrbitControls maxPolarAngle={Math.PI / 2.1} minDistance={25} maxDistance={320} />

      {/* Ground plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[380, 260]} />
        <meshStandardMaterial color={isDay ? '#162238' : '#0b1220'} />
      </mesh>

      {/* Water & Park zones (Ulsoor Lake, Indiranagar Park, Domlur Park) */}
      {dataset.zones.map((z) => (
        <mesh key={z.id} rotation={[-Math.PI / 2, 0, 0]} position={[z.x, 0.04, z.z]}>
          <planeGeometry args={[z.widthMeters * 0.08, z.depthMeters * 0.08]} />
          <meshStandardMaterial
            color={z.zoneType === 'WATER' ? '#0284c7' : '#15803d'}
            roughness={z.zoneType === 'WATER' ? 0.2 : 0.85}
          />
        </mesh>
      ))}

      {/* Geographic Road Segments */}
      {dataset.segments.map((seg) => {
        const a = nodeById.get(seg.fromNodeId);
        const b = nodeById.get(seg.toNodeId);
        if (!a || !b) return null;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        const angle = Math.atan2(dx, dz);
        const isClosed = closedSet.has(seg.id);
        const isRoute = routeEdgeSet.has(`${a.id}->${b.id}`);
        const width =
          seg.roadClass === 'ARTERIAL' ? 1.6 : seg.roadClass === 'SECONDARY' ? 1.1 : 0.8;
        const color = isClosed ? '#ef4444' : isRoute ? '#22d3ee' : '#334155';
        return (
          <mesh
            key={seg.id}
            position={[(a.x + b.x) / 2, isRoute ? 0.14 : 0.08, (a.z + b.z) / 2]}
            rotation={[0, angle, 0]}
          >
            <boxGeometry args={[width, 0.08, len]} />
            <meshStandardMaterial
              color={color}
              emissive={isClosed ? '#991b1b' : isRoute ? '#0891b2' : '#000000'}
              emissiveIntensity={isClosed || isRoute ? 0.7 : 0}
            />
          </mesh>
        );
      })}

      {/* Instanced Buildings (OSM-mapped + deterministic estimated heights) */}
      <InstancedBuildings
        selectedBuildingId={selectedBuildingId}
        onSelectBuilding={onSelectBuilding}
      />

      {/* Emergency Facilities */}
      {dataset.facilities.map((f) => (
        <mesh key={f.id} position={[f.x, 3.2, f.z]}>
          <octahedronGeometry args={[1.6, 0]} />
          <meshStandardMaterial
            color={
              f.facilityType === 'HOSPITAL'
                ? '#10b981'
                : f.facilityType === 'FIRE_STATION'
                  ? '#f97316'
                  : f.facilityType === 'POWER_SUBSTATION'
                    ? '#eab308'
                    : '#a855f7'
            }
            emissive="#0f172a"
          />
        </mesh>
      ))}

      {/* Hazard Zones */}
      {simState.hazards.map((h) => (
        <mesh key={h.id} rotation={[-Math.PI / 2, 0, 0]} position={[h.x, 0.22, h.z]}>
          <ringGeometry args={[h.radiusUnits * 0.45, h.radiusUnits, 24]} />
          <meshBasicMaterial
            color={
              h.type === 'FLOOD'
                ? '#0ea5e9'
                : h.type === 'FIRE'
                  ? '#f97316'
                  : h.type === 'BLACKOUT'
                    ? '#eab308'
                    : '#ef4444'
            }
            transparent
            opacity={0.45}
          />
        </mesh>
      ))}

      {/* Emergency Vehicles */}
      {simState.vehicles.map((v) => {
        const isSel = v.id === selectedVehicleId;
        const color =
          v.type === 'AMBULANCE'
            ? '#34d399'
            : v.type === 'FIRE_TRUCK'
              ? '#fb923c'
              : v.type === 'RESCUE_BOAT'
                ? '#38bdf8'
                : '#facc15';
        return (
          <mesh
            key={v.id}
            position={[v.x, 1.4, v.z]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectVehicle(v.id);
            }}
          >
            <boxGeometry args={[isSel ? 2.8 : 2.1, 1.4, isSel ? 3.8 : 3.0]} />
            <meshStandardMaterial
              color={color}
              emissive={isSel ? '#ffffff' : color}
              emissiveIntensity={isSel ? 0.5 : 0.2}
            />
          </mesh>
        );
      })}

      {/* Simple rain indicator grid when rainEnabled */}
      {rainEnabled && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 14, 0]}>
          <planeGeometry args={[320, 220]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.04} />
        </mesh>
      )}
    </Canvas>
  );
}
