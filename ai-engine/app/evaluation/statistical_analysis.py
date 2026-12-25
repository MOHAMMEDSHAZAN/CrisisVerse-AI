import numpy as np


def bootstrap_mean_ci(
    values: list[float],
    n_bootstrap: int = 500,
    confidence: float = 0.95,
    seed: int = 42,
) -> dict[str, float]:
    """Compute bootstrap confidence interval for the sample mean."""
    if not values:
        raise ValueError("Cannot compute bootstrap CI for empty values")
    arr = np.asarray(values, dtype=np.float64)
    rng = np.random.default_rng(seed)
    n = len(arr)
    boot_means = np.empty(n_bootstrap, dtype=np.float64)
    for i in range(n_bootstrap):
        sample = rng.choice(arr, size=n, replace=True)
        boot_means[i] = float(np.mean(sample))
    alpha = (1.0 - confidence) / 2.0
    low = float(np.quantile(boot_means, alpha))
    high = float(np.quantile(boot_means, 1.0 - alpha))
    return {
        "mean": round(float(np.mean(arr)), 4),
        "median": round(float(np.median(arr)), 4),
        "std": round(float(np.std(arr)), 4),
        "ci_low": round(low, 4),
        "ci_high": round(high, 4),
        "sample_size": float(n),
    }
