import { useState } from 'react';
import { Line } from '@react-three/drei';
import type { CivilianGroup, EmergencyUnit, UnitType } from '@sim/index';
import { useSimulationStore } from '@/store/useSimulationStore';

const UNIT_COLORS: Record<UnitType, { body: string; accent: string }> = {
  AMBULANCE: { body: '#f8fafc', accent: '#ef4444' },
  FIRE_TRUCK: { body: '#dc2626', accent: '#f59e0b' },
  POLICE_VEHICLE: { body: '#1e3a8a', accent: '#38bdf8' },
  RESCUE_VEHICLE: { body: '#ea580c', accent: '#facc15' },
  RESCUE_TEAM: { body: '#ea580c', accent: '#facc15' },
  DRONE: { body: '#06b6d4', accent: '#f8fafc' },
  HELICOPTER: { body: '#0ea5e9', accent: '#f8fafc' },
};

export function EmergencyVehicles({
  units,
  civilians,
}: {
  units: EmergencyUnit[];
  civilians: CivilianGroup[];
}) {
  const selectedUnitId = useSimulationStore((s) => s.selectedUnitId);
  const selectedEntityId = useSimulationStore((s) => s.gameState.selectedEntityId);
  const assignMode = useSimulationStore((s) => s.assignMode);
  const selectUnit = useSimulationStore((s) => s.selectUnit);
  const dispatchUnit = useSimulationStore((s) => s.dispatchUnit);
  const [hoveredUnitId, setHoveredUnitId] = useState<string | null>(null);

  const activeUnit = units.find((u) => u.id === selectedUnitId);
  const routePoints: Array<[number, number, number]> =
    activeUnit && activeUnit.routeWaypoints && activeUnit.routeWaypoints.length > 0
      ? [
          [activeUnit.position.x, 0.25, activeUnit.position.z],
          ...activeUnit.routeWaypoints.map((p): [number, number, number] => [p.x, 0.25, p.z]),
        ]
      : [];

  return (
    <group>
      {/* Planned Route Overlay for Selected Unit */}
      {routePoints.length >= 2 && (
        <Line
          points={routePoints}
          color="#06b6d4"
          lineWidth={3}
          dashed
          dashSize={0.6}
          gapSize={0.3}
        />
      )}

      {/* Emergency Vehicles */}
      {units.map((unit) => {
        const isSelected = selectedUnitId === unit.id || selectedEntityId === unit.id;
        const isHovered = hoveredUnitId === unit.id;
        const palette = UNIT_COLORS[unit.type] ?? UNIT_COLORS.RESCUE_VEHICLE;

        return (
          <group
            key={unit.id}
            position={[unit.position.x, 0.32, unit.position.z]}
            onClick={(e) => {
              e.stopPropagation();
              selectUnit(unit.id);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredUnitId(unit.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHoveredUnitId(null);
              document.body.style.cursor = 'auto';
            }}
          >
            {/* Vehicle Chassis */}
            <mesh castShadow>
              <boxGeometry args={[1.05, 0.52, 0.65]} />
              <meshStandardMaterial
                color={palette.body}
                emissive={isSelected ? '#06b6d4' : isHovered ? '#38bdf8' : '#000000'}
                emissiveIntensity={isSelected ? 0.35 : isHovered ? 0.2 : 0}
                roughness={0.4}
                metalness={0.3}
              />
            </mesh>

            {/* Lightbar */}
            <mesh position={[0, 0.32, 0]}>
              <boxGeometry args={[0.35, 0.14, 0.45]} />
              <meshStandardMaterial
                color={palette.accent}
                emissive={palette.accent}
                emissiveIntensity={unit.status === 'IDLE' ? 0.3 : 1.0}
              />
            </mesh>

            {/* Selection Ring */}
            {isSelected && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.25, 0]}>
                <ringGeometry args={[0.85, 1.08, 24]} />
                <meshBasicMaterial color="#06b6d4" />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Stranded / Injured Civilian SOS Beacons */}
      {civilians
        .filter((c) => c.status !== 'SHELTERED' && c.count > 0)
        .map((civ) => {
          const isInjured = civ.status === 'INJURED';
          return (
            <group
              key={civ.id}
              position={[civ.position.x, 1.8, civ.position.z]}
              onClick={(e) => {
                e.stopPropagation();
                if (selectedUnitId) {
                  dispatchUnit(selectedUnitId, civ.position, civ.id);
                }
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                document.body.style.cursor = assignMode || selectedUnitId ? 'crosshair' : 'pointer';
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'auto';
              }}
            >
              <mesh>
                <octahedronGeometry args={[0.45, 0]} />
                <meshStandardMaterial
                  color={isInjured ? '#ef4444' : '#f59e0b'}
                  emissive={isInjured ? '#dc2626' : '#d97706'}
                  emissiveIntensity={0.85}
                />
              </mesh>
            </group>
          );
        })}
    </group>
  );
}
