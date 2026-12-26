# AI Model Monitoring & Telemetry (`monitoring_service.py`)

## Implementation
`ai-engine/app/services/monitoring_service.py` provides `AiMonitoringService` (singleton `monitoring_service`), recording live operational telemetry for every AI recommendation and explanation request:
- Total requests (`totalRequests`)
- Fallback count (`fallbackCount`) and fallback rate (`fallbackRate`)
- Per-source breakdown (`requestsBySource`: `HEURISTIC_RULE_ENGINE`, `HEURISTIC_FALLBACK`, `NEURAL_POLICY`, etc.)
- Average and P95 latency in milliseconds (`averageLatencyMs`, `p95LatencyMs`)
- Error count (`errorCount`)

## Endpoints
- Python FastAPI: `GET /api/v1/monitoring/summary`
- Java Spring Boot Proxy: `GET /api/v1/ai/monitoring/summary`
- Frontend UI: Displayed in the **Explainable AI Lab** (`ExplainableAiModal.tsx`) Monitoring tab.
