import type { CityLayout, CivilianGroup, EmergencyUnit, ShelterNode } from '@sim/index';
import { useSimulationStore } from '@/store/useSimulationStore';

interface MinimapProps {
  city?: CityLayout;
  units: EmergencyUnit[];
  shelters: ShelterNode[];
  civilians: CivilianGroup[];
}

export function Minimap({ city, units, shelters, civilians }: MinimapProps) {
  const selectedUnitId = useSimulationStore((s) => s.selectedUnitId);
  const selectUnit = useSimulationStore((s) => s.selectUnit);

  if (!city) return null;

  const toMap = (v: number) => ((v + 30) / 60) * 140;

  return (
    <div className="rounded-lg border border-slate-700/70 bg-slate-950/90 p-2">
      <div className="mb-1 flex items-center justify-between text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
        <span>Tactical Minimap</span>
        <span className="text-cyan-400">600m × 600m</span>
      </div>
      <svg viewBox="0 0 140 140" className="h-32 w-full rounded bg-[#070b14]">
        {/* Canal */}
        {city.waterBodies.map((w) => (
          <rect
            key={w.id}
            x={0}
            y={toMap(w.center.z - w.depth / 2)}
            width={140}
            height={(w.depth / 60) * 140}
            fill="#0c4a6e"
            opacity={0.75}
          />
        ))}

        {/* Roads */}
        {Object.values(city.roadGraph.edges).map((edge) => {
          const from = city.roadGraph.nodes[edge.fromNodeId];
          const to = city.roadGraph.nodes[edge.toNodeId];
          if (!from || !to) return null;
          return (
            <line
              key={edge.id}
              x1={toMap(from.position.x)}
              y1={toMap(from.position.z)}
              x2={toMap(to.position.x)}
              y2={toMap(to.position.z)}
              stroke={edge.blocked ? '#ef4444' : edge.floodDepth > 0.1 ? '#38bdf8' : '#334155'}
              strokeWidth={edge.blocked ? 2.2 : 1.5}
            />
          );
        })}

        {/* Shelters */}
        {shelters.map((s) => (
          <rect
            key={s.id}
            x={toMap(s.position.x) - 3}
            y={toMap(s.position.z) - 3}
            width={6}
            height={6}
            rx={1}
            fill="#10b981"
          />
        ))}

        {/* Stranded Civilians */}
        {civilians
          .filter((c) => c.status !== 'SHELTERED' && c.count > 0)
          .map((c) => (
            <circle
              key={c.id}
              cx={toMap(c.position.x)}
              cy={toMap(c.position.z)}
              r={3.5}
              fill={c.status === 'INJURED' ? '#ef4444' : '#f59e0b'}
            />
          ))}

        {/* Emergency Units */}
        {units.map((u) => {
          const isSelected = u.id === selectedUnitId;
          return (
            <g key={u.id} className="cursor-pointer" onClick={() => selectUnit(u.id)}>
              {isSelected && (
                <circle
                  cx={toMap(u.position.x)}
                  cy={toMap(u.position.z)}
                  r={6}
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth={1.2}
                />
              )}
              <circle
                cx={toMap(u.position.x)}
                cy={toMap(u.position.z)}
                r={3.2}
                fill="#22d3ee"
                stroke="#0f172a"
                strokeWidth={1}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
