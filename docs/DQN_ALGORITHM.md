# CrisisVerse AI — DQN Algorithm (`dqn-unmasked-v1`)

- **Implementation:** `ai-engine/app/training/dqn_trainer.py` (`stable_baselines3.DQN`, `MultiInputPolicy`).
- **Role:** Unmasked off-policy value-based baseline with experience replay, target network updates, and epsilon-greedy exploration (`exploration_fraction=0.35`, `exploration_final_eps=0.05`).
- **Bounded Memory & Resumption:** Replay buffer capped at `20,000` transitions (`2,000` in smoke mode); supports `.replay.pkl` persistence when resuming training (`save_replay_buffer=True`).
- **Limitation:** Standard SB3 DQN is explicitly labeled unmasked; masked Q-learning is not claimed.
