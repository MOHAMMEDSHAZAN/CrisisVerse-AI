def verify_torch_cpu_smoke() -> bool:
    """Verify CPU-only PyTorch tensor and linear layer execution."""
    try:
        import torch
        import torch.nn as nn
    except ModuleNotFoundError:
        return False

    torch.manual_seed(42)
    layer = nn.Linear(4, 2)
    sample = torch.tensor([[0.5, 0.8, 0.2, 1.0]], dtype=torch.float32)
    with torch.no_grad():
        out = layer(sample)
    return out.shape == (1, 2) and bool(torch.isfinite(out).all().item())
