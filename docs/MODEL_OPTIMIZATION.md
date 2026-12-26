# Model Optimization & Inference Benchmarking (`model_optimizer.py`)

## Training-Time Optimizations (`maskable_ppo_trainer.py`)
- **Linear Learning Rate Decay**: Decays from `learning_rate` down to `0.15 * learning_rate` across training progress to prevent late-stage policy oscillation.
- **Controlled Entropy Regularization**: Caps `ent_coef <= 0.005` to avoid excessive random/WAIT exploration late in training.
- **Best-Validation Checkpointing**: `eval_interval_steps = max(512, timesteps // 8)` evaluates validation seeds more frequently and saves `checkpoints/best_val.zip`, which `evaluate_models.py` now prefers over `final.zip`.

## Inference-Time Optimization (`model_optimizer.py`)
`benchmark_torch_inference_modes` benchmarks CPU PyTorch inference across three modes:
1. `torch.no_grad()` (baseline float32)
2. `torch.inference_mode()` (autoversioning disabled)
3. `torch.ao.quantization.quantize_dynamic(..., {nn.Linear}, dtype=torch.qint8)` (dynamic int8 quantization)

Each benchmark records median/mean latency in milliseconds and checks **action parity** against the float32 baseline on deterministic observations.
