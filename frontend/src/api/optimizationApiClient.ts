import { apiRequest } from '@/api/apiClient';

export interface GraphNodeDto {
  id: string;
  x: number;
  y: number;
  flooded: boolean;
}

export interface GraphEdgeDto {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  distance: number;
  travelTime: number;
  capacity: number;
  congestionMultiplier: number;
  floodSeverity: number;
  structuralDamage: number;
  closed: boolean;
  allowedVehicles: string[];
}

export interface GraphPayloadDto {
  version: string;
  directed: boolean;
  nodes: GraphNodeDto[];
  edges: GraphEdgeDto[];
}

export interface OptimizationResponse<T> {
  algorithmId: string;
  algorithmVersion: string;
  status: string;
  graphVersion: string | null;
  executionDurationNanos: number;
  timeComplexity: string;
  spaceComplexity: string;
  constraintViolations: string[];
  explanation: string;
  result: T;
}

export interface RouteSearchResultDto {
  algorithm: string;
  reachable: boolean;
  nodeIds: string[];
  edgeIds: string[];
  totalDistance: number;
  totalCost: number;
  exploredNodes: number;
  relaxedEdges: number;
  heuristicEvaluations: number;
  executionTimeNanos: number;
  reason: string;
}

export interface RouteCompareViewDto {
  dijkstra: RouteSearchResultDto;
  aStar: RouteSearchResultDto;
  equalOptimalCost: boolean;
  costDifference: number;
  nodesSavedByAStar: number;
}

export interface AssignmentResultDto {
  strategy: string;
  assignments: Array<{ vehicleId: string; taskId: string; cost: number }>;
  totalCost: number;
  unassignedVehicles: string[];
  unassignedTasks: string[];
  explanations: string[];
  executionTimeNanos: number;
}

export interface AssignCompareViewDto {
  hungarian: AssignmentResultDto;
  greedy: AssignmentResultDto | null;
  costSavings: number;
}

export interface MaxFlowResultDto {
  maxFlow: number;
  totalSourceDemand: number;
  unallocatedDemand: number;
  edgeFlows: Array<{
    id: string;
    from: string;
    to: string;
    capacity: number;
    flow: number;
    remainingCapacity: number;
  }>;
  bottleneckCutEdges: Array<{
    id: string;
    from: string;
    to: string;
    capacity: number;
    flow: number;
  }>;
  sourceSideMinCutNodes: string[];
  executionTimeNanos: number;
}

export interface SupplyPackageDto {
  id: string;
  name: string;
  weight: number;
  utilityValue: number;
}

export interface SuppliesCompareViewDto {
  dynamicProgramming: {
    strategy: string;
    selectedPackages: SupplyPackageDto[];
    totalCapacityUsed: number;
    remainingCapacity: number;
    totalUtilityValue: number;
    executionTimeNanos: number;
  };
  greedy: {
    strategy: string;
    selectedPackages: SupplyPackageDto[];
    totalCapacityUsed: number;
    remainingCapacity: number;
    totalUtilityValue: number;
    executionTimeNanos: number;
  } | null;
  utilityGain: number;
}

export interface AlgorithmDescriptorDto {
  id: string;
  name: string;
  category: string;
  timeComplexity: string;
  spaceComplexity: string;
  educationalNote: string;
}

