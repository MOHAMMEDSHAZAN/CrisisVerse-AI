# CrisisVerse AI — Neural Network Architecture

Implemented in `ai-engine/app/networks/{feature_encoder,policy_network,value_network,q_network}.py`:

- **Feature Extractor (`CrisisVerseDictExtractor`):**
  - Element-wise masks `vehicles * vehicle_mask`, `tasks * task_mask`, `hazards * hazard_mask` so padded rows contribute exact zeros.
  - Concatenates all 10 `Dict` observation tensors (`165` flattened inputs) -> `Linear(165, 128) -> ReLU -> Linear(128, 128) -> ReLU` (`features_dim = 128`).
  - Asserts `torch.isfinite(out).all()`.
- **Policy & Value Heads (`PPO` / `MaskablePPO`):** `pi: [128, 128] -> 79`, `vf: [128, 128] -> 1`.
- **Q-Network (`DQN`):** `net_arch: [128, 128] -> 79` Q-values.
- **Trainable Parameter Counts:** Computed dynamically via `count_trainable_parameters(module)` and recorded in `training_summary.json` for every run.
