# CrisisVerse AI — Autonomous Agent Evaluation & Tournament

## Methodology
`runAgentTournament()` (`simulation-engine/src/agents/competitionRunner.ts`) evaluates selected agents (`RANDOM`, `GREEDY`, `HUNGARIAN`, `STRATEGIC`) across identical `(missionId, seed)` pairs.

## Collected Metrics
- Mission Success Rate (%)
- Average Mission Score & Civilians Rescued
- Average Elapsed Time & Tasks Completed
- Average Decision Computation Time (ms)
- Invalid Command Count

## Limitations
- Tournament results reflect simulated game performance on simplified educational scenarios, not real-world emergency dispatch effectiveness.
- Measured 4-agent × 1-seed × 80-tick benchmark in `phase4Systems.test.ts`: `424.20 ms` total.
