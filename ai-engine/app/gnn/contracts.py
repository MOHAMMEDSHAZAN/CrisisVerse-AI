from typing import Literal

from pydantic import BaseModel, Field


class GraphNodeFeatureV2(BaseModel):
    nodeId: str = Field(..., min_length=1, max_length=64)
    normX: float = Field(..., ge=-2.0, le=2.0)
    normY: float = Field(..., ge=-2.0, le=2.0)
    intersectionType: Literal["MAJOR_JUNCTION", "SIGNALIZED", "LOCAL"] = "LOCAL"
    syntheticPopulation: int = Field(default=0, ge=0, le=100000)
    rescueTaskCount: int = Field(default=0, ge=0, le=100)
    hazardExposure: float = Field(default=0.0, ge=0.0, le=1.0)
    facilityAvailable: bool = False
    vehiclePresent: bool = False


class GraphEdgeFeatureV2(BaseModel):
    edgeId: str = Field(..., min_length=1, max_length=64)
    fromNodeId: str = Field(..., min_length=1, max_length=64)
    toNodeId: str = Field(..., min_length=1, max_length=64)
    distanceMeters: float = Field(..., gt=0.0, le=50000.0)
    travelCost: float = Field(..., gt=0.0, le=100000.0)
    roadClass: Literal["ARTERIAL", "SECONDARY", "RESIDENTIAL"] = "SECONDARY"
    bidirectional: bool = True
    closed: bool = False
    hazardSeverity: float = Field(default=0.0, ge=0.0, le=1.0)


class GraphCandidateActionV2(BaseModel):
    actionId: str = Field(..., min_length=1, max_length=64)
    vehicleId: str = Field(..., min_length=1, max_length=64)
    vehicleNodeId: str = Field(..., min_length=1, max_length=64)
    taskId: str = Field(..., min_length=1, max_length=64)
    targetNodeId: str = Field(..., min_length=1, max_length=64)
    actionType: Literal["DISPATCH_UNIT", "EVACUATE", "SUPPRESS_HAZARD", "WAIT"] = "DISPATCH_UNIT"
    urgency: float = Field(default=0.5, ge=0.0, le=1.0)
    typeMatch: bool = True
    permitted: bool = True


class GraphObservationV2(BaseModel):
    schemaVersion: Literal["2.0"] = "2.0"
    datasetId: str = Field(..., min_length=1, max_length=64)
    graphVersion: str = Field(..., min_length=1, max_length=64)
    tick: int = Field(default=0, ge=0, le=1_000_000)
    nodes: list[GraphNodeFeatureV2] = Field(..., min_length=2, max_length=500)
    edges: list[GraphEdgeFeatureV2] = Field(..., min_length=1, max_length=2000)
    candidateActions: list[GraphCandidateActionV2] = Field(..., min_length=1, max_length=500)


class GraphActionV2(BaseModel):
    schemaVersion: Literal["2.0"] = "2.0"
    modelId: str
    modelVersion: str
    recommendationSource: str
    compatibilityStatus: str
    selectedActionId: str
    vehicleId: str
    taskId: str
    targetNodeId: str
    actionType: str
    score: float
    rankedCandidates: list[dict[str, object]]
    limitations: list[str]
    latencyMs: float
