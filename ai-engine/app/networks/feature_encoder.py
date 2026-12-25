import gymnasium as gym
import torch
import torch.nn as nn
from stable_baselines3.common.torch_layers import BaseFeaturesExtractor


class CrisisVerseDictExtractor(BaseFeaturesExtractor):
    """Compact CPU-friendly MLP feature extractor for CrisisVerse Dict observations.

    Applies entity masks (vehicle_mask, task_mask, hazard_mask) element-wise so
    padded slots cannot introduce misleading activations.
    """

    def __init__(
        self,
        observation_space: gym.spaces.Dict,
        features_dim: int = 128,
        hidden_dim: int = 128,
    ) -> None:
        super().__init__(observation_space, features_dim=features_dim)

        total_flat = 0
        for space in observation_space.spaces.values():
            assert space.shape is not None
            n_elems = 1
            for dim in space.shape:
                n_elems *= dim
            total_flat += n_elems

        self.mlp = nn.Sequential(
            nn.Linear(total_flat, hidden_dim),
            nn.ReLU(),
            nn.Linear(hidden_dim, features_dim),
            nn.ReLU(),
        )

    def forward(self, observations: dict[str, torch.Tensor]) -> torch.Tensor:
        disaster = observations["disaster"].float()
        population = observations["population"].float()

        v_mask = observations["vehicle_mask"].float().unsqueeze(-1)
        vehicles = (observations["vehicles"].float() * v_mask).flatten(start_dim=1)
        v_mask_flat = observations["vehicle_mask"].float()

        t_mask = observations["task_mask"].float().unsqueeze(-1)
        tasks = (observations["tasks"].float() * t_mask).flatten(start_dim=1)
        t_mask_flat = observations["task_mask"].float()

        h_mask = observations["hazard_mask"].float().unsqueeze(-1)
        hazards = (observations["hazards"].float() * h_mask).flatten(start_dim=1)
        h_mask_flat = observations["hazard_mask"].float()

        infrastructure = observations["infrastructure"].float()
        operational = observations["operational"].float()

        concat = torch.cat(
            [
                disaster,
                population,
                vehicles,
                v_mask_flat,
                tasks,
                t_mask_flat,
                hazards,
                h_mask_flat,
                infrastructure,
                operational,
            ],
            dim=1,
        )
        out = self.mlp(concat)
        if not torch.isfinite(out).all():
            raise ValueError("Non-finite activation detected in CrisisVerseDictExtractor")
        return out


def count_trainable_parameters(module: nn.Module) -> int:
    return sum(p.numel() for p in module.parameters() if p.requires_grad)
