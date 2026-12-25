import time
from datetime import datetime, timezone
from pathlib import Path

from stable_baselines3 import DQN

from app.environments.environment_config import (
    ENV_VERSION,
    OBS_SCHEMA_VERSION,
    REWARD_CONFIG_VERSION,
)
from app.models.model_metadata import RegisteredModelEntry
from app.models.model_registry import ModelRegistry
from app.networks.feature_encoder import count_trainable_parameters
from app.networks.q_network import build_dqn_policy_kwargs
from app.training.callbacks import CrisisVerseTrainingCallback
from app.training.checkpoint_manager import CheckpointManager
from app.training.curriculum_scheduler import CurriculumScheduler
from app.training.experiment_tracker import ExperimentTracker
from app.training.reproducibility import collect_reproducibility_metadata, set_global_seeds
from app.training.trainer import (
    TrainingRunResult,
    evaluate_policy_on_validation,
    make_curriculum_vec_env,
)
from app.training.training_config import TrainingConfig


def train_dqn(
    config: TrainingConfig,
    output_dir: str | Path,
    total_timesteps_override: int | None = None,
    seed_override: int | None = None,
    resume_checkpoint: str | Path | None = None,
    save_replay_buffer: bool = False,
) -> TrainingRunResult:
    """Train an unmasked standard DQN baseline using Stable-Baselines3."""
    seed = seed_override if seed_override is not None else config.seed
    timesteps = (
        total_timesteps_override if total_timesteps_override is not None else config.totalTimesteps
    )
    set_global_seeds(seed)

    out_path = Path(output_dir)
    ckpt_mgr = CheckpointManager(out_path / "checkpoints")
    tracker = ExperimentTracker(out_path)
    scheduler = CurriculumScheduler(seed=seed)

    vec_env = make_curriculum_vec_env(
        n_envs=1,  # Standard DQN uses single-env or small rollout
        max_steps=config.maxSteps,
        scheduler=scheduler,
        base_seed=seed,
        use_action_masker=False,
    )

    model_id = "dqn-unmasked-v1"
    model_version = "1.0.0"

    try:
        if resume_checkpoint is not None:
            ckpt_path = Path(resume_checkpoint)
            ckpt_mgr.verify_checkpoint(ckpt_path)
            model = DQN.load(str(ckpt_path), env=vec_env, device="cpu")
            rb_path = ckpt_path.with_suffix(".replay.pkl")
            if rb_path.exists():
                model.load_replay_buffer(str(rb_path))
        else:
            model = DQN(
                policy="MultiInputPolicy",
                env=vec_env,
                learning_rate=config.dqn.learningRate,
                buffer_size=config.dqn.bufferSize,
                learning_starts=min(config.dqn.learningStarts, max(64, timesteps // 4)),
                batch_size=config.dqn.batchSize,
                gamma=config.dqn.gamma,
                target_update_interval=config.dqn.targetUpdateInterval,
                train_freq=config.dqn.trainFreq,
                exploration_fraction=config.dqn.explorationFraction,
                exploration_final_eps=config.dqn.explorationFinalEps,
                policy_kwargs=build_dqn_policy_kwargs(config.dqn.netArch),
                seed=seed,
                device="cpu",
                verbose=0,
            )

        param_count = count_trainable_parameters(model.q_net)
        best_path_holder: list[Path | None] = [None]

        def _eval_fn(m: DQN, lvl: int) -> dict[str, float]:
            return evaluate_policy_on_validation(
                m, difficulty_level=lvl, max_steps=config.maxSteps, use_action_masks=False
            )

        def _save_best(m: DQN, metrics: dict[str, float], step: int) -> None:
            zp, _ = ckpt_mgr.save_checkpoint(
                m, "best_val", "DQN", model_id, model_version, step, seed, metrics
            )
            best_path_holder[0] = zp

        callback = CrisisVerseTrainingCallback(
            tracker=tracker,
            scheduler=scheduler,
            eval_fn=_eval_fn,
            save_best_fn=_save_best,
            eval_interval_steps=max(512, timesteps // 4),
        )

        t0 = time.perf_counter()
        model.learn(total_timesteps=timesteps, callback=callback, progress_bar=False)
        duration_sec = round(time.perf_counter() - t0, 3)

        final_val = _eval_fn(model, scheduler.current_level)
        final_zip, final_meta = ckpt_mgr.save_checkpoint(
            model, "final", "DQN", model_id, model_version, timesteps, seed, final_val
        )
        if save_replay_buffer:
            model.save_replay_buffer(str(final_zip.with_suffix(".replay.pkl")))

        repro = collect_reproducibility_metadata(seed)
        tracker.export_metrics_csv()
        scheduler.export_history(out_path / "curriculum_history.json")
        tracker.export_summary(
            {
                "algorithm": "DQN",
                "masked": False,
                "modelId": model_id,
                "modelVersion": model_version,
                "mode": config.mode,
                "timesteps": timesteps,
                "trainableParameters": param_count,
                "durationSec": duration_sec,
                "finalValidation": final_val,
                "curriculumFinalLevel": scheduler.current_level,
                "reproducibility": repro,
            }
        )

        registry = ModelRegistry(out_path.parent / "model_registry.json")
        status = "SMOKE_TRAINED" if config.mode == "smoke" else "PILOT_TRAINED"
        registry.register(
            RegisteredModelEntry(
                modelId=model_id,
                algorithm="DQN",
                modelVersion=model_version,
                status=status,
                environmentVersion=ENV_VERSION,
                trainingTimesteps=timesteps,
                trainingSeeds=[seed],
                validationMetrics=final_val,
                artifactChecksum=final_meta.sha256,
                artifactSizeBytes=final_meta.artifact_bytes,
                createdAtIso=datetime.now(timezone.utc).isoformat(),
                gitCommit=str(repro["gitCommit"]),
                compatibility={
                    "obsSchemaVersion": OBS_SCHEMA_VERSION,
                    "rewardConfigVersion": REWARD_CONFIG_VERSION,
                },
                knownLimitations=[
                    "Unmasked standard SB3 DQN; invalid actions incur -2.5 penalty.",
                    "Trained on simplified 12-node MDP, not 36-node Bengaluru city.",
                ],
            )
        )

        return TrainingRunResult(
            algorithm="DQN",
            model_id=model_id,
            model_version=model_version,
            mode=config.mode,
            timesteps=timesteps,
            seed=seed,
            trainable_parameters=param_count,
            duration_sec=duration_sec,
            final_checkpoint_path=final_zip,
            best_checkpoint_path=best_path_holder[0],
            checkpoint_sha256=final_meta.sha256,
            checkpoint_bytes=final_meta.artifact_bytes,
            validation_metrics=final_val,
            curriculum_final_level=scheduler.current_level,
        )
    finally:
        vec_env.close()
