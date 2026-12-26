import { useState } from 'react';
import {
  Flame,
  HeartPulse,
  Package,
  RotateCw,
  ShieldAlert,
  Truck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface VehicleSpec {
  id: string;
  name: string;
  role: string;
  speedKmh: number;
  capacity: number;
  fuelRangeKm: number;
  specialty: string;
  accent: string;
  description: string;
}

const VEHICLE_FLEET: VehicleSpec[] = [
  {
    id: 'ambulance',
    name: 'Rapid Trauma Ambulance',
    role: 'Medical Response',
    speedKmh: 78,
    capacity: 4,
    fuelRangeKm: 320,
    specialty: 'Civilian Triage & Hospital Evacuation',
    accent: '#22C55E',
    description:
      'High-speed medical unit equipped for urgent civilian stabilization and hospital transport.',
  },
  {
    id: 'fire_engine',
    name: 'Heavy Foam Fire Engine',
    role: 'Fire & Hazmat',
    speedKmh: 62,
    capacity: 6,
    fuelRangeKm: 260,
    specialty: 'Fire Suppression & Thermal Containment',
    accent: '#EF4444',
    description:
      'Suppresses multi-building urban fires and clears thermal blockages along arterial roads.',
  },
  {
    id: 'police',
    name: 'Tactical Traffic Patrol',
    role: 'Traffic & Crowd Control',
    speedKmh: 86,
    capacity: 2,
    fuelRangeKm: 380,
    specialty: 'Intersection Clearing & Perimeter Security',
    accent: '#22C5E5',
    description:
      'Clears congested intersections and opens priority corridors for slower rescue convoys.',
  },
  {
    id: 'sar',
    name: 'Urban Search & Rescue',
    role: 'Flood & Collapse Rescue',
    speedKmh: 58,
    capacity: 8,
    fuelRangeKm: 290,
    specialty: 'High-Water Extraction & Structural Rescue',
    accent: '#FFB020',
    description:
      'All-terrain extraction unit built for flooded zones and earthquake-damaged structures.',
  },
  {
    id: 'supply',
    name: 'Mobile Logistics Carrier',
    role: 'Field Resupply',
    speedKmh: 54,
    capacity: 12,
    fuelRangeKm: 410,
    specialty: 'Medical Kits, Fuel & Emergency Generators',
    accent: '#A855F7',
    description:
      'Delivers medical kits and backup power to overloaded shelters and blackout zones.',
  },
];

export function VehicleGarageModal({ onClose }: { onClose: () => void }) {
  const [selectedId, setSelectedId] = useState<string>(VEHICLE_FLEET[0].id);
  const [yawDeg, setYawDeg] = useState<number>(20);
  const [zoom, setZoom] = useState<number>(1);

  const active = VEHICLE_FLEET.find((v) => v.id === selectedId) ?? VEHICLE_FLEET[0];

  const renderIcon = (id: string, color: string) => {
    const cls = 'h-16 w-16 transition-transform duration-300';
    if (id === 'ambulance') return <HeartPulse className={cls} style={{ color }} />;
    if (id === 'fire_engine') return <Flame className={cls} style={{ color }} />;
    if (id === 'police') return <ShieldAlert className={cls} style={{ color }} />;
    if (id === 'supply') return <Package className={cls} style={{ color }} />;
    return <Truck className={cls} style={{ color }} />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-4xl rounded-2xl border border-[#22C5E5]/30 bg-[#0B1120] p-5 text-[#F2F5F9] shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-bold tracking-wide uppercase">Emergency Vehicle Garage</h2>
            <p className="text-xs text-slate-400">
              Inspect fleet capabilities before deploying into a disaster zone
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Vehicle Garage"
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-[#182638] text-slate-300 hover:border-[#22C5E5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-[240px_1fr]">
          <div className="space-y-2">
            {VEHICLE_FLEET.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedId(v.id)}
                className={`flex min-h-[48px] w-full cursor-pointer flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                  v.id === active.id
                    ? 'border-[#22C5E5] bg-[#182638] text-[#F2F5F9]'
                    : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="text-xs font-bold">{v.name}</span>
                <span className="text-[11px] text-slate-400">{v.role}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#182638]/55 p-4">
            <div className="relative flex h-44 items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-[#0B1120]">
              <div
                style={{
                  transform: `perspective(600px) rotateY(${yawDeg}deg) scale(${zoom})`,
                }}
                className="flex flex-col items-center justify-center transition-transform duration-200"
              >
                {renderIcon(active.id, active.accent)}
                <span className="mt-2 rounded-full border border-slate-700 bg-slate-900 px-3 py-0.5 text-[11px] font-semibold text-slate-200">
                  {active.role}
                </span>
              </div>

              <div className="absolute right-3 bottom-3 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setYawDeg((d) => d + 35)}
                  aria-label="Rotate vehicle preview"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-[#182638] text-slate-200 hover:border-[#22C5E5]"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.15).toFixed(2))))}
                  aria-label="Zoom in vehicle preview"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-[#182638] text-slate-200 hover:border-[#22C5E5]"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.15).toFixed(2))))}
                  aria-label="Zoom out vehicle preview"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-[#182638] text-slate-200 hover:border-[#22C5E5]"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <h3 className="text-base font-bold text-[#F2F5F9]">{active.name}</h3>
                <p className="mt-1 text-xs text-slate-300">{active.description}</p>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-2.5">
                  <div className="text-[10px] text-slate-400 uppercase">Top Speed</div>
                  <div className="mt-0.5 font-bold text-[#22C5E5]">{active.speedKmh} km/h</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-2.5">
                  <div className="text-[10px] text-slate-400 uppercase">Capacity</div>
                  <div className="mt-0.5 font-bold text-[#22C55E]">{active.capacity} units</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-2.5">
                  <div className="text-[10px] text-slate-400 uppercase">Range</div>
                  <div className="mt-0.5 font-bold text-[#FFB020]">{active.fuelRangeKm} km</div>
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-xs text-slate-300">
                <span className="font-semibold text-[#22C5E5]">Specialty: </span>
                {active.specialty}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
