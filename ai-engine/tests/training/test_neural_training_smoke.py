from pathlib import Path

import pytest

sb3 = pytest.importorskip("stable_baselines3")
sb3_contrib = pytest.importorskip("sb3_contrib")

from app.evaluation.trained_agent_evaluator import evaluate_trained_agent  # noqa: E402
from app.models.model_loader import load_verified_model  # noqa: E402
from app.training.dqn_trainer import train_dqn  # noqa: E402
from app.training.maskable_ppo_trainer import train_maskable_ppo  # noqa: E402
from app.training.ppo_trainer import train_ppo  # noqa: E402
from app.training.training_config import load_training_config  # noqa: E402


def test_ppo_smoke_training_and_checkpoint_roundtrip(tmp_path: Path):
    cfg = load_training_config("smoke")
    res = train_ppo(cfg, output_dir=tmp_path / "ppo", total_timesteps_override=512)
    assert res.trainable_parameters > 0
    assert res.final_checkpoint_path.exists()

    model, meta = load_verified_model(res.final_checkpoint_path, algorithm="PPO")
    assert meta.sha256 == res.checkpoint_sha256
    eval_res = evaluate_trained_agent(
        model,
        agent_id="ppo-smoke",
        use_action_masks=False,
        scenarios=("operation-rising-waters",),
        seeds=(3001,),
        max_steps=30,
    )
    assert eval_res["summary"]["sample_size"] == 1


def test_maskable_ppo_smoke_training_and_mask_integrity(tmp_path: Path):
    cfg = load_training_config("smoke")
    res = train_maskable_ppo(
        cfg, output_dir=tmp_path / "maskable_ppo", total_timesteps_override=512
    )
    assert res.trainable_parameters > 0
    assert res.validation_metrics["invalid_action_rate"] == 0.0

    model, meta = load_verified_model(res.final_checkpoint_path, algorithm="MASKABLE_PPO")
    eval_res = evaluate_trained_agent(
        model,
        agent_id="maskable-ppo-smoke",
        use_action_masks=True,
        scenarios=("operation-rising-waters",),
        seeds=(3001,),
        max_steps=30,
    )
    assert eval_res["summary"]["invalid_action_rate"] == 0.0

    # Corrupt checkpoint must be rejected by SHA-256 verification
    res.final_checkpoint_path.write_bytes(b"corrupted-payload")
    with pytest.raises(ValueError, match="Checksum mismatch"):
        load_verified_model(res.final_checkpoint_path, algorithm="MASKABLE_PPO")
    assert meta.algorithm == "MASKABLE_PPO"


def test_dqn_smoke_training_and_replay_buffer(tmp_path: Path):
    cfg = load_training_config("smoke")
    res = train_dqn(
        cfg,
        output_dir=tmp_path / "dqn",
        total_timesteps_override=512,
        save_replay_buffer=True,
    )
    assert res.trainable_parameters > 0
    assert res.final_checkpoint_path.with_suffix(".replay.pkl").exists()
    model, _ = load_verified_model(res.final_checkpoint_path, algorithm="DQN")
    assert model is not None
