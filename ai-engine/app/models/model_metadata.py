from typing import Literal

from pydantic import BaseModel, Field

ModelLifecycleState = Literal[
    "UNTRAINED",
    "SMOKE_TRAINED",
    "PILOT_TRAINED",
    "EVALUATED",
    "REJECTED",
    "APPROVED_FOR_EXPERIMENTAL_USE",
]


class RegisteredModelEntry(BaseModel):
    modelId: str
    algorithm: Literal["PPO", "MASKABLE_PPO", "DQN", "HEURISTIC_BASELINE"]
    modelVersion: str
    status: ModelLifecycleState
    environmentVersion: str
    trainingTimesteps: int = Field(..., ge=0)
    trainingSeeds: list[int] = Field(default_factory=list)
    validationMetrics: dict[str, float] = Field(default_factory=dict)
    artifactChecksum: str = ""
    artifactSizeBytes: int = Field(default=0, ge=0)
    createdAtIso: str
    gitCommit: str = "unknown"
    compatibility: dict[str, str | int] = Field(default_factory=dict)
    knownLimitations: list[str] = Field(default_factory=list)
