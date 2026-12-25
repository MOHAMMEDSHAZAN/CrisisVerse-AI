import numpy as np
import pytest

torch = pytest.importorskip("torch")
pytest.importorskip("stable_baselines3")

from app.environments.observation_space import build_observation_space  # noqa: E402
from app.networks.feature_encoder import (  # noqa: E402
    CrisisVerseDictExtractor,
    count_trainable_parameters,
)


def test_dict_feature_extractor_shapes_and_padding_invariance():
    obs_space = build_observation_space()
    extractor = CrisisVerseDictExtractor(obs_space, features_dim=128, hidden_dim=128)
    assert count_trainable_parameters(extractor) > 0

    sample = obs_space.sample()
    # Zero out mask for slot 5 (padded vehicle)
    sample["vehicle_mask"][5] = 0
    batch_a = {
        k: torch.tensor(np.expand_dims(v, axis=0)) for k, v in sample.items()
    }
    sample_b = {k: v.copy() for k, v in sample.items()}
    sample_b["vehicles"][5] = np.ones(9, dtype=np.float32) * 0.99
    batch_b = {
        k: torch.tensor(np.expand_dims(v, axis=0)) for k, v in sample_b.items()
    }

    with torch.no_grad():
        out_a = extractor(batch_a)
        out_b = extractor(batch_b)

    assert out_a.shape == (1, 128)
    assert torch.isfinite(out_a).all()
    assert torch.allclose(out_a, out_b)
