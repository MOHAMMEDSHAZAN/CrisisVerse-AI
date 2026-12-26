import numpy as np
import torch
import torch.nn as nn

from app.environments.action_codec import ACTION_SPACE_SIZE
from app.environments.crisisverse_env import CrisisVerseEnv
from app.environments.environment_config import EnvironmentConfig
from app.networks.feature_encoder import CrisisVerseDictExtractor


class MaskedQNetwork(nn.Module):
    """Compact masked Q-network for experimental 12-node masked DQN verification."""

    def __init__(self, obs_space) -> None:
        super().__init__()
        self.extractor = CrisisVerseDictExtractor(obs_space, features_dim=128, hidden_dim=128)
        self.head = nn.Linear(128, ACTION_SPACE_SIZE)

    def forward(self, obs_tensors: dict[str, torch.Tensor]) -> torch.Tensor:
        return self.head(self.extractor(obs_tensors))


def run_masked_dqn_prototype(steps: int = 256, seed: int = 1001) -> dict[str, float]:
    """Experimental Masked DQN applying action_masks to exploration, greedy, and targets."""
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=60))
    q_net = MaskedQNetwork(env.observation_space)
    target_net = MaskedQNetwork(env.observation_space)
    target_net.load_state_dict(q_net.state_dict())
    opt = torch.optim.Adam(q_net.parameters(), lr=1e-3)

    obs, info = env.reset(seed=seed)
    total_reward = 0.0
    invalid_count = 0
    losses: list[float] = []

    for step in range(steps):
        mask = info["action_mask"]
        valid_idx = np.flatnonzero(mask)
        if float(rng.random()) < 0.25:
            action = int(valid_idx[int(rng.integers(0, len(valid_idx)))])
        else:
            with torch.no_grad():
                obs_t = {k: torch.tensor(np.expand_dims(v, 0)) for k, v in obs.items()}
                q_vals = q_net(obs_t).squeeze(0).numpy()
                masked_q = np.where(mask, q_vals, -1e9)
                action = int(np.argmax(masked_q))

        next_obs, reward, term, trunc, next_info = env.step(action)
        total_reward += reward
        if not next_info["action_valid"]:
            invalid_count += 1

        # Masked TD target: max_{a'} Q_target(s', a') over next_mask
        obs_t = {k: torch.tensor(np.expand_dims(v, 0)) for k, v in obs.items()}
        next_t = {k: torch.tensor(np.expand_dims(v, 0)) for k, v in next_obs.items()}
        with torch.no_grad():
            next_q = target_net(next_t).squeeze(0)
            next_mask_t = torch.tensor(next_info["action_mask"], dtype=torch.bool)
            next_q_masked = next_q.masked_fill(~next_mask_t, -1e9)
            max_next = 0.0 if (term or trunc) else float(next_q_masked.max().item())
            target = torch.tensor(reward + 0.99 * max_next, dtype=torch.float32)

        pred = q_net(obs_t).squeeze(0)[action]
        loss = nn.functional.mse_loss(pred, target)
        opt.zero_grad()
        loss.backward()
        opt.step()
        losses.append(float(loss.item()))

        if (step + 1) % 64 == 0:
            target_net.load_state_dict(q_net.state_dict())

        obs, info = (env.reset(seed=seed + step + 1) if (term or trunc) else (next_obs, next_info))

    return {
        "steps": float(steps),
        "totalReward": round(total_reward, 3),
        "invalidActions": float(invalid_count),
        "meanTdLoss": round(float(np.mean(losses)), 4),
    }
