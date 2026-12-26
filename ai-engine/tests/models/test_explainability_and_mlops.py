from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.environments.crisisverse_env import CrisisVerseEnv
from app.environments.scenario_generator import (
    EVAL_SEEDS,
    FINAL_HOLDOUT_SEEDS,
    PHASE7D_HOLDOUT_SEEDS,
    PHASE7E_HOLDOUT_SEEDS,
    TRAIN_SEEDS,
    VALIDATION_SEEDS,
)
from app.explainability.hybrid_engine import HybridRecommendationEngine
from app.main import app
from app.models.model_metadata import RegisteredModelEntry
from app.models.model_registry import ModelRegistry
from app.schemas.contracts import ObservationStateV1


def _sample_obs_v1() -> dict:
    return {
        "schemaVersion": "1.0",
        "missionId": "operation-rising-waters",
        "tick": 10,
        "seed": 3001,
        "units": [
            {
                "id": "res-1",
                "unitType": "RESCUE",
                "status": "IDLE",
                "x": 10.0,
                "y": 15.0,
                "fuelOrEnergy": 0.9,
            }
        ],
        "hazards": [
            {
                "id": "flood-1",
                "disasterType": "FLOOD",
                "severity": 0.85,
                "x": 15.0,
                "y": 20.0,
                "civiliansAtRisk": 18,
            }
        ],
        "shelters": [{"id": "shelter-1", "availableCapacity": 45, "x": 5.0, "y": 5.0}],
        "validActionMask": [
            {
                "actionId": "act-evac-1",
                "actionType": "EVACUATE",
                "unitId": "res-1",
                "targetId": "flood-1",
                "permitted": True,
            },
            {
                "actionId": "act-hold",
                "actionType": "HOLD",
                "unitId": "res-1",
                "targetId": "res-1",
                "permitted": True,
            },
        ],
    }


def test_phase7e_holdout_seeds_are_disjoint():
    s7e = set(PHASE7E_HOLDOUT_SEEDS)
    assert len(s7e) == 50
    for earlier in (
        TRAIN_SEEDS,
        VALIDATION_SEEDS,
        EVAL_SEEDS,
        FINAL_HOLDOUT_SEEDS,
        PHASE7D_HOLDOUT_SEEDS,
    ):
        assert s7e.isdisjoint(earlier)


def test_fastapi_explainability_counterfactual_and_monitoring():
    client = TestClient(app)

    dec = client.post("/api/v1/explanations/decision", json=_sample_obs_v1())
    assert dec.status_code == 200
    dec_json = dec.json()
    assert dec_json["explanationMethod"] == "DETERMINISTIC_RULE_DECOMPOSITION"
    assert len(dec_json["alternatives"]) == 2

    env = CrisisVerseEnv()
    obs, info = env.reset(seed=3001)
    obs_json = {k: v.tolist() for k, v in obs.items()}
    mask_json = info["action_mask"].tolist()

    attr = client.post(
        "/api/v1/explanations/attribution",
        json={"modelId": "maskable-ppo-v1", "observation": obs_json, "actionMask": mask_json},
    )
    assert attr.status_code == 200
    assert attr.json()["attributionMethod"] == "GROUPED_FEATURE_ABLATION_WITH_MASK"
    assert len(attr.json()["contributions"]) == 7

    cmp_res = client.post(
        "/api/v1/explanations/compare",
        json={"modelId": "maskable-ppo-v1", "observation": obs_json, "actionMask": mask_json},
    )
    assert cmp_res.status_code == 200
    assert len(cmp_res.json()["alternatives"]) >= 1

    cf = client.post(
        "/api/v1/counterfactuals/evaluate",
        json={
            "scenarioId": "operation-rising-waters",
            "difficultyLevel": 2,
            "seed": 3001,
            "initialActionId": 78,
            "alternativeActionId": 0,
            "horizonSteps": 10,
        },
    )
    assert cf.status_code == 200
    assert "greedyHeuristic" in cf.json()["branches"]

    card = client.get("/api/v1/models/maskable-ppo-v1/card")
    assert card.status_code == 200
    assert card.json()["notForRealWorldUse"] is True

    ev = client.get("/api/v1/models/maskable-ppo-v1/evaluation")
    assert ev.status_code == 200
    assert ev.json()["activeDefaultPolicy"] == "heuristic-urgency-dispatch-v1"

    mon = client.get("/api/v1/monitoring/summary")
    assert mon.status_code == 200
    assert mon.json()["explanationRequests"] >= 3


def test_hybrid_engine_falls_back_explicitly_when_neural_unavailable():
    hybrid = HybridRecommendationEngine()
    obs_v1 = ObservationStateV1.model_validate(_sample_obs_v1())
    env = CrisisVerseEnv()
    obs, info = env.reset(seed=3001)
    res = hybrid.recommend(
        obs_v1,
        prefer_neural=True,
        arena_observation={k: v.tolist() for k, v in obs.items()},
        action_mask=info["action_mask"].tolist(),
    )
    assert res["source"] == "HEURISTIC_FALLBACK"
    assert res["fallbackUsed"] is True


def test_model_registry_rollback(tmp_path: Path):
    reg = ModelRegistry(tmp_path / "registry.json")
    v1 = RegisteredModelEntry(
        modelId="maskable-ppo-v1",
        algorithm="MASKABLE_PPO",
        modelVersion="1.0.0",
        status="EVALUATED",
        environmentVersion="1.0.0",
        trainingTimesteps=25000,
        createdAtIso="2026-12-26T00:00:00Z",
    )
    v2 = v1.model_copy(
        update={"modelVersion": "2.0.0", "status": "ACTIVE", "deploymentStatus": "ACTIVE"}
    )
    reg.register(v1)
    reg.register(v2)

    rolled = reg.rollback("maskable-ppo-v1", "1.0.0")
    assert rolled.status == "ACTIVE"
    assert reg.get("maskable-ppo-v1", "2.0.0").status == "RETIRED"  # type: ignore[union-attr]


def test_torch_model_optimization_parity():
    pytest.importorskip("torch")
    pytest.importorskip("stable_baselines3")
    from app.models.model_optimizer import benchmark_torch_inference_modes

    env = CrisisVerseEnv()
    obs, info = env.reset(seed=3001)
    out = benchmark_torch_inference_modes(env.observation_space, obs, info["action_mask"], runs=10)
    assert out["actionParityInferenceMode"] is True
    assert out["standardMedianMs"] >= 0.0
