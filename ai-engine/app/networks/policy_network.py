from typing import Any

from app.networks.feature_encoder import CrisisVerseDictExtractor


def build_actor_critic_policy_kwargs(net_arch: list[int] | None = None) -> dict[str, Any]:
    """Return policy_kwargs for SB3 MultiInputPolicy / MaskableMultiInputActorCriticPolicy."""
    arch = net_arch or [128, 128]
    return {
        "features_extractor_class": CrisisVerseDictExtractor,
        "features_extractor_kwargs": {"features_dim": 128, "hidden_dim": 128},
        "net_arch": {"pi": list(arch), "vf": list(arch)},
    }
