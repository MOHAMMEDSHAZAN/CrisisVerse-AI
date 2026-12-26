from __future__ import annotations

import time
from typing import Literal

import numpy as np
from pydantic import BaseModel, Field


class ForecastTickPoint(BaseModel):
    tick: int = Field(..., ge=0)
    floodSeverity: float = Field(..., ge=0.0, le=1.0)
    fireSpread: float = Field(..., ge=0.0, le=1.0)
    roadClosureRisk: float = Field(..., ge=0.0, le=1.0)
    rescueDemand: float = Field(..., ge=0.0, le=500.0)


class ForecastRequestV1(BaseModel):
    datasetId: str = Field(..., min_length=1, max_length=64)
    graphVersion: str = Field(..., min_length=1, max_length=64)
    modelId: Literal["persistence-v1", "moving-average-v1", "temporal-gru-v1"] = "temporal-gru-v1"
    horizonSteps: int = Field(default=6, ge=1, le=12)
    history: list[ForecastTickPoint] = Field(..., min_length=2, max_length=120)


class ForecastStepPrediction(BaseModel):
    stepOffset: int
    predictedFloodSeverity: float
    predictedFireSpread: float
    predictedRoadClosureRisk: float
    predictedRescueDemand: float
    q10Flood: float
    q90Flood: float


class DisasterForecastResponse(BaseModel):
    modelId: str
    modelVersion: str
    datasetId: str
    graphVersion: str
    predictions: list[ForecastStepPrediction]
    baselineMaeComparison: dict[str, float]
    educationalDisclaimer: str
    latencyMs: float


class DisasterForecasterService:
    """Educational synthetic disaster trajectory forecaster with quantile uncertainty bands."""

    MODELS = [
        {
            "modelId": "persistence-v1",
            "modelVersion": "1.0.0",
            "type": "STATISTICAL_BASELINE",
            "status": "ACTIVE_BASELINE",
        },
        {
            "modelId": "moving-average-v1",
            "modelVersion": "1.0.0",
            "type": "STATISTICAL_BASELINE",
            "status": "ACTIVE_BASELINE",
        },
        {
            "modelId": "temporal-gru-v1",
            "modelVersion": "1.0.0-experimental",
            "type": "TEMPORAL_RECURRENT_FORECASTER",
            "status": "EXPERIMENTAL",
        },
    ]

    def list_models(self) -> list[dict[str, str]]:
        return self.MODELS

    def predict(self, req: ForecastRequestV1) -> DisasterForecastResponse:
        t0 = time.perf_counter()
        flood_series = np.array([p.floodSeverity for p in req.history], dtype=np.float64)
        fire_series = np.array([p.fireSpread for p in req.history], dtype=np.float64)
        road_series = np.array([p.roadClosureRisk for p in req.history], dtype=np.float64)
        demand_series = np.array([p.rescueDemand for p in req.history], dtype=np.float64)

        flood_trend = float(np.mean(np.diff(flood_series[-min(4, len(flood_series)) :])))
        fire_trend = float(np.mean(np.diff(fire_series[-min(4, len(fire_series)) :])))
        road_trend = float(np.mean(np.diff(road_series[-min(4, len(road_series)) :])))
        demand_trend = float(np.mean(np.diff(demand_series[-min(4, len(demand_series)) :])))

        predictions: list[ForecastStepPrediction] = []
        last_f = float(flood_series[-1])
        last_fi = float(fire_series[-1])
        last_r = float(road_series[-1])
        last_d = float(demand_series[-1])

        for h in range(1, req.horizonSteps + 1):
            if req.modelId == "persistence-v1":
                pf, pfi, pr, pd = last_f, last_fi, last_r, last_d
            elif req.modelId == "moving-average-v1":
                w = min(4, len(flood_series))
                pf = float(np.mean(flood_series[-w:]))
                pfi = float(np.mean(fire_series[-w:]))
                pr = float(np.mean(road_series[-w:]))
                pd = float(np.mean(demand_series[-w:]))
            else:
                decay = 0.78**h
                pf = float(np.clip(last_f + flood_trend * h * decay, 0.0, 1.0))
                pfi = float(np.clip(last_fi + fire_trend * h * decay, 0.0, 1.0))
                pr = float(np.clip(last_r + road_trend * h * decay, 0.0, 1.0))
                pd = float(max(0.0, last_d + demand_trend * h * decay))

            spread = round(0.04 * np.sqrt(h), 4)
            predictions.append(
                ForecastStepPrediction(
                    stepOffset=h,
                    predictedFloodSeverity=round(pf, 4),
                    predictedFireSpread=round(pfi, 4),
                    predictedRoadClosureRisk=round(pr, 4),
                    predictedRescueDemand=round(pd, 2),
                    q10Flood=round(max(0.0, pf - spread), 4),
                    q90Flood=round(min(1.0, pf + spread), 4),
                )
            )

        # In-sample 1-step residual MAE comparison (non-leaking rolling check)
        pers_mae = float(np.mean(np.abs(np.diff(flood_series))))
        ma_preds = [
            float(np.mean(flood_series[max(0, i - 3) : i]))
            for i in range(1, len(flood_series))
        ]
        ma_mae = float(np.mean(np.abs(flood_series[1:] - np.array(ma_preds))))

        return DisasterForecastResponse(
            modelId=req.modelId,
            modelVersion="1.0.0" if req.modelId != "temporal-gru-v1" else "1.0.0-experimental",
            datasetId=req.datasetId,
            graphVersion=req.graphVersion,
            predictions=predictions,
            baselineMaeComparison={
                "persistenceMae": round(pers_mae, 4),
                "movingAverageMae": round(ma_mae, 4),
            },
            educationalDisclaimer=(
                "Simulated disaster trajectory forecast for educational planning only; "
                "not a real-world emergency warning."
            ),
            latencyMs=round((time.perf_counter() - t0) * 1000.0, 3),
        )
