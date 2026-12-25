import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field

CONFIG_DIR = Path(__file__).resolve().parents[2] / "configs" / "training"


class PpoHyperparams(BaseModel):
    learningRate: float = Field(default=0.0003, gt=0.0, le=0.05)
    gamma: float = Field(default=0.99, gt=0.0, le=1.0)
    gaeLambda: float = Field(default=0.95, ge=0.0, le=1.0)
    nSteps: int = Field(default=256, ge=32, le=4096)
    batchSize: int = Field(default=128, ge=16, le=2048)
    nEpochs: int = Field(default=4, ge=1, le=20)
    entCoef: float = Field(default=0.01, ge=0.0, le=0.5)
    vfCoef: float = Field(default=0.5, ge=0.0, le=2.0)
    clipRange: float = Field(default=0.2, gt=0.0, le=0.5)
    maxGradNorm: float = Field(default=0.5, gt=0.0, le=5.0)
    netArch: list[int] = Field(default_factory=lambda: [128, 128], min_length=1, max_length=4)


class DqnHyperparams(BaseModel):
    learningRate: float = Field(default=0.0001, gt=0.0, le=0.05)
    gamma: float = Field(default=0.99, gt=0.0, le=1.0)
    bufferSize: int = Field(default=20000, ge=500, le=200000)
    learningStarts: int = Field(default=1000, ge=32, le=20000)
    batchSize: int = Field(default=64, ge=16, le=512)
    targetUpdateInterval: int = Field(default=500, ge=50, le=10000)
    trainFreq: int = Field(default=4, ge=1, le=64)
    explorationFraction: float = Field(default=0.35, gt=0.0, le=1.0)
    explorationFinalEps: float = Field(default=0.05, ge=0.0, le=0.5)
    netArch: list[int] = Field(default_factory=lambda: [128, 128], min_length=1, max_length=4)


class TrainingConfig(BaseModel):
    configVersion: str = "1.0.0"
    mode: Literal["smoke", "pilot", "extended"] = "smoke"
    totalTimesteps: int = Field(default=1024, ge=256, le=250000)
    nEnvs: int = Field(default=2, ge=1, le=8)
    maxSteps: int = Field(default=100, ge=20, le=200)
    seed: int = Field(default=1001, ge=1)
    ppo: PpoHyperparams = Field(default_factory=PpoHyperparams)
    dqn: DqnHyperparams = Field(default_factory=DqnHyperparams)


def load_training_config(mode: str = "smoke") -> TrainingConfig:
    path = CONFIG_DIR / f"{mode}.json"
    if not path.exists():
        raise ValueError(f"Training config '{mode}' not found at {path}")
    return TrainingConfig.model_validate(json.loads(path.read_text(encoding="utf-8")))
