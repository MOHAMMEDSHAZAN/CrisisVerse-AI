import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import gymnasium as gym
from gymnasium.utils.env_checker import check_env

from app.environments.crisisverse_env import CrisisVerseEnv, register_crisisverse_env
from app.environments.environment_config import ENV_ID


def main() -> None:
    register_crisisverse_env()
    env = CrisisVerseEnv()
    check_env(env, skip_render_check=False)
    reg_env = gym.make(ENV_ID)
    check_env(reg_env.unwrapped, skip_render_check=True)
    reg_env.close()
    print(f"GYMNASIUM_ENV_CHECK_OK id={ENV_ID} gymnasium={gym.__version__}")


if __name__ == "__main__":
    main()
