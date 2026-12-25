import math

import numpy as np

from app.environments.action_codec import WAIT_ACTION_INDEX
from app.environments.crisisverse_env import CrisisVerseEnv
from app.environments.environment_config import SUPPORTED_SCENARIOS, EnvironmentConfig
from app.simulation.routing import shortest_path_distance


def test_all_five_disaster_scenarios_run_cleanly():
    env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=30))
    for scenario_id in SUPPORTED_SCENARIOS:
        obs, info = env.reset(
            seed=3003, options={"scenario_id": scenario_id, "difficulty_level": 3}
        )
        assert env.observation_space.contains(obs)
        assert info["scenario_id"] == scenario_id
        for _ in range(5):
            valid = np.flatnonzero(env.action_masks())
            obs, reward, term, trunc, info = env.step(int(valid[0]))
            assert env.observation_space.contains(obs)
            assert math.isfinite(reward)
            if term or trunc:
                break


def test_road_closure_blocks_route_and_reroutes():
    from app.environments.scenario_generator import SYNTHETIC_ROAD_EDGES

    ok, dist_open, _ = shortest_path_distance(12, SYNTHETIC_ROAD_EDGES, set(), 0, 3)
    assert ok is True
    assert dist_open == 32.0

    ok_reroute, dist_reroute, _ = shortest_path_distance(
        12, SYNTHETIC_ROAD_EDGES, {(0, 1)}, 0, 3
    )
    assert ok_reroute is True
    assert dist_reroute > dist_open

    # Isolate node 0 completely
    ok_blocked, _, _ = shortest_path_distance(
        12, SYNTHETIC_ROAD_EDGES, {(0, 1), (0, 4), (0, 5)}, 0, 3
    )
    assert ok_blocked is False


def test_reward_farming_prevention_wait_and_redundant():
    env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=20))
    env.reset(seed=3001)
    _, r1, _, _, info1 = env.step(WAIT_ACTION_INDEX)
    _, r2, _, _, info2 = env.step(WAIT_ACTION_INDEX)
    assert r1 <= 0.0 and r2 <= 0.0
    assert info2["reward_breakdown"]["delay_penalty"] >= info1["reward_breakdown"]["delay_penalty"]


def test_truncation_and_reset_after_episode_end():
    env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=4))
    env.reset(seed=3004)
    term = False
    trunc = False
    for _ in range(4):
        _, _, term, trunc, info = env.step(WAIT_ACTION_INDEX)
    assert term is False
    assert trunc is True
    assert info["termination_reason"] == "HORIZON_REACHED"

    # Reset clears counters completely
    _, fresh_info = env.reset(seed=3004)
    assert fresh_info["step"] == 0
    assert fresh_info["cumulative_reward"] == 0.0
    assert fresh_info["rescued_count"] == 0
    assert fresh_info["termination_reason"] == "IN_PROGRESS"


def test_resource_and_population_conservation():
    env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=60))
    _, info = env.reset(seed=3006)
    init_pop = info["total_population"]
    done = False
    while not done:
        valid = np.flatnonzero(env.action_masks())
        _, _, term, trunc, info = env.step(int(valid[0]))
        assert env._state is not None
        assert env._state.resources.budget_remaining >= 0.0
        assert env._state.resources.fuel_reserves >= 0.0
        assert info["rescued_count"] + info["casualty_count"] <= init_pop
        assert info["evacuated_count"] <= info["rescued_count"]
        done = term or trunc
