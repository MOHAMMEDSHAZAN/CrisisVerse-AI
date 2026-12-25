import csv
import json
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Protocol

from app.environments.crisisverse_env import CrisisVerseEnv
from app.environments.environment_config import SUPPORTED_SCENARIOS, EnvironmentConfig
from app.environments.scenario_generator import EVAL_SEEDS
from app.evaluation.episode_recorder import EpisodeRecorder
from app.evaluation.metrics import compute_aggregate_metrics


class AgentProtocol(Protocol):
    agent_id: str

    def select_action(self, observation: Any, info: dict[str, Any]) -> int: ...


@dataclass(frozen=True)
class EpisodeOutcome:
    agent_id: str
    scenario_id: str
    difficulty_level: int
    seed: int
    steps: int
    cumulative_reward: float
    rescued_count: int
    evacuated_count: int
    casualty_count: int
    total_population: int
    invalid_action_count: int
    termination_reason: str
    duration_sec: float


def run_episode(
    env: CrisisVerseEnv,
    agent: AgentProtocol,
    scenario_id: str,
    difficulty_level: int,
    seed: int,
    recorder: EpisodeRecorder | None = None,
) -> EpisodeOutcome:
    t0 = time.perf_counter()
    obs, info = env.reset(
        seed=seed,
        options={"scenario_id": scenario_id, "difficulty_level": difficulty_level},
    )
    done = False
    last_info = info
    while not done:
        action = agent.select_action(obs, last_info)
        obs, reward, terminated, truncated, last_info = env.step(action)
        if recorder is not None:
            recorder.record_step(agent.agent_id, action, reward, last_info)
        done = terminated or truncated

    duration_sec = round(time.perf_counter() - t0, 6)
    return EpisodeOutcome(
        agent_id=agent.agent_id,
        scenario_id=scenario_id,
        difficulty_level=difficulty_level,
        seed=seed,
        steps=int(last_info["step"]),
        cumulative_reward=float(last_info["cumulative_reward"]),
        rescued_count=int(last_info["rescued_count"]),
        evacuated_count=int(last_info["evacuated_count"]),
        casualty_count=int(last_info["casualty_count"]),
        total_population=int(last_info["total_population"]),
        invalid_action_count=int(last_info["invalid_action_count"]),
        termination_reason=str(last_info["termination_reason"]),
        duration_sec=duration_sec,
    )


def run_baseline_tournament(
    agents: list[AgentProtocol],
    scenarios: tuple[str, ...] = SUPPORTED_SCENARIOS,
    seeds: tuple[int, ...] = EVAL_SEEDS[:4],
    difficulty_level: int = 2,
    max_steps: int = 100,
    output_dir: str | Path | None = None,
) -> dict[str, Any]:
    """Run all baseline agents across identical scenarios & seeds."""
    env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=max_steps))
    outcomes: list[EpisodeOutcome] = []
    by_agent: dict[str, list[dict[str, Any]]] = {a.agent_id: [] for a in agents}

    for agent in agents:
        for scenario_id in scenarios:
            for seed in seeds:
                out = run_episode(env, agent, scenario_id, difficulty_level, seed)
                outcomes.append(out)
                by_agent[agent.agent_id].append(asdict(out))

    summaries = [
        compute_aggregate_metrics(agent_id, eps).to_dict() for agent_id, eps in by_agent.items()
    ]
    report = {
        "difficulty_level": difficulty_level,
        "scenarios": list(scenarios),
        "seed_count": len(seeds),
        "episodes_per_agent": len(scenarios) * len(seeds),
        "summaries": summaries,
    }

    if output_dir is not None:
        out_path = Path(output_dir)
        out_path.mkdir(parents=True, exist_ok=True)
        with (out_path / "baseline_summary.json").open("w", encoding="utf-8") as f:
            json.dump(report, f, indent=2)
        fieldnames = list(EpisodeOutcome.__dataclass_fields__.keys())
        with (out_path / "baseline_results.csv").open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            for o in outcomes:
                writer.writerow(asdict(o))

    return report
