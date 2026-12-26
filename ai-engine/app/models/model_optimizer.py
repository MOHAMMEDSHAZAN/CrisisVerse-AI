import time
from typing import Any

import numpy as np


def benchmark_torch_inference_modes(
    obs_space: Any,
    sample_obs: dict[str, np.ndarray],
    action_mask: np.ndarray,
    runs: int = 50,
) -> dict[str, Any]:
    """Benchmark standard vs inference_mode vs dynamic-quantized Linear extractor on CPU."""
    import torch
    import torch.nn as nn

    from app.environments.action_codec import ACTION_SPACE_SIZE
    from app.networks.feature_encoder import CrisisVerseDictExtractor

    extractor = CrisisVerseDictExtractor(obs_space, features_dim=128, hidden_dim=128)
    head = nn.Linear(128, ACTION_SPACE_SIZE)
    net = nn.Sequential(extractor, head).eval()

    quantized_net = torch.ao.quantization.quantize_dynamic(
        net, {nn.Linear}, dtype=torch.qint8
    )

    obs_t = {k: torch.tensor(np.expand_dims(v, 0)) for k, v in sample_obs.items()}

    def _run_bench(module: nn.Module, use_inf_mode: bool) -> tuple[list[float], int]:
        lat: list[float] = []
        chosen = 0
        ctx = torch.inference_mode() if use_inf_mode else torch.no_grad()
        with ctx:
            for _ in range(runs):
                t0 = time.perf_counter()
                logits = module[1](module[0](obs_t)).squeeze(0).numpy()
                masked = np.where(action_mask, logits, -1e9)
                chosen = int(np.argmax(masked))
                lat.append((time.perf_counter() - t0) * 1000.0)
        return lat, chosen

    std_lat, std_act = _run_bench(net, use_inf_mode=False)
    inf_lat, inf_act = _run_bench(net, use_inf_mode=True)
    q_lat, q_act = _run_bench(quantized_net, use_inf_mode=True)

    return {
        "runs": runs,
        "standardMedianMs": round(float(np.median(std_lat)), 4),
        "inferenceModeMedianMs": round(float(np.median(inf_lat)), 4),
        "dynamicQuantizedMedianMs": round(float(np.median(q_lat)), 4),
        "actionParityInferenceMode": std_act == inf_act,
        "actionParityQuantized": std_act == q_act,
    }
