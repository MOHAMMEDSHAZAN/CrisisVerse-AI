import { useEffect, useState } from 'react';
import { Globe2, MapPin, Navigation, ShieldAlert, X } from 'lucide-react';
import { ApiError } from '@/api/apiClient';
import {
  type DisasterImpactView,
  type NearbyFacilityView,
  type SpatialCapabilitiesView,
  type SpatialRouteResponse,
  spatialApi,
} from '@/api/spatialApi';
import { ApiErrorAlert, LoadingSpinner } from '@/components/common/StatusStates';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

export function SpatialIntelligenceLabModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const authMode = useAuthStore((s) => s.mode);

  const [caps, setCaps] = useState<SpatialCapabilitiesView | null>(null);
  const [radiusMeters, setRadiusMeters] = useState(2000);
  const [nearby, setNearby] = useState<NearbyFacilityView[]>([]);
  const [impact, setImpact] = useState<DisasterImpactView | null>(null);
  const [route, setRoute] = useState<SpatialRouteResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (modal !== 'SPATIAL_LAB') return;
    void Promise.resolve().then(async () => {
      setLoading(true);
      setError(null);
      try {
        const c = await spatialApi.getCapabilities();
        setCaps(c);
      } catch (err) {
        setError(err instanceof ApiError ? err.detail : 'Unable to query spatial capabilities.');
      } finally {
        setLoading(false);
      }
    });
  }, [modal]);

  if (modal !== 'SPATIAL_LAB') return null;

  const runPostgisQueries = async () => {
    if (!caps?.postgisAvailable || authMode !== 'AUTHENTICATED') return;
    setLoading(true);
    setError(null);
    try {
      const [n, imp, rt] = await Promise.all([
        spatialApi.findNearbyFacilities({
          datasetId: 'synth-city-v1',
          lon: 77.59,
          lat: 12.97,
          radiusMeters,
        }),
        spatialApi.analyzeDisasterImpact('synth-city-v1', 'zone-flood-1'),
        spatialApi.computeSpatialRoute({
          datasetId: 'synth-city-v1',
          fromNodeId: 'SN_0_0',
          toNodeId: 'SN_2_2',
          disasterZoneId: 'zone-flood-1',
          algorithm: 'DIJKSTRA',
          optimizeByTravelCost: false,
        }),
      ]);
      setNearby(n);
      setImpact(imp);
      setRoute(rt);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'PostGIS spatial query failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Spatial Intelligence Lab"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#0b1220] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2">
            <Globe2 className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-bold text-white">
              SPATIAL INTELLIGENCE LAB (SYNTHETIC EPSG:4326)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setModal(null)}
            aria-label="Close spatial lab"
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
          {loading ? (
            <LoadingSpinner label="Checking PostGIS capabilities..." />
          ) : (
            <>
              {error && <ApiErrorAlert message={error} />}

              {caps && (
                <div
                  className={`rounded-xl border p-3.5 ${
                    caps.postgisAvailable
                      ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
                      : 'border-amber-500/40 bg-amber-950/40 text-amber-200'
                  }`}
                >
                  <div className="font-bold">
                    PostGIS Status: {caps.postgisAvailable ? 'ONLINE' : 'UNAVAILABLE'} (DB:{' '}
                    {caps.databaseProduct})
                  </div>
                  <div className="mt-0.5 text-[11px]">{caps.note}</div>
                  {caps.postgisVersion && (
                    <div className="mt-1 font-mono text-[10px] opacity-80">
                      {caps.postgisVersion}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Lightweight Synthetic SVG Grid */}
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <div className="mb-2 font-semibold text-white">
                    Synthetic Road & Facility Topology (Not Real Bengaluru OSM)
                  </div>
                  <svg viewBox="0 0 260 220" className="h-52 w-full rounded bg-[#070b14]">
                    {/* Grid Roads */}
                    {[40, 110, 180].map((y) => (
                      <line
                        key={`h-${y}`}
                        x1={40}
                        y1={y}
                        x2={220}
                        y2={y}
                        stroke="#1e293b"
                        strokeWidth="3"
                      />
                    ))}
                    {[40, 130, 220].map((x) => (
                      <line
                        key={`v-${x}`}
                        x1={x}
                        y1={40}
                        x2={x}
                        y2={180}
                        stroke="#1e293b"
                        strokeWidth="3"
                      />
                    ))}
                    {/* Synthetic Flood Polygon */}
                    <rect
                      x={108}
                      y={88}
                      width={44}
                      height={44}
                      fill="rgba(244,63,94,0.25)"
                      stroke="#f43f5e"
                      strokeDasharray="4 2"
                    />
                    {/* Nodes */}
                    {[40, 110, 180].map((y, r) =>
                      [40, 130, 220].map((x, c) => (
                        <circle key={`n-${r}-${c}`} cx={x} cy={y} r={5} fill="#22d3ee" />
                      )),
                    )}
                    {/* Synthetic Facility Markers */}
                    <circle cx={52} cy={170} r={6} fill="#10b981" />
                    <circle cx={210} cy={50} r={6} fill="#10b981" />
                    <circle cx={218} cy={145} r={6} fill="#f59e0b" />
                  </svg>
                  <p className="mt-2 text-[10px] text-slate-400">
                    Cyan: Synthetic road nodes · Red box: `zone-flood-1` · Green/Amber: Synthetic
                    facilities.
                  </p>
                </div>

                {/* Controls & Live PostGIS Results */}
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <div>
                    <label className="mb-1 flex justify-between font-semibold text-white">
                      <span>Radius Search (`ST_DWithin`)</span>
                      <span className="font-mono text-cyan-300">{radiusMeters} m</span>
                    </label>
                    <input
                      type="range"
                      min={500}
                      max={5000}
                      step={250}
                      value={radiusMeters}
                      onChange={(e) => setRadiusMeters(Number(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={!caps?.postgisAvailable || authMode !== 'AUTHENTICATED'}
                    onClick={() => void runPostgisQueries()}
                    className="w-full cursor-pointer rounded-lg bg-cyan-500 py-2 font-bold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {!caps?.postgisAvailable
                      ? 'PostGIS Required (Disabled in H2 Mode)'
                      : authMode !== 'AUTHENTICATED'
                        ? 'Sign In to Run PostGIS Queries'
                        : 'Run Live PostGIS Queries'}
                  </button>

                  {nearby.length > 0 && (
                    <div className="space-y-1 border-t border-slate-800 pt-2">
                      <div className="flex items-center gap-1 font-semibold text-emerald-300">
                        <MapPin className="h-3.5 w-3.5" /> Nearby Facilities ({nearby.length})
                      </div>
                      {nearby.slice(0, 3).map((n) => (
                        <div key={n.facility.id} className="text-[11px] text-slate-300">
                          {n.facility.facilityName} — {n.straightLineDistanceMeters} m
                        </div>
                      ))}
                    </div>
                  )}

                  {impact && (
                    <div className="space-y-1 border-t border-slate-800 pt-2">
                      <div className="flex items-center gap-1 font-semibold text-rose-300">
                        <ShieldAlert className="h-3.5 w-3.5" /> Disaster Intersections
                        (`ST_Intersects`)
                      </div>
                      <div className="text-[11px] text-slate-300">
                        Roads intersecting: {impact.affectedRoadSegmentIds.join(', ') || 'None'}
                      </div>
                    </div>
                  )}

                  {route && (
                    <div className="space-y-1 border-t border-slate-800 pt-2">
                      <div className="flex items-center gap-1 font-semibold text-cyan-300">
                        <Navigation className="h-3.5 w-3.5" /> Spatial Route (SN_0_0 → SN_2_2)
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {route.reachable
                          ? `${route.nodeIds.join(' → ')} (${route.totalLengthMeters} m)`
                          : 'Unreachable'}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
