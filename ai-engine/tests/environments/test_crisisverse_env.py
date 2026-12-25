import gymnasium as gym
import numpy as np
from fastapi.testclient import TestClient
from gymnasium.utils.env_checker import check_env

from app.environments.action_codec import ACTION_SPACE_SIZE, decode_action, encode_action
from app.environments.crisisverse_env import CrisisVerseEnv, register_crisisverse_env
from app.environments.environment_config import ENV_ID, EnvironmentConfig
from app.main import app


def test_gymnasium_check_env_and_registration():
    register_crisisverse_env()
    env = CrisisVerseEnv(render_mode="ansi")
    check_env(env, skip_render_check=False)

    reg_env = gym.make(ENV_ID)
    obs, info = reg_env.reset(seed=3001)
    assert reg_env.observation_space.contains(obs)
    assert info["env_id"] == ENV_ID
    reg_env.close()


def test_action_codec_round_trip():
    for action_id in range(ACTION_SPACE_SIZE):
        decoded = decode_action(action_id)
        re_encoded = encode_action(
            decoded.command_type, decoded.vehicle_index, decoded.target_index
        )
        assert re_encoded == action_id


def test_deterministic_reset_and_transitions():
    env1 = CrisisVerseEnv()
    env2 = CrisisVerseEnv()

    obs1, info1 = env1.reset(seed=3005)
    obs2, info2 = env2.reset(seed=3005)
    for k in obs1:
        assert np.array_equal(obs1[k], obs2[k])
    assert np.array_equal(info1["action_mask"], info2["action_mask"])

    for step_idx in range(10):
        valid = np.flatnonzero(info1["action_mask"])
        act = int(valid[step_idx % len(valid)])
        o1, r1, t1, tr1, info1 = env1.step(act)
        o2, r2, t2, tr2, info2 = env2.step(act)
        assert r1 == r2
        assert t1 == t2 and tr1 == tr2
        for k in o1:
            assert np.array_equal(o1[k], o2[k])


def test_independent_environment_isolation():
    env_a = CrisisVerseEnv(config=EnvironmentConfig(scenario_id="operation-rising-waters"))
    env_b = CrisisVerseEnv(config=EnvironmentConfig(scenario_id="ember-cascade"))
    env_a.reset(seed=1001)
    env_b.reset(seed=1002)

    valid_a = np.flatnonzero(env_a.action_masks())
    env_a.step(int(valid_a[0]))
    assert env_a._state is not None and env_b._state is not None
    assert env_a._state.step_count == 1
    assert env_b._state.step_count == 0
    assert env_a._state.scenario_id != env_b._state.scenario_id


def test_invalid_action_handling_and_mask_nonempty():
    env = CrisisVerseEnv()
    _, info = env.reset(seed=3002)
    mask = info["action_mask"]
    assert mask.dtype == bool
    assert len(mask) == ACTION_SPACE_SIZE
    assert bool(mask[-1]) is True  # WAIT always permitted

    invalid_indices = np.flatnonzero(~mask)
    if len(invalid_indices) > 0:
        bad_action = int(invalid_indices[0])
        before_tasks = sum(t.people_remaining for t in env._state.tasks)  # type: ignore[union-attr]
        _, reward, _, _, step_info = env.step(bad_action)
        assert step_info["action_valid"] is False
        assert step_info["reward_breakdown"]["invalid_action_penalty"] > 0.0
        assert reward < 0.0
        after_tasks = sum(t.people_remaining for t in env._state.tasks)  # type: ignore[union-attr]
        assert after_tasks <= before_tasks


def test_sync_vector_env_compatibility():
    register_crisisverse_env()
    vec = gym.vector.SyncVectorEnv([lambda: gym.make(ENV_ID) for _ in range(3)])
    obs, _ = vec.reset(seed=3010)
    assert obs["disaster"].shape == (3, 8)
    _, rewards, terms, truncs, _ = vec.step(np.array([78, 78, 78], dtype=np.int64))
    assert rewards.shape == (3,)
    assert terms.shape == (3,) and truncs.shape == (3,)
    vec.close()


def test_fastapi_environment_metadata_endpoints():
    client = TestClient(app)
    res = client.get("/api/v1/environments")
    assert res.status_code == 200
    items = res.json()
    assert len(items) == 1
    assert items[0]["environmentId"] == ENV_ID
    assert items[0]["actionSpaceSize"] == ACTION_SPACE_SIZE
    assert items[0]["trainedRlModelsAvailable"] is False
    assert items[0]["statusLabel"] == "TRAINING ENVIRONMENT READY"

    one = client.get(f"/api/v1/environments/{ENV_ID}")
    assert one.status_code == 200
    assert one.json()["environmentId"] == ENV_ID

    missing = client.get("/api/v1/environments/unknown-env")
    assert missing.status_code == 404
