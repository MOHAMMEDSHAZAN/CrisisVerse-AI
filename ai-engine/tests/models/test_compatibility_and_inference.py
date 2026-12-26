import pytest
from fastapi.testclient import TestClient

from app.environments.crisisverse_env import CrisisVerseEnv
from app.environments.scenario_generator import (
    EVAL_SEEDS,
    FINAL_HOLDOUT_SEEDS,
    PHASE7D_HOLDOUT_SEEDS,
    TRAIN_SEEDS,
    VALIDATION_SEEDS,
)
from app.main import app
from app.services.inference_service import NeuralInferenceService
from app.training.curriculum_scheduler import CurriculumScheduler


def test_phase7d_holdout_seeds_are_disjoint():
    s7d = set(PHASE7D_HOLDOUT_SEEDS)
    assert len(s7d) == 50
    assert s7d.isdisjoint(TRAIN_SEEDS)
    assert s7d.isdisjoint(VALIDATION_SEEDS)
    assert s7d.isdisjoint(EVAL_SEEDS)
    assert s7d.isdisjoint(FINAL_HOLDOUT_SEEDS)


def test_curriculum_upward_probe_sampling():
    sched = CurriculumScheduler(
        start_level=2,
        max_level=5,
        mixed_sampling_probability=0.2,
        upward_probe_probability=0.2,
        seed=7,
    )
    sampled = {sched.sample_difficulty() for _ in range(60)}
    assert 2 in sampled
    assert 1 in sampled
    assert 3 in sampled


def test_model_compatibility_and_unavailable_fallback_api():
    client = TestClient(app)
    compat = client.get("/api/v1/models/maskable-ppo-v1/compatibility")
    assert compat.status_code == 200
    body = compat.json()
    assert body["compatibleWith12NodeArena"] is True
    assert body["compatibleWith36NodeCity"] is False

    env = CrisisVerseEnv()
    obs, info = env.reset(seed=3001)
    obs_json = {k: v.tolist() for k, v in obs.items()}
    mask_json = info["action_mask"].tolist()

    pred = client.post(
        "/api/v1/inference/predict",
        json={"modelId": "maskable-ppo-v1", "observation": obs_json, "actionMask": mask_json},
    )
    assert pred.status_code == 200
    res = pred.json()
    assert res["actionValid"] is True
    assert res["fallbackUsed"] is True
    assert res["modelStatus"] == "NEURAL_MODEL_UNAVAILABLE"
    assert res["isTrainedNeuralPrediction"] is False

    batch = client.post(
        "/api/v1/inference/batch",
        json={
            "modelId": "maskable-ppo-v1",
            "items": [
                {"modelId": "maskable-ppo-v1", "observation": obs_json, "actionMask": mask_json}
            ],
        },
    )
    assert batch.status_code == 200
    assert len(batch.json()) == 1


def test_untrusted_model_rejected():
    svc = NeuralInferenceService()
    env = CrisisVerseEnv()
    obs, info = env.reset(seed=3001)
    with pytest.raises(ValueError, match="Untrusted"):
        svc.predict("arbitrary-pickle-model", obs, info["action_mask"].tolist())


def test_masked_dqn_prototype_runs_without_invalid_actions():
    pytest.importorskip("torch")
    from app.training.masked_dqn_trainer import run_masked_dqn_prototype

    out = run_masked_dqn_prototype(steps=80, seed=1001)
    assert out["invalidActions"] == 0.0
