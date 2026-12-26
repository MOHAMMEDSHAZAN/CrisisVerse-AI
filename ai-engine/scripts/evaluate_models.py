import argparse
import csv
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.agents.greedy_agent import GreedyRescueAgent
from app.agents.masked_random_agent import MaskedRandomAgent
from app.agents.random_agent import RandomAgent
from app.agents.strategic_agent import StrategicHeuristicAgent
from app.environments.scenario_generator import EVAL_SEEDS, FINAL_HOLDOUT_SEEDS
from app.evaluation.episode_runner import run_baseline_tournament
from app.evaluation.generalization_evaluator import evaluate_generalization_holdout
from app.evaluation.model_comparison import select_best_experimental_model
from app.evaluation.trained_agent_evaluator import Sb3AgentAdapter, evaluate_trained_agent
from app.models.model_loader import load_verified_model


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate trained RL models & baselines")
    parser.add_argument("--artifacts-root", type=str, default="artifacts/rl")
    parser.add_argument("--episodes-per-scenario", type=int, default=4)
    args = parser.parse_args()

    root = Path(args.artifacts_root)
    seeds = EVAL_SEEDS[: args.episodes_per_scenario]

    baselines = [
        RandomAgent(seed=101),
        MaskedRandomAgent(seed=202),
        GreedyRescueAgent(),
        StrategicHeuristicAgent(),
    ]
    baseline_report = run_baseline_tournament(
        agents=baselines, seeds=seeds, difficulty_level=2, max_steps=100
    )

    trained_summaries: list[dict] = []
    trained_adapters: list[Sb3AgentAdapter] = []
    candidates = [
        ("ppo", "PPO", False, "ppo-unmasked-v1"),
        ("maskable_ppo", "MASKABLE_PPO", True, "maskable-ppo-v1"),
        ("dqn", "DQN", False, "dqn-unmasked-v1"),
    ]
    for folder, algo, masked, agent_id in candidates:
        best_ckpt = root / folder / "checkpoints" / "best_val.zip"
        final_ckpt = root / folder / "checkpoints" / "final.zip"
        ckpt = best_ckpt if best_ckpt.exists() else final_ckpt
        if ckpt.exists():
            model, _ = load_verified_model(ckpt, algorithm=algo)
            res = evaluate_trained_agent(
                model,
                agent_id=agent_id,
                use_action_masks=masked,
                seeds=seeds,
                difficulty_level=2,
            )
            trained_summaries.append(res["summary"])
            trained_adapters.append(
                Sb3AgentAdapter(model, agent_id=agent_id, use_action_masks=masked)
            )

    selection = select_best_experimental_model(trained_summaries)
    holdout = evaluate_generalization_holdout(
        agents=[*baselines, *trained_adapters],
        seeds=FINAL_HOLDOUT_SEEDS[:2],
        difficulty_level=4,
        severity_multiplier=1.4,
    )

    all_rows = [*baseline_report["summaries"], *trained_summaries]
    eval_csv = root / "evaluation_metrics.csv"
    if all_rows:
        with eval_csv.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=list(all_rows[0].keys()))
            writer.writeheader()
            writer.writerows(all_rows)

    report = {
        "evalLevel2": all_rows,
        "modelSelection": selection,
        "holdoutGeneralization": holdout,
    }
    (root / "evaluation_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
