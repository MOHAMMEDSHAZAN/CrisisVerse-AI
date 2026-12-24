import { apiRequest } from '@/api/apiClient';

export interface SpatialCapabilitiesView {
  postgisAvailable: boolean;
  postgisVersion: string | null;
  databaseProduct: string;
  note: string;
}

export interface SpatialDatasetView {
  id: string;
  name: string;
  version: string;
  crs: string;
  sourceDescription: string;
  synthetic: boolean;
  available: boolean;
}

export interface NearbyFacilityView {
  facility: {
    id: string;
    facilityName: string;
    facilityType: string;
    simulatedCapacity: number;
    available: boolean;
    lon: number;
    lat: number;
  };
  straightLineDistanceMeters: number;
  distanceNote: string;
}

export interface DisasterImpactView {
  datasetId: string;
  datasetVersion: string;
  disasterZoneId: string;
  geometryVersion: string;
  affectedRoadSegmentIds: string[];
  affectedFacilityIds: string[];
  affectedRegionIds: string[];
  affectedRoadLengthMeters: number;
  affectedSimulatedCapacity: number;
  disclaimer: string;
}

export interface SpatialRouteResponse {
  datasetId: string;
  datasetVersion: string;
  algorithm: string;
  reachable: boolean;
  nodeIds: string[];
  segmentIds: string[];
  totalLengthMeters: number;
  totalModeledCost: number;
  exploredNodes: number;
  executionTimeNanos: number;
  routeGeoJson: string;
  note: string;
}

export const spatialApi = {
  async getCapabilities(): Promise<SpatialCapabilitiesView> {
    const res = await apiRequest<SpatialCapabilitiesView>('/spatial/capabilities', {
      skipAuth: true,
    });
    return res.data;
  },

  async listDatasets(): Promise<SpatialDatasetView[]> {
    const res = await apiRequest<SpatialDatasetView[]>('/spatial/datasets');
    return res.data;
  },

  async findNearbyFacilities(params: {
    datasetId: string;
    lon: number;
    lat: number;
    radiusMeters: number;
    facilityType?: string;
  }): Promise<NearbyFacilityView[]> {
    const qs = new URLSearchParams({
      datasetId: params.datasetId,
      lon: String(params.lon),
      lat: String(params.lat),
      radiusMeters: String(params.radiusMeters),
    });
    if (params.facilityType) qs.set('facilityType', params.facilityType);
    const res = await apiRequest<NearbyFacilityView[]>(
      `/spatial/facilities/nearby?${qs.toString()}`,
    );
    return res.data;
  },

  async analyzeDisasterImpact(
    datasetId: string,
    disasterZoneId: string,
  ): Promise<DisasterImpactView> {
    const res = await apiRequest<DisasterImpactView>('/spatial/disaster-impact', {
      method: 'POST',
      body: { datasetId, disasterZoneId, closeIntersectingRoads: true },
    });
    return res.data;
  },

  async computeSpatialRoute(body: {
    datasetId: string;
    fromNodeId: string;
    toNodeId: string;
    disasterZoneId?: string;
    algorithm: 'DIJKSTRA' | 'ASTAR';
    optimizeByTravelCost: boolean;
  }): Promise<SpatialRouteResponse> {
    const res = await apiRequest<SpatialRouteResponse>('/spatial/route', {
      method: 'POST',
      body,
    });
    return res.data;
  },
};
