import os
import platform
import random
import subprocess
from typing import Any

import gymnasium as gym
import numpy as np


def set_global_seeds(seed: int) -> None:
    """Set Python, NumPy, and (if installed) PyTorch seeds deterministically."""
    random.seed(seed)
    np.random.seed(seed)
    try:
        import torch

        torch.manual_seed(seed)
        torch.use_deterministic_algorithms(False)
    except ModuleNotFoundError:
        pass


def get_git_commit_short() -> str:
    try:
        out = subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"],
            stderr=subprocess.DEVNULL,
            text=True,
        )
        return out.strip()
    except Exception:
        return "unknown"


def collect_reproducibility_metadata(seed: int) -> dict[str, Any]:
    torch_ver = "not-installed"
    sb3_ver = "not-installed"
    try:
        import torch

        torch_ver = torch.__version__
    except ModuleNotFoundError:
        pass
    try:
        import stable_baselines3

        sb3_ver = stable_baselines3.__version__
    except ModuleNotFoundError:
        pass

    return {
        "seed": seed,
        "gitCommit": get_git_commit_short(),
        "pythonVersion": platform.python_version(),
        "numpyVersion": np.__version__,
        "gymnasiumVersion": gym.__version__,
        "torchVersion": torch_ver,
        "sb3Version": sb3_ver,
        "os": platform.platform(),
        "cpuCount": os.cpu_count() or 1,
    }
