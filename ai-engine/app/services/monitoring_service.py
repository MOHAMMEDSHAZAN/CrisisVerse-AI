from collections import Counter, deque
from threading import Lock
from typing import Any

import numpy as np


class AiMonitoringService:
    """Bounded thread-safe operational & model-quality telemetry collector."""

    def __init__(self, max_latencies: int = 500) -> None:
        self._lock = Lock()
        self.inference_requests = 0
        self.successful_predictions = 0
        self.invalid_action_rejections = 0
        self.heuristic_fallbacks = 0
        self.model_load_failures = 0
        self.inference_timeouts = 0
        self.schema_mismatches = 0
        self.explanation_requests = 0
        self._latencies_ms: deque[float] = deque(maxlen=max_latencies)
        self._action_counts: Counter[str] = Counter()

    def record_inference(
        self,
        latency_ms: float,
        command_type: str,
        fallback_used: bool,
        action_valid: bool,
    ) -> None:
        with self._lock:
            self.inference_requests += 1
            if not fallback_used:
                self.successful_predictions += 1
            else:
                self.heuristic_fallbacks += 1
            if not action_valid:
                self.invalid_action_rejections += 1
            self._latencies_ms.append(float(latency_ms))
            self._action_counts[command_type] += 1

    def record_explanation(self) -> None:
        with self._lock:
            self.explanation_requests += 1

    def record_schema_mismatch(self) -> None:
        with self._lock:
            self.schema_mismatches += 1

    def summary(self) -> dict[str, Any]:
        with self._lock:
            lats = list(self._latencies_ms)
            median_ms = round(float(np.median(lats)), 3) if lats else 0.0
            p95_ms = round(float(np.percentile(lats, 95)), 3) if lats else 0.0
            return {
                "inferenceRequests": self.inference_requests,
                "successfulPredictions": self.successful_predictions,
                "invalidActionRejections": self.invalid_action_rejections,
                "heuristicFallbacks": self.heuristic_fallbacks,
                "modelLoadFailures": self.model_load_failures,
                "inferenceTimeouts": self.inference_timeouts,
                "schemaMismatches": self.schema_mismatches,
                "explanationRequests": self.explanation_requests,
                "medianInferenceMs": median_ms,
                "p95InferenceMs": p95_ms,
                "actionDistribution": dict(self._action_counts),
            }


monitoring_service = AiMonitoringService()
