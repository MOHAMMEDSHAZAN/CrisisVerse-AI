import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    service_name: str = os.getenv("AI_SERVICE_NAME", "crisisverse-ai-engine")
    service_version: str = os.getenv("AI_SERVICE_VERSION", "0.7.0-alpha")
    log_level: str = os.getenv("AI_LOG_LEVEL", "INFO")
    inference_timeout_ms: int = int(os.getenv("AI_INFERENCE_TIMEOUT_MS", "250"))
    max_units: int = int(os.getenv("AI_MAX_UNITS", "200"))
    max_hazards: int = int(os.getenv("AI_MAX_HAZARDS", "200"))
    max_actions: int = int(os.getenv("AI_MAX_ACTIONS", "500"))


settings = Settings()
