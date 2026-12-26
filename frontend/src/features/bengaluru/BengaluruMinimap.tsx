import { useEffect, useRef, useState } from 'react';
import { Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  BENGALURU_INDIRANAGAR_DATASET,
  BENGALURU_ORIGIN,
  toBengaluruFacilitiesGeoJson,
  toBengaluruRoadsGeoJson,
} from '@/data/bengaluru/indiranagarUlsoorGeo';
import type { GeoHazardZone, GeoVehicleState } from './bengaluruSimulationEngine';

interface BengaluruMinimapProps {
  vehicles: GeoVehicleState[];
  hazards: GeoHazardZone[];
}

export function BengaluruMinimap({ vehicles, hazards }: BengaluruMinimapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [fallbackMode] = useState(() => {
    try {
      const canvas = document.createElement('canvas');
      return !(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (fallbackMode || !containerRef.current || mapRef.current) return;
    try {
      const map = new MapLibreMap({
        container: containerRef.current,
        center: [BENGALURU_ORIGIN.lon, BENGALURU_ORIGIN.lat],
        zoom: 13.4,
        pitch: 25,
        attributionControl: false,
        style: {
          version: 8,
          sources: {
            roads: {
              type: 'geojson',
              data: toBengaluruRoadsGeoJson(BENGALURU_INDIRANAGAR_DATASET),
            },
            facilities: {
              type: 'geojson',
              data: toBengaluruFacilitiesGeoJson(BENGALURU_INDIRANAGAR_DATASET),
            },
          },
          layers: [
            {
              id: 'bg',
              type: 'background',
              paint: { 'background-color': '#07101f' },
            },
            {
              id: 'roads-line',
              type: 'line',
              source: 'roads',
              paint: {
                'line-color': '#38bdf8',
                'line-width': 2,
                'line-opacity': 0.75,
              },
            },
            {
              id: 'facilities-circle',
              type: 'circle',
              source: 'facilities',
              paint: {
                'circle-radius': 5,
                'circle-color': '#10b981',
                'circle-stroke-width': 1.5,
                'circle-stroke-color': '#ffffff',
              },
            },
          ],
        },
      });
      mapRef.current = map;
      return () => {
        map.remove();
        mapRef.current = null;
      };
    } catch {
      // Fallback handled by initial WebGL capability check
    }
  }, [fallbackMode]);

  if (fallbackMode) {
    return (
      <div className="flex h-36 flex-col justify-between rounded-lg border border-slate-700 bg-slate-950/90 p-2 text-[10px] text-slate-300">
        <div className="font-semibold text-cyan-300">Bengaluru MapLibre Minimap (2D Fallback)</div>
        <div>
          Center: {BENGALURU_ORIGIN.lat.toFixed(4)}°N, {BENGALURU_ORIGIN.lon.toFixed(4)}°E
        </div>
        <div>
          Active Vehicles: {vehicles.length} | Hazards: {hazards.length}
        </div>
        <div className="text-[9px] text-slate-500">© OpenStreetMap contributors (ODbL 1.0)</div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
      <div ref={containerRef} className="h-36 w-full" />
      <div className="pointer-events-none absolute right-1.5 bottom-1 rounded bg-slate-950/80 px-1.5 py-0.5 text-[9px] text-slate-400">
        MapLibre GL · ODbL 1.0 · {vehicles.length} units
      </div>
    </div>
  );
}
