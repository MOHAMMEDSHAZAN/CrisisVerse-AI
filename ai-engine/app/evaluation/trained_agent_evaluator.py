from dataclasses import asdict
from typing import Any

from app.environments.crisisverse_env import CrisisVerseEnv
from app.environments.environment_config import SUPPORTED_SCENARIOS, EnvironmentConfig
from app.environments.scenario_generator import EVAL_SEEDS
from app.evaluation.episode_runner import EpisodeOutcome, run_episode
from app.evaluation.metrics import compute_aggregate_metrics


class Sb3AgentAdapter:
    """Adapter exposing SB3/sb3-contrib models via the Phase 7B AgentProtocol."""

    def __init__(self, model: Any, agent_id: str, use_action_masks: bool = False) -> None:
        self._model = model
        self.agent_id = agent_id
        self.use_action_masks = use_action_masks

    def select_action(self, observation: Any, info: dict[str, Any]) -> int:
        if self.use_action_masks:
            action, _ = self._model.predict(
                observation, deterministic=True, action_masks=info["action_mask"]
            )
        else:
            action, _ = self._model.predict(observation, deterministic=True)
        return int(action)


def evaluate_trained_agent(
    model: Any,
    agent_id: str,
    use_action_masks: bool = False,
    scenarios: tuple[str, ...] = SUPPORTED_SCENARIOS,
    seeds: tuple[int, ...] = EVAL_SEEDS[:4],
    difficulty_level: int = 2,
    max_steps: int = 100,
) -> dict[str, Any]:
    env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=max_steps))
    adapter = Sb3AgentAdapter(model, agent_id=agent_id, use_action_masks=use_action_masks)
    outcomes: list[EpisodeOutcome] = []
    for scenario_id in scenarios:
        for seed in seeds:
            outcomes.append(run_episode(env, adapter, scenario_id, difficulty_level, seed))
    dicts = [asdict(o) for o in outcomes]
    summary = compute_aggregate_metrics(agent_id, dicts).to_dict()
    return {"summary": summary, "episodes": dicts}
