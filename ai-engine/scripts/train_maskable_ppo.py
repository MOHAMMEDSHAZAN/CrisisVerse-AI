import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.training.maskable_ppo_trainer import train_maskable_ppo
from app.training.training_config import load_training_config


def main() -> None:
    parser = argparse.ArgumentParser(description="Train MaskablePPO primary candidate")
    parser.add_argument("--mode", choices=["smoke", "pilot", "extended"], default="smoke")
    parser.add_argument("--timesteps", type=int, default=None)
    parser.add_argument("--seed", type=int, default=None)
    parser.add_argument("--output-dir", type=str, default="artifacts/rl/maskable_ppo")
    args = parser.parse_args()

    cfg = load_training_config(args.mode)
    res = train_maskable_ppo(
        cfg,
        output_dir=args.output_dir,
        total_timesteps_override=args.timesteps,
        seed_override=args.seed,
    )
    print(
        json.dumps(
            {
                "algorithm": res.algorithm,
                "modelId": res.model_id,
                "timesteps": res.timesteps,
                "trainableParameters": res.trainable_parameters,
                "durationSec": res.duration_sec,
                "sha256": res.checkpoint_sha256,
                "validationMetrics": res.validation_metrics,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
