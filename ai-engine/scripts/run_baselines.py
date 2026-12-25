import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.agents.greedy_agent import GreedyRescueAgent
from app.agents.masked_random_agent import MaskedRandomAgent
from app.agents.random_agent import RandomAgent
from app.agents.strategic_agent import StrategicHeuristicAgent
from app.environments.scenario_generator import EVAL_SEEDS
from app.evaluation.episode_runner import run_baseline_tournament


def main() -> None:
    parser = argparse.ArgumentParser(description="Run CrisisVerse RL baseline agent tournament")
    parser.add_argument("--episodes-per-scenario", type=int, default=4)
    parser.add_argument("--difficulty", type=int, default=2)
    parser.add_argument("--output-dir", type=str, default="artifacts/rl")
    args = parser.parse_args()

    agents = [
        RandomAgent(seed=101),
        MaskedRandomAgent(seed=202),
        GreedyRescueAgent(),
        StrategicHeuristicAgent(),
    ]
    report = run_baseline_tournament(
        agents=agents,
        seeds=EVAL_SEEDS[: args.episodes_per_scenario],
        difficulty_level=args.difficulty,
        output_dir=args.output_dir,
    )
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
