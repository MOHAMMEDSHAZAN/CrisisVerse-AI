from typing import Literal

from pydantic import BaseModel, Field

ModelLifecycleState = Literal[
    "UNTRAINED",
    "EXPERIMENTAL",
    "SMOKE_TRAINED",
    "PILOT_TRAINED",
    "TRAINED",
    "EVALUATED",
    "REJECTED",
    "APPROVED_FOR_EXPERIMENTAL_USE",
    "ACTIVE",
    "RETIRED",
]


class RegisteredModelEntry(BaseModel):
    modelId: str
    algorithm: Literal["PPO", "MASKABLE_PPO", "DQN", "HEURISTIC_BASELINE"]
    modelVersion: str
    architectureVersion: str = "1.0.0"
    status: ModelLifecycleState
    deploymentStatus: Literal["INACTIVE", "SHADOW", "EXPERIMENTAL_ARENA", "ACTIVE", "RETIRED"] = (
        "INACTIVE"
    )
    environmentVersion: str
    trainingTimesteps: int = Field(..., ge=0)
    trainingSeeds: list[int] = Field(default_factory=list)
    trainingPartition: str = "TRAIN_SEEDS(1000-1199)"
    validationMetrics: dict[str, float] = Field(default_factory=dict)
    artifactChecksum: str = ""
    artifactSizeBytes: int = Field(default=0, ge=0)
    provenanceRunId: str = ""
    createdAtIso: str
    gitCommit: str = "unknown"
    compatibility: dict[str, str | int] = Field(default_factory=dict)
    knownLimitations: list[str] = Field(default_factory=list)
