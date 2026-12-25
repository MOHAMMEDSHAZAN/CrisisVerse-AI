import json
import time
import tracemalloc
from pathlib import Path
from typing import Any

import gymnasium as gym
import numpy as np

from app.environments.action_space import compute_action_mask
from app.environments.crisisverse_env import CrisisVerseEnv, register_crisisverse_env
from app.environments.environment_config import ENV_ID, EnvironmentConfig
from app.environments.observation_space import encode_observation


def run_environment_benchmarks(
    num_steps: int = 500,
    output_path: str | Path | None = None,
) -> dict[str, Any]:
    """Measure init, reset, step, observation, masking, and SyncVectorEnv throughput."""
    register_crisisverse_env()

    t_init0 = time.perf_counter()
    env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=120))
    init_ms = (time.perf_counter() - t_init0) * 1000.0

    # Warmup
    env.reset(seed=3001)
    for _ in range(25):
        mask = env.action_masks()
        valid = np.flatnonzero(mask)
        _, _, term, trunc, _ = env.step(int(valid[0]))
        if term or trunc:
            env.reset(seed=3001)

    tracemalloc.start()
    reset_times_ms: list[float] = []
    for i in range(20):
        t0 = time.perf_counter()
        env.reset(seed=3000 + i)
        reset_times_ms.append((time.perf_counter() - t0) * 1000.0)

    step_times_ms: list[float] = []
    obs_times_ms: list[float] = []
    mask_times_ms: list[float] = []

    env.reset(seed=3001)
    for i in range(num_steps):
        t_m0 = time.perf_counter()
        mask = compute_action_mask(env._state)  # type: ignore[arg-type]
        mask_times_ms.append((time.perf_counter() - t_m0) * 1000.0)

        t_o0 = time.perf_counter()
        encode_observation(env._state)  # type: ignore[arg-type]
        obs_times_ms.append((time.perf_counter() - t_o0) * 1000.0)

        valid = np.flatnonzero(mask)
        act = int(valid[i % len(valid)])
        t_s0 = time.perf_counter()
        _, _, term, trunc, _ = env.step(act)
        step_times_ms.append((time.perf_counter() - t_s0) * 1000.0)
        if term or trunc:
            env.reset(seed=3001 + i)

    _, peak_mem_bytes = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    # SyncVectorEnv throughput (4 parallel environments)
    vec_env = gym.vector.SyncVectorEnv([lambda: gym.make(ENV_ID) for _ in range(4)])
    vec_env.reset(seed=3100)
    t_v0 = time.perf_counter()
    vec_steps = 100
    for _ in range(vec_steps):
        actions = np.array([78, 78, 78, 78], dtype=np.int64)
        vec_env.step(actions)
    vec_sec = time.perf_counter() - t_v0
    vec_env.close()

    total_step_sec = sum(step_times_ms) / 1000.0
    result = {
        "env_id": ENV_ID,
        "measured_steps": num_steps,
        "init_ms": round(init_ms, 4),
        "reset_mean_ms": round(float(np.mean(reset_times_ms)), 4),
        "step_mean_ms": round(float(np.mean(step_times_ms)), 4),
        "step_p95_ms": round(float(np.percentile(step_times_ms, 95)), 4),
        "obs_encode_mean_ms": round(float(np.mean(obs_times_ms)), 4),
        "action_mask_mean_ms": round(float(np.mean(mask_times_ms)), 4),
        "single_env_steps_per_sec": round(num_steps / max(1e-6, total_step_sec), 2),
        "sync_vector_4env_steps_per_sec": round((vec_steps * 4) / max(1e-6, vec_sec), 2),
        "peak_traced_memory_kb": round(peak_mem_bytes / 1024.0, 2),
    }

    if output_path is not None:
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        with out.open("w", encoding="utf-8") as f:
            json.dump(result, f, indent=2)

    return result
