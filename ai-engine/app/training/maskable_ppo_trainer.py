import time
from datetime import datetime, timezone
from pathlib import Path

from sb3_contrib import MaskablePPO

from app.environments.environment_config import (
    ENV_VERSION,
    OBS_SCHEMA_VERSION,
    REWARD_CONFIG_VERSION,
)
from app.models.model_metadata import RegisteredModelEntry
from app.models.model_registry import ModelRegistry
from app.networks.feature_encoder import count_trainable_parameters
from app.networks.policy_network import build_actor_critic_policy_kwargs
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


def train_maskable_ppo(
    config: TrainingConfig,
    output_dir: str | Path,
    total_timesteps_override: int | None = None,
    seed_override: int | None = None,
    resume_checkpoint: str | Path | None = None,
) -> TrainingRunResult:
    """Train the primary MaskablePPO candidate using sb3-contrib and dynamic action_masks()."""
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
        n_envs=config.nEnvs,
        max_steps=config.maxSteps,
        scheduler=scheduler,
        base_seed=seed,
        use_action_masker=True,
    )

    model_id = "maskable-ppo-v1"
    model_version = "1.0.0"

    try:
        if resume_checkpoint is not None:
            ckpt_mgr.verify_checkpoint(Path(resume_checkpoint))
            model = MaskablePPO.load(str(resume_checkpoint), env=vec_env, device="cpu")
        else:
            model = MaskablePPO(
                policy="MultiInputPolicy",
                env=vec_env,
                learning_rate=lambda progress: config.ppo.learningRate * max(0.15, progress),
                n_steps=config.ppo.nSteps,
                batch_size=config.ppo.batchSize,
                n_epochs=config.ppo.nEpochs,
                gamma=config.ppo.gamma,
                gae_lambda=config.ppo.gaeLambda,
                clip_range=config.ppo.clipRange,
                ent_coef=min(config.ppo.entCoef, 0.005),
                vf_coef=config.ppo.vfCoef,
                max_grad_norm=config.ppo.maxGradNorm,
                policy_kwargs=build_actor_critic_policy_kwargs(config.ppo.netArch),
                seed=seed,
                device="cpu",
                verbose=0,
            )

        param_count = count_trainable_parameters(model.policy)
        best_path_holder: list[Path | None] = [None]

        def _eval_fn(m: MaskablePPO, lvl: int) -> dict[str, float]:
            return evaluate_policy_on_validation(
                m, difficulty_level=lvl, max_steps=config.maxSteps, use_action_masks=True
            )

        def _save_best(m: MaskablePPO, metrics: dict[str, float], step: int) -> None:
            zp, _ = ckpt_mgr.save_checkpoint(
                m, "best_val", "MASKABLE_PPO", model_id, model_version, step, seed, metrics
            )
            best_path_holder[0] = zp

        callback = CrisisVerseTrainingCallback(
            tracker=tracker,
            scheduler=scheduler,
            eval_fn=_eval_fn,
            save_best_fn=_save_best,
            eval_interval_steps=max(512, timesteps // 8),
        )

        t0 = time.perf_counter()
        model.learn(total_timesteps=timesteps, callback=callback, progress_bar=False)
        duration_sec = round(time.perf_counter() - t0, 3)

        final_val = _eval_fn(model, scheduler.current_level)
        final_zip, final_meta = ckpt_mgr.save_checkpoint(
            model, "final", "MASKABLE_PPO", model_id, model_version, timesteps, seed, final_val
        )

        repro = collect_reproducibility_metadata(seed)
        tracker.export_metrics_csv()
        scheduler.export_history(out_path / "curriculum_history.json")
        tracker.export_summary(
            {
                "algorithm": "MASKABLE_PPO",
                "masked": True,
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
                algorithm="MASKABLE_PPO",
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
                    "Trained on simplified 12-node MDP, not 36-node Bengaluru city.",
                    "Requires mask-aware prediction (action_masks=env.action_masks()).",
                ],
            )
        )

        return TrainingRunResult(
            algorithm="MASKABLE_PPO",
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
