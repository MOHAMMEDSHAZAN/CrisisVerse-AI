# CrisisVerse AI — Reward Engineering (`v1.0.0`)

`compute_reward()` in `app/environments/reward_engine.py` computes a finite, explicit 8-component reward breakdown (strictly synthetic/educational; not a validated real-world policy):

```
total_reward =
    rescue_reward (+2.0 / newly rescued person)
  + evacuation_reward (+3.0 / evacuated person + 6.0 / completed task)
  + mission_reward (+40.0 win bonus | -40.0 loss penalty, once on terminal step)
  + efficiency_reward (+1.0 if fast evacuation <= 15 response ticks)
  - casualty_penalty (-8.0 / simulated casualty)
  - delay_penalty (-0.08 * active_tasks * wait_multiplier)
  - resource_penalty (-0.15 * resources_consumed)
  - invalid_action_penalty (-2.5 invalid | -0.5 redundant)
```

### Anti-Farming Protections
- **Repeated `WAIT`:** Escalates `wait_multiplier` (`+0.15` per consecutive wait up to `10`) when active tasks remain.
- **Redundant Actions:** Repeating identical non-wait commands incurs `-0.5` `redundant_action_penalty`.
- **Single Terminal Bonus:** `mission_reward` is awarded at most once when `terminated=True`.