export const optimizationApiClient = {
  async listAlgorithms(): Promise<AlgorithmDescriptorDto[]> {
    const res = await apiRequest<AlgorithmDescriptorDto[]>('/optimization/algorithms');
    return res.data;
  },

  async route(
    body: {
      graph: GraphPayloadDto;
      expectedGraphVersion?: string;
      sourceNodeId: string;
      targetNodeId: string;
      vehicleType?: string;
      algorithm?: string;
    },
    signal?: AbortSignal,
  ): Promise<OptimizationResponse<RouteSearchResultDto>> {
    const res = await apiRequest<OptimizationResponse<RouteSearchResultDto>>(
      '/optimization/route',
      {
        method: 'POST',
        body,
        signal,
      },
    );
    return res.data;
  },

  async compareRoutes(
    body: {
      graph: GraphPayloadDto;
      sourceNodeId: string;
      targetNodeId: string;
      vehicleType?: string;
    },
    signal?: AbortSignal,
  ): Promise<OptimizationResponse<RouteCompareViewDto>> {
    const res = await apiRequest<OptimizationResponse<RouteCompareViewDto>>(
      '/optimization/route/compare',
      { method: 'POST', body, signal },
    );
    return res.data;
  },

  async analyzeGraph(body: {
    graph: GraphPayloadDto;
    originNodeId: string;
    vehicleType?: string;
    facilityNodeIds?: string[];
  }): Promise<OptimizationResponse<Record<string, unknown>>> {
    const res = await apiRequest<OptimizationResponse<Record<string, unknown>>>(
      '/optimization/graph/analyze',
      { method: 'POST', body },
    );
    return res.data;
  },

  async assign(body: {
    vehicleIds: string[];
    taskIds: string[];
    costMatrix: number[][];
    includeGreedyComparison: boolean;
  }): Promise<OptimizationResponse<AssignCompareViewDto>> {
    const res = await apiRequest<OptimizationResponse<AssignCompareViewDto>>(
      '/optimization/assign',
      { method: 'POST', body },
    );
    return res.data;
  },

  async evacuationFlow(body: {
    nodeIds: string[];
    edges: Array<{ id: string; from: string; to: string; capacity: number }>;
    sourceNode: string;
    sinkNode: string;
    totalDemand: number;
  }): Promise<OptimizationResponse<MaxFlowResultDto>> {
    const res = await apiRequest<OptimizationResponse<MaxFlowResultDto>>(
      '/optimization/evacuation-flow',
      { method: 'POST', body },
    );
    return res.data;
  },

  async allocateSupplies(body: {
    packages: SupplyPackageDto[];
    capacity: number;
    includeGreedyComparison: boolean;
  }): Promise<OptimizationResponse<SuppliesCompareViewDto>> {
    const res = await apiRequest<OptimizationResponse<SuppliesCompareViewDto>>(
      '/optimization/supplies',
      { method: 'POST', body },
    );
    return res.data;
  },

  async scheduleTasks(body: {
    tasks: Array<Record<string, unknown>>;
    currentSimTimeSec: number;
    availableVehicleTypes?: string[];
  }): Promise<OptimizationResponse<Record<string, unknown>>> {
    const res = await apiRequest<OptimizationResponse<Record<string, unknown>>>(
      '/optimization/schedule',
      { method: 'POST', body },
    );
    return res.data;
  },

  async analyzeDependencies(body: {
    nodes: Array<{ id: string; type: string; failed: boolean }>;
    edges: Array<{ providerId: string; dependentId: string }>;
  }): Promise<OptimizationResponse<Record<string, unknown>>> {
    const res = await apiRequest<OptimizationResponse<Record<string, unknown>>>(
      '/optimization/dependencies',
      { method: 'POST', body },
    );
    return res.data;
  },

  async nearestFacilities(body: {
    facilities: Array<{ id: string; type: string; x: number; y: number; operational: boolean }>;
    queryX: number;
    queryY: number;
    k: number;
    radius?: number;
    requiredType?: string;
    operationalOnly: boolean;
    compareBruteForce: boolean;
  }): Promise<OptimizationResponse<Record<string, unknown>>> {
    const res = await apiRequest<OptimizationResponse<Record<string, unknown>>>(
      '/optimization/nearest-facilities',
      { method: 'POST', body },
    );
    return res.data;
  },

  async recommend(body: {
    graph: GraphPayloadDto;
    originNodeId: string;
    targetNodeId?: string;
    vehicleType?: string;
    facilityNodeIds?: string[];
    infrastructureNodes?: Array<{ id: string; type: string; failed: boolean }>;
    infrastructureEdges?: Array<{ providerId: string; dependentId: string }>;
  }): Promise<
    OptimizationResponse<{ advisorType: string; recommendations: Array<Record<string, unknown>> }>
  > {
    const res = await apiRequest<
      OptimizationResponse<{ advisorType: string; recommendations: Array<Record<string, unknown>> }>
    >('/optimization/recommendations', { method: 'POST', body });
    return res.data;
  },
};
