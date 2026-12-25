# CrisisVerse AI — Curriculum Training Guide

- **Scheduler:** `CurriculumScheduler` (`ai-engine/app/training/curriculum_scheduler.py`).
- **Levels:** `1` (Foundational) -> `2` (Moderate) -> `3` (Blocked Corridors) -> `4` (Severe Disruption) -> `5` (Cascading Crisis).
- **Promotion Rule:** Requires `2` consecutive validation windows on `VALIDATION_SEEDS` (`2000..2049`) with `mission_success_rate >= 0.80` and `rescue_rate >= 0.85`.
- **Anti-Forgetting:** `20%` of training resets sample from earlier levels (`1 .. current_level - 1`).
- **Smoke Observation:** During 1,024-step CI smoke training (`51825557047`), `maskable-ppo-v1` achieved `1.0` validation success & rescue at Level `1` (`curriculumFinalLevel = 1`, awaiting multi-window pilot runs for promotion).
