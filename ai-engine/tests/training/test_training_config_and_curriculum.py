from pathlib import Path

import pytest

from app.environments.scenario_generator import (
    EVAL_SEEDS,
    FINAL_HOLDOUT_SEEDS,
    TRAIN_SEEDS,
    VALIDATION_SEEDS,
)
from app.evaluation.model_comparison import select_best_experimental_model
from app.evaluation.statistical_analysis import bootstrap_mean_ci
from app.models.model_metadata import RegisteredModelEntry
from app.models.model_registry import ModelRegistry
from app.training.curriculum_scheduler import CurriculumScheduler
from app.training.training_config import load_training_config


def test_training_configs_load_cleanly():
    for mode in ("smoke", "pilot", "extended"):
        cfg = load_training_config(mode)
        assert cfg.mode == mode
        assert cfg.totalTimesteps >= 256


def test_final_holdout_seeds_are_disjoint():
    holdout = set(FINAL_HOLDOUT_SEEDS)
    assert holdout.isdisjoint(TRAIN_SEEDS)
    assert holdout.isdisjoint(VALIDATION_SEEDS)
    assert holdout.isdisjoint(EVAL_SEEDS)
    assert len(holdout) == 50


def test_curriculum_scheduler_requires_consecutive_windows():
    sched = CurriculumScheduler(
        start_level=1,
        max_level=5,
        min_success_rate=0.80,
        min_rescue_rate=0.85,
        consecutive_windows=2,
        seed=42,
    )
    # Single pass must NOT promote
    assert sched.record_validation(512, 0.90, 0.90) is False
    assert sched.current_level == 1

    # Second consecutive pass promotes to level 2
    assert sched.record_validation(1024, 0.85, 0.88) is True
    assert sched.current_level == 2
    assert len(sched.history) == 1

    # Failure resets streak
    assert sched.record_validation(1536, 0.50, 0.60) is False
    assert sched.record_validation(2048, 0.90, 0.90) is False
    assert sched.current_level == 2


def test_model_registry_lifecycle_blocks_smoke_approval(tmp_path: Path):
    reg = ModelRegistry(tmp_path / "registry.json")
    entry = RegisteredModelEntry(
        modelId="maskable-ppo-v1",
        algorithm="MASKABLE_PPO",
        modelVersion="1.0.0",
        status="SMOKE_TRAINED",
        environmentVersion="1.0.0",
        trainingTimesteps=1024,
        trainingSeeds=[1001],
        createdAtIso="2026-12-25T17:00:00Z",
    )
    reg.register(entry)
    with pytest.raises(ValueError):
        reg.update_status("maskable-ppo-v1", "1.0.0", "APPROVED_FOR_EXPERIMENTAL_USE")

    evaluated = reg.update_status("maskable-ppo-v1", "1.0.0", "EVALUATED")
    assert evaluated.status == "EVALUATED"


def test_model_selection_retains_heuristic_when_no_candidate_qualifies():
    res = select_best_experimental_model(
        [
            {
                "agent_id": "ppo-unmasked-v1",
                "rescue_rate": 0.4,
                "casualty_rate": 0.3,
                "mission_success_rate": 0.3,
                "invalid_action_rate": 0.5,
                "mean_reward": -50.0,
            }
        ]
    )
    assert res["qualified"] is False
    assert res["fallbackPolicy"] == "heuristic-urgency-dispatch-v1"


def test_bootstrap_ci_bounds():
    stats = bootstrap_mean_ci([10.0, 12.0, 14.0, 16.0, 18.0], n_bootstrap=200)
    assert stats["ci_low"] <= stats["mean"] <= stats["ci_high"]
    assert stats["sample_size"] == 5.0
