# CrisisVerse AI — Human vs Trained AI & Championship Rules

- **Fairness Protocol:** Both Human and AI receive identical `scenarioId`, `difficulty`, `seed`, vehicle capacities, and resource budgets in isolated simulation states.
- **Turn-Based Decision Windows:** Competitors advance step-by-step per decision boundary, separating simulated response time from wall-clock neural inference latency.
- **Explicit Labels:** UI displays `EXPERIMENTAL NEURAL AGENT`, `HEURISTIC AGENT`, `NEURAL MODEL UNAVAILABLE`, and `MIXED-POLICY MATCH` whenever fallback alters the AI policy mid-match.
- **Competition Scoring (`v1.0.0`):** `total = max(0, evacuated*50 + rescued*20 + completedTasks*40 + round(budget*2) - casualties*120 - invalidActions*30)`.
