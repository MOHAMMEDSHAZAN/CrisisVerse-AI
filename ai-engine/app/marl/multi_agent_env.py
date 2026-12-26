from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

import numpy as np

AgentRole = Literal[
    "AMBULANCE_AGENT",
    "FIRE_RESPONSE_AGENT",
    "POLICE_AGENT",
    "SAR_AGENT",
    "COMMAND_COORDINATOR",
]

ROLE_VEHICLE_MAP: dict[AgentRole, str] = {
    "AMBULANCE_AGENT": "AMBULANCE",
    "FIRE_RESPONSE_AGENT": "FIRE_TRUCK",
    "POLICE_AGENT": "POLICE",
    "SAR_AGENT": "RESCUE_BOAT",
    "COMMAND_COORDINATOR": "COORDINATOR",
}


@dataclass
class MultiAgentTask:
    task_id: str
    required_role: AgentRole
    urgency: float
    population: int
    status: Literal["PENDING", "COMPLETED", "EXPIRED"] = "PENDING"


class MultiAgentCrisisEnv:
    """Deterministic cooperative multi-agent emergency response environment."""

    REWARD_VERSION = "marl-v1.0"
    ROLES: tuple[AgentRole, ...] = (
        "AMBULANCE_AGENT",
        "FIRE_RESPONSE_AGENT",
        "POLICE_AGENT",
        "SAR_AGENT",
        "COMMAND_COORDINATOR",
    )

    def __init__(self, seed: int = 9100, max_steps: int = 20) -> None:
        self.seed = seed
        self.max_steps = max_steps
        self.rng = np.random.default_rng(seed)
        self.step_count = 0
        self.resources = 100
        self.conflicts_resolved = 0
        self.rescued = 0
        self.casualties = 0
        self.tasks: list[MultiAgentTask] = []
        self.reset(seed)

    def reset(self, seed: int | None = None) -> dict[AgentRole, np.ndarray]:
        if seed is not None:
            self.seed = seed
        self.rng = np.random.default_rng(self.seed)
        self.step_count = 0
        self.resources = 100
        self.conflicts_resolved = 0
        self.rescued = 0
        self.casualties = 0
        field_roles: tuple[AgentRole, ...] = (
            "AMBULANCE_AGENT",
            "FIRE_RESPONSE_AGENT",
            "POLICE_AGENT",
            "SAR_AGENT",
        )
        self.tasks = [
            MultiAgentTask(
                task_id=f"marl-t-{i}",
                required_role=field_roles[i % len(field_roles)],
                urgency=float(round(0.55 + 0.4 * self.rng.random(), 2)),
                population=int(10 + self.rng.integers(5, 20)),
            )
            for i in range(6)
        ]
        return self._observations()

    def action_masks(self) -> dict[AgentRole, list[bool]]:
        # Action 0..5 = target task i; Action 6 = WAIT/COORDINATE
        masks: dict[AgentRole, list[bool]] = {}
        for role in self.ROLES:
            m = [t.status == "PENDING" and self.resources >= 10 for t in self.tasks]
            m.append(True)
            masks[role] = m
        return masks

    def _observations(self) -> dict[AgentRole, np.ndarray]:
        pending_urgencies = np.array(
            [t.urgency if t.status == "PENDING" else 0.0 for t in self.tasks],
            dtype=np.float32,
        )
        global_vec = np.array(
            [self.step_count / self.max_steps, self.resources / 100.0],
            dtype=np.float32,
        )
        return {
            role: np.concatenate(
                [
                    pending_urgencies,
                    global_vec,
                    np.array([1.0 if r == role else 0.0 for r in self.ROLES], dtype=np.float32),
                ]
            )
            for role in self.ROLES
        }

    def step(
        self, actions: dict[AgentRole, int]
    ) -> tuple[dict[AgentRole, np.ndarray], dict[AgentRole, float], bool, dict[str, object]]:
        self.step_count += 1
        masks = self.action_masks()
        claimed_tasks: set[int] = set()
        rewards: dict[AgentRole, float] = {r: -0.05 for r in self.ROLES}
        team_bonus = 0.0

        # Deterministic conflict resolution: coordinator & exact-role matches resolve first
        ordered_roles = sorted(
            self.ROLES,
            key=lambda r: (0 if r == "COMMAND_COORDINATOR" else 1, r),
        )
        for role in ordered_roles:
            act = actions.get(role, 6)
            valid_mask = masks[role]
            if act < 0 or act >= len(valid_mask) or not valid_mask[act]:
                rewards[role] -= 1.0
                continue
            if act == 6:
                continue
            if act in claimed_tasks:
                # Prevent duplicate rescue / double resource spend
                self.conflicts_resolved += 1
                rewards[role] -= 0.1
                continue
            task = self.tasks[act]
            if task.status == "PENDING" and self.resources >= 10:
                claimed_tasks.add(act)
                self.resources -= 10
                task.status = "COMPLETED"
                self.rescued += task.population
                match_bonus = 2.0 if task.required_role == role else 0.5
                rewards[role] += 5.0 + match_bonus
                team_bonus += 3.0

        for role in self.ROLES:
            rewards[role] += team_bonus

        done = self.step_count >= self.max_steps or all(
            t.status != "PENDING" for t in self.tasks
        )
        if done:
            for t in self.tasks:
                if t.status == "PENDING":
                    t.status = "EXPIRED"
                    self.casualties += t.population

        info: dict[str, object] = {
            "rescued": self.rescued,
            "casualties": self.casualties,
            "conflictsResolved": self.conflicts_resolved,
            "resourcesRemaining": self.resources,
            "rewardVersion": self.REWARD_VERSION,
        }
        return self._observations(), rewards, done, info
