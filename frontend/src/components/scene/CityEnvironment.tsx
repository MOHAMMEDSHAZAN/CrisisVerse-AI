import { useState } from 'react';
import type { BuildingNode, CityLayout, HazardZone } from '@sim/index';
import { useSimulationStore } from '@/store/useSimulationStore';
import { InstancedCityProps } from './InstancedCityProps';

interface CityEnvironmentProps {
  city: CityLayout;
  hazards: HazardZone[];
}

export function CityEnvironment({ city, hazards }: CityEnvironmentProps) {
  const selectedEntityId = useSimulationStore((s) => s.gameState.selectedEntityId);
  const selectedUnitId = useSimulationStore((s) => s.selectedUnitId);
  const assignMode = useSimulationStore((s) => s.assignMode);
  const selectEntity = useSimulationStore((s) => s.selectEntity);
  const dispatchUnit = useSimulationStore((s) => s.dispatchUnit);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const handleBuildingClick = (building: BuildingNode) => {
    if (assignMode && selectedUnitId) {
      dispatchUnit(selectedUnitId, building.position, building.id);
      return;
    }
    selectEntity(building.id, 'BUILDING');
  };

  return (
    <group>
      {/* Ground Base */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow>
        <planeGeometry args={[90, 90]} />
        <meshStandardMaterial color="#090e1a" roughness={0.95} />
      </mesh>

      {/* Water Bodies (Canal) */}
      {city.waterBodies.map((water) => (
        <mesh
          key={water.id}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[water.center.x, 0.01, water.center.z]}
          receiveShadow
        >
          <planeGeometry args={[water.width, water.depth]} />
          <meshStandardMaterial color="#0369a1" metalness={0.35} roughness={0.25} />
        </mesh>
      ))}

      {/* Road Network Edges */}
      {Object.values(city.roadGraph.edges).map((edge) => {
        const from = city.roadGraph.nodes[edge.fromNodeId];
        const to = city.roadGraph.nodes[edge.toNodeId];
        if (!from || !to) return null;

        const midX = (from.position.x + to.position.x) / 2;
        const midZ = (from.position.z + to.position.z) / 2;
        const isHorizontal =
          Math.abs(to.position.x - from.position.x) > Math.abs(to.position.z - from.position.z);
        const roadColor = edge.blocked
          ? '#7f1d1d'
          : edge.floodDepth > 0.1
            ? '#0c4a6e'
            : (edge.congestionFactor ?? 1) > 1.2
              ? '#78350f'
              : edge.isBridge
                ? '#334155'
                : '#1e293b';

        return (
          <group key={edge.id} position={[midX, edge.isBridge ? 0.12 : 0.02, midZ]}>
            <mesh rotation={[-Math.PI / 2, 0, isHorizontal ? 0 : Math.PI / 2]} receiveShadow>
              <planeGeometry args={[edge.length, 1.85]} />
              <meshStandardMaterial color={roadColor} roughness={0.85} />
            </mesh>
            {edge.blocked && (
              <mesh position={[0, 0.18, 0]}>
                <boxGeometry args={[isHorizontal ? 0.45 : 1.9, 0.28, isHorizontal ? 1.9 : 0.45]} />
                <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.5} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Traffic Signals at Intersections */}
      {Object.values(city.roadGraph.nodes)
        .filter((n) => n.hasTrafficSignal)
        .map((node) => (
          <group
            key={`sig-${node.id}`}
            position={[node.position.x - 1.05, 0, node.position.z - 1.05]}
          >
            <mesh position={[0, 0.75, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 1.5, 6]} />
              <meshStandardMaterial color="#475569" />
            </mesh>
            <mesh position={[0, 1.5, 0]}>
              <boxGeometry args={[0.16, 0.34, 0.16]} />
              <meshStandardMaterial
                color={node.flooded ? '#ef4444' : '#10b981'}
                emissive={node.flooded ? '#ef4444' : '#10b981'}
                emissiveIntensity={0.7}
              />
            </mesh>
          </group>
        ))}

      {/* Buildings */}
      {city.buildings.map((building) => {
        const isSelected = selectedEntityId === building.id;
        const isHovered = hoveredId === building.id;
        const dmg = building.damageState ?? 'OPERATIONAL';
        const isDamaged = dmg === 'MAJOR_DAMAGE' || dmg === 'INACCESSIBLE' || dmg === 'DESTROYED';
        const effectiveHeight = dmg === 'DESTROYED' ? building.height * 0.45 : building.height;

        const baseColor = building.onFire
          ? '#9a3412'
          : building.flooded
            ? '#0369a1'
            : dmg === 'DESTROYED'
              ? '#3f3f46'
              : dmg === 'MAJOR_DAMAGE' || dmg === 'INACCESSIBLE'
                ? '#78350f'
                : building.color;

        return (
          <group
            key={building.id}
            position={[building.position.x, 0, building.position.z]}
            onClick={(e) => {
              e.stopPropagation();
              handleBuildingClick(building);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredId(building.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHoveredId(null);
              document.body.style.cursor = 'auto';
            }}
          >
            <mesh
              position={[0, effectiveHeight / 2, 0]}
              rotation={[0, 0, dmg === 'DESTROYED' ? 0.08 : 0]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[building.size.width, effectiveHeight, building.size.depth]} />
              <meshStandardMaterial
                color={baseColor}
                emissive={
                  isSelected
                    ? '#06b6d4'
                    : isHovered
                      ? '#38bdf8'
                      : building.onFire
                        ? '#ea580c'
                        : '#000000'
                }
                emissiveIntensity={isSelected ? 0.45 : isHovered ? 0.25 : building.onFire ? 0.4 : 0}
                roughness={0.65}
                metalness={building.category === 'OFFICE' ? 0.45 : 0.15}
              />
            </mesh>

            {/* Selection Ring */}
            {isSelected && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
                <ringGeometry
                  args={[
                    Math.max(building.size.width, building.size.depth) * 0.65,
                    Math.max(building.size.width, building.size.depth) * 0.78,
                    24,
                  ]}
                />
                <meshBasicMaterial color="#06b6d4" />
              </mesh>
            )}

            {/* Structural Damage Indicator */}
            {isDamaged && (
              <mesh position={[0, effectiveHeight + 0.55, 0]}>
                <tetrahedronGeometry args={[0.32, 0]} />
                <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.8} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Flood Hazard Zones */}
      {hazards
        .filter((h) => h.type === 'FLOOD')
        .map((hazard) => {
          const visualRadius = hazard.radiusMeters / 30;
          const isSelected = selectedEntityId === hazard.id;
          return (
            <group
              key={hazard.id}
              position={[hazard.center.x, 0.06, hazard.center.z]}
              onClick={(e) => {
                e.stopPropagation();
                selectEntity(hazard.id, 'HAZARD');
              }}
            >
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[visualRadius, 48]} />
                <meshStandardMaterial
                  color="#0284c7"
                  transparent
                  opacity={0.28 + hazard.intensity * 0.24}
                  roughness={0.2}
                  metalness={0.2}
                />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
                <ringGeometry args={[visualRadius * 0.96, visualRadius, 48]} />
                <meshBasicMaterial
                  color={isSelected ? '#f8fafc' : '#38bdf8'}
                  transparent
                  opacity={0.75}
                />
              </mesh>
            </group>
          );
        })}

      {/* Parked Civilian Vehicles */}
      {city.civilianVehicles.map((veh) => (
        <mesh
          key={veh.id}
          position={[veh.position.x, veh.position.y, veh.position.z]}
          rotation={[0, veh.rotationY, 0]}
          castShadow
        >
          <boxGeometry args={[0.72, 0.34, 0.42]} />
          <meshStandardMaterial color={veh.color} roughness={0.5} metalness={0.3} />
        </mesh>
      ))}

      {/* Instanced Trees & Streetlights */}
      <InstancedCityProps trees={city.trees} streetlights={city.streetlights} />
    </group>
  );
}
