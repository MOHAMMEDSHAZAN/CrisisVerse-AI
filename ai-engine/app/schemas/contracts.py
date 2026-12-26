from typing import Literal

from pydantic import BaseModel, Field, field_validator


class UnitStateV1(BaseModel):
    id: str = Field(..., min_length=1, max_length=64)
    unitType: str = Field(..., min_length=1, max_length=32)
    status: str = Field(..., min_length=1, max_length=32)
    x: float
    y: float
    fuelOrEnergy: float = Field(default=1.0, ge=0.0, le=1.0)


class HazardStateV1(BaseModel):
    id: str = Field(..., min_length=1, max_length=64)
    disasterType: str = Field(..., min_length=1, max_length=32)
    severity: float = Field(..., ge=0.0, le=1.0)
    x: float
    y: float
    civiliansAtRisk: int = Field(default=0, ge=0, le=10000)


class ShelterStateV1(BaseModel):
    id: str = Field(..., min_length=1, max_length=64)
    availableCapacity: int = Field(..., ge=0, le=100000)
    x: float
    y: float


class CandidateActionV1(BaseModel):
    actionId: str = Field(..., min_length=1, max_length=64)
    actionType: Literal["DISPATCH_UNIT", "EVACUATE", "SUPPRESS_HAZARD", "HOLD"]
    unitId: str = Field(..., min_length=1, max_length=64)
    targetId: str = Field(..., min_length=1, max_length=64)
    permitted: bool = True


class ObservationStateV1(BaseModel):
    schemaVersion: Literal["1.0"] = "1.0"
    missionId: str = Field(..., min_length=1, max_length=64)
    tick: int = Field(..., ge=0, le=1_000_000)
    seed: int
    units: list[UnitStateV1] = Field(default_factory=list, max_length=200)
    hazards: list[HazardStateV1] = Field(default_factory=list, max_length=200)
    shelters: list[ShelterStateV1] = Field(default_factory=list, max_length=100)
    validActionMask: list[CandidateActionV1] = Field(..., min_length=1, max_length=500)

    @field_validator("validActionMask")
    @classmethod
    def ensure_at_least_one_permitted(
        cls, actions: list[CandidateActionV1]
    ) -> list[CandidateActionV1]:
        if not any(a.permitted for a in actions):
            raise ValueError("validActionMask must contain at least one permitted action")
        return actions


class ValidationResponseV1(BaseModel):
    valid: bool
    schemaVersion: str
    unitCount: int
    hazardCount: int
    permittedActionCount: int
    featureSummary: dict[str, float]


class ActionRecommendationV1(BaseModel):
    modelId: str
    modelVersion: str
    recommendationType: Literal["HEURISTIC_BASELINE"] = "HEURISTIC_BASELINE"
    isTrainedModel: bool = False
    actionId: str
    actionType: str
    unitId: str
    targetId: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    expectedRewardDelta: float
    inferenceMs: float = Field(..., ge=0.0)
    explanation: str
    correlationId: str


class ModelMetadataV1(BaseModel):
    modelId: str
    version: str
    kind: Literal["HEURISTIC_BASELINE"]
    isTrainedRl: bool
    description: str
    torchCpuReady: bool


class HealthResponse(BaseModel):
    status: Literal["UP"]
    service: str
    version: str


class ReadinessResponse(BaseModel):
    ready: bool
    torchCpuReady: bool
    numpyReady: bool
    activeModelId: str


class EnvironmentMetadataV1(BaseModel):
    environmentId: str
    environmentVersion: str
    observationSchemaVersion: str
    rewardConfigVersion: str
    actionSpaceSize: int
    supportedScenarios: list[str]
    difficultyLevels: list[int]
    observationKeys: dict[str, list[int]]
    trainedRlModelsAvailable: bool = False
    statusLabel: str = "TRAINING ENVIRONMENT READY"


class ModelCompatibilityV1(BaseModel):
    modelId: str
    modelVersion: str
    environmentId: str
    environmentVersion: str
    obsSchemaVersion: str
    actionSpaceSize: int
    rewardConfigVersion: str
    compatibleWith12NodeArena: bool
    compatibleWith36NodeCity: bool
    reason: str


class NeuralPredictRequestV1(BaseModel):
    modelId: str = Field(..., min_length=1, max_length=64)
    observation: dict[str, list]
    actionMask: list[bool] = Field(..., min_length=79, max_length=79)


class NeuralPredictResponseV1(BaseModel):
    modelId: str
    modelVersion: str
    observationSchemaVersion: str
    actionSchemaVersion: str
    actionId: int
    commandType: str
    vehicleIndex: int | None
    targetIndex: int | None
    actionValid: bool
    inferenceMs: float
    modelStatus: str
    fallbackUsed: bool
    fallbackReason: str | None = None
    isTrainedNeuralPrediction: bool


class NeuralBatchPredictRequestV1(BaseModel):
    modelId: str = Field(..., min_length=1, max_length=64)
    items: list[NeuralPredictRequestV1] = Field(..., min_length=1, max_length=16)


class AttributionRequestV1(BaseModel):
    modelId: str = Field(..., min_length=1, max_length=64)
    observation: dict[str, list]
    actionMask: list[bool] = Field(..., min_length=79, max_length=79)


class CompareActionsRequestV1(BaseModel):
    modelId: str | None = Field(default=None, max_length=64)
    observation: dict[str, list]
    actionMask: list[bool] = Field(..., min_length=79, max_length=79)


class CounterfactualRequestV1(BaseModel):
    scenarioId: str = Field(..., min_length=1, max_length=64)
    difficultyLevel: int = Field(default=2, ge=1, le=5)
    seed: int = Field(default=3001)
    initialActionId: int = Field(default=78, ge=0, le=78)
    alternativeActionId: int = Field(default=0, ge=0, le=78)
    horizonSteps: int = Field(default=15, ge=3, le=25)
