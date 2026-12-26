from typing import Any

from app.agents.greedy_agent import GreedyRescueAgent
from app.agents.strategic_agent import StrategicHeuristicAgent
from app.environments.action_codec import WAIT_ACTION_INDEX
from app.environments.crisisverse_env import CrisisVerseEnv
from app.environments.environment_config import EnvironmentConfig


class CounterfactualAnalysisService:
    """Evaluates bounded isolated counterfactual branches under identical seeds."""

    def evaluate_counterfactuals(
        self,
        scenario_id: str,
        difficulty_level: int,
        seed: int,
        initial_action_id: int,
        alternative_action_id: int,
        horizon_steps: int = 15,
    ) -> dict[str, Any]:
        capped_horizon = max(3, min(25, horizon_steps))

        def _run_branch(first_action: int | None, policy_kind: str) -> dict[str, Any]:
            env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=capped_horizon))
            obs, info = env.reset(
                seed=seed,
                options={"scenario_id": scenario_id, "difficulty_level": difficulty_level},
            )
            greedy = GreedyRescueAgent()
            strategic = StrategicHeuristicAgent()
            last_info = info

            for step_i in range(capped_horizon):
                if step_i == 0 and first_action is not None:
                    act = first_action
                elif policy_kind == "greedy":
                    act = greedy.select_action(obs, last_info)
                elif policy_kind == "strategic":
                    act = strategic.select_action(obs, last_info)
                else:
                    act = strategic.select_action(obs, last_info)
                obs, _, term, trunc, last_info = env.step(act)
                if term or trunc:
                    break

            env.close()
            return {
                "stepsExecuted": int(last_info["step"]),
                "rescuedCount": int(last_info["rescued_count"]),
                "evacuatedCount": int(last_info["evacuated_count"]),
                "casualtyCount": int(last_info["casualty_count"]),
                "completedTasks": int(last_info["completed_tasks"]),
                "budgetRemaining": float(last_info["budget_remaining"]),
                "cumulativeReward": float(last_info["cumulative_reward"]),
                "terminationReason": str(last_info["termination_reason"]),
            }

        return {
            "scenarioId": scenario_id,
            "difficultyLevel": difficulty_level,
            "seed": seed,
            "horizonSteps": capped_horizon,
            "branches": {
                "originalHumanAction": _run_branch(initial_action_id, "strategic"),
                "alternativeAction": _run_branch(alternative_action_id, "strategic"),
                "greedyHeuristic": _run_branch(None, "greedy"),
                "strategicHeuristic": _run_branch(None, "strategic"),
                "waitBaseline": _run_branch(WAIT_ACTION_INDEX, "strategic"),
            },
            "educationalDisclaimer": (
                "Simulated counterfactual outcomes on the 12-node educational MDP; "
                "not real-world emergency predictions."
            ),
        }
