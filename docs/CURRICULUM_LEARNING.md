# CrisisVerse AI — Curriculum Learning Foundation

Implemented in `ai-engine/app/curriculum/difficulty_levels.py` and `scenario_sampler.py`:

| Level | Name | Characteristics | Severity Multiplier |
| :---: | :--- | :--- | :---: |
| `1` | Foundational Response | Single disaster, small road network, abundant resources | `0.90` |
| `2` | Moderate Urban Load | Single disaster, moderate population, limited resources | `1.05` |
| `3` | Blocked Corridors | Multiple rescue priorities and initial road closures | `1.20` |
| `4` | Severe Disruption | Severe disasters, infrastructure disruptions, shortages | `1.35` |
| `5` | Cascading Crisis | Multi-hazard secondary triggers and competing objectives | `1.50` |

- **Phase 7C Usage:** PPO/MaskablePPO agents will train progressively from Level 1 (`TRAIN_SEEDS`) to Level 5 using `ScenarioSampler(split="train")`, validate on `split="val"`, and report final generalization on held-out `split="eval"`.
