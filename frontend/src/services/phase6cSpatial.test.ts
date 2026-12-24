import { describe, expect, it, vi, afterEach } from 'vitest';
import { spatialApi } from '@/api/spatialApi';

describe('Phase 6C Spatial API Client', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('reports PostGIS unavailable honestly in H2 mode', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          postgisAvailable: false,
          postgisVersion: null,
          databaseProduct: 'H2',
          note: 'PostGIS geospatial queries are disabled in local H2 mode.',
        }),
        { status: 200 },
      ),
    );

    const caps = await spatialApi.getCapabilities();
    expect(caps.postgisAvailable).toBe(false);
    expect(caps.databaseProduct).toBe('H2');
  });

  it('surfaces 503 SPATIAL_UNAVAILABLE when querying spatial datasets on H2', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          title: 'SPATIAL_UNAVAILABLE',
          status: 503,
          detail: 'PostGIS geospatial engine is unavailable in the active database profile.',
        }),
        { status: 503 },
      ),
    );

    await expect(spatialApi.listDatasets()).rejects.toMatchObject({
      name: 'ApiError',
      status: 503,
      title: 'SPATIAL_UNAVAILABLE',
    });
  });

  it('parses PostGIS nearby facilities and spatial route responses', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            facility: {
              id: 'fac-hosp-1',
              facilityName: 'Synthetic Central Hospital',
              facilityType: 'HOSPITAL',
              simulatedCapacity: 120,
              available: true,
              lon: 77.581,
              lat: 12.961,
            },
            straightLineDistanceMeters: 1412.5,
            distanceNote: 'Straight-line geodesic distance',
          },
        ]),
        { status: 200 },
      ),
    );

    const res = await spatialApi.findNearbyFacilities({
      datasetId: 'synth-city-v1',
      lon: 77.59,
      lat: 12.97,
      radiusMeters: 2000,
    });
    expect(res).toHaveLength(1);
    expect(res[0].facility.id).toBe('fac-hosp-1');
  });
});
