import argparse
import json
import sys
import time
import tracemalloc
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.environments.crisisverse_env import CrisisVerseEnv
from app.models.model_loader import load_verified_model


def main() -> None:
    parser = argparse.ArgumentParser(description="Benchmark trained model inference latency")
    parser.add_argument("--checkpoint", type=str, required=True)
    parser.add_argument("--output", type=str, default="artifacts/rl/inference_benchmarks.json")
    args = parser.parse_args()

    tracemalloc.start()
    t_load0 = time.perf_counter()
    model, meta = load_verified_model(args.checkpoint)
    load_ms = (time.perf_counter() - t_load0) * 1000.0

    env = CrisisVerseEnv()
    obs, _ = env.reset(seed=3001)
    masks = env.action_masks()
    is_masked = meta.algorithm == "MASKABLE_PPO"

    t_cold0 = time.perf_counter()
    if is_masked:
        model.predict(obs, deterministic=True, action_masks=masks)
    else:
        model.predict(obs, deterministic=True)
    cold_ms = (time.perf_counter() - t_cold0) * 1000.0

    warm_latencies: list[float] = []
    for _ in range(100):
        t0 = time.perf_counter()
        if is_masked:
            model.predict(obs, deterministic=True, action_masks=masks)
        else:
            model.predict(obs, deterministic=True)
        warm_latencies.append((time.perf_counter() - t0) * 1000.0)

    _, peak_bytes = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    result = {
        "modelId": meta.model_id,
        "algorithm": meta.algorithm,
        "artifactBytes": meta.artifact_bytes,
        "loadMs": round(load_ms, 3),
        "coldInferenceMs": round(cold_ms, 3),
        "warmMedianMs": round(float(np.median(warm_latencies)), 3),
        "warmP95Ms": round(float(np.percentile(warm_latencies, 95)), 3),
        "peakTracedMemoryKb": round(peak_bytes / 1024.0, 2),
    }
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
