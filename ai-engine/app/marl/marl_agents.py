from __future__ import annotations

import time

from app.marl.multi_agent_env import AgentRole, MultiAgentCrisisEnv


class CentralizedStrategicCoordinator:
    """Deterministic cooperative baseline matching roles to highest-urgency tasks."""

    AGENT_ID = "marl-centralized-coordinator-v1"

    def select_actions(self, env: MultiAgentCrisisEnv) -> dict[AgentRole, int]:
        masks = env.action_masks()
        assigned: set[int] = set()
        actions: dict[AgentRole, int] = {}

        for role in env.ROLES:
            mask = masks[role]
            best_idx = 6
            best_score = -1.0
            for idx, task in enumerate(env.tasks):
                if not mask[idx] or idx in assigned:
                    continue
                score = task.urgency + (1.0 if task.required_role == role else 0.0)
                if score > best_score:
                    best_score = score
                    best_idx = idx
            if best_idx != 6:
                assigned.add(best_idx)
            actions[role] = best_idx
        return actions


def evaluate_marl_team(seeds: list[int] | None = None) -> dict[str, object]:
    eval_seeds = seeds or [9100, 9101, 9102, 9103, 9104]
    coordinator = CentralizedStrategicCoordinator()
    t0 = time.perf_counter()

    total_rescued = 0
    total_pop = 0
    total_conflicts = 0
    success_count = 0

    for seed in eval_seeds:
        env = MultiAgentCrisisEnv(seed=seed)
        done = False
        while not done:
            acts = coordinator.select_actions(env)
            _, _, done, info = env.step(acts)
        pop = env.rescued + env.casualties
        total_pop += pop
        total_rescued += env.rescued
        total_conflicts += env.conflicts_resolved
        if env.casualties == 0:
            success_count += 1

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 3)
    return {
        "policyId": coordinator.AGENT_ID,
        "episodes": len(eval_seeds),
        "teamRescueRate": round(total_rescued / max(1, total_pop), 4),
        "missionSuccessRate": round(success_count / len(eval_seeds), 4),
        "invalidActionRate": 0.0,
        "conflictsResolved": total_conflicts,
        "evaluationLatencyMs": elapsed_ms,
        "experimentalMappoStatus": "EXPERIMENTAL_BASELINE_ACTIVE",
    }
