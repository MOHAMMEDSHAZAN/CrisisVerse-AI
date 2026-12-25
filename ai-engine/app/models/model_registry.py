import json
from pathlib import Path

from app.models.model_metadata import ModelLifecycleState, RegisteredModelEntry


class ModelRegistry:
    """Versioned JSON model registry enforcing explicit lifecycle transitions."""

    def __init__(self, registry_path: str | Path) -> None:
        self.registry_path = Path(registry_path)
        self.registry_path.parent.mkdir(parents=True, exist_ok=True)
        self._entries: dict[str, RegisteredModelEntry] = {}
        if self.registry_path.exists():
            raw = json.loads(self.registry_path.read_text(encoding="utf-8"))
            for item in raw.get("models", []):
                entry = RegisteredModelEntry.model_validate(item)
                self._entries[f"{entry.modelId}:{entry.modelVersion}"] = entry

    def register(self, entry: RegisteredModelEntry) -> None:
        key = f"{entry.modelId}:{entry.modelVersion}"
        self._entries[key] = entry
        self.save()

    def update_status(
        self, model_id: str, model_version: str, status: ModelLifecycleState
    ) -> RegisteredModelEntry:
        key = f"{model_id}:{model_version}"
        if key not in self._entries:
            raise KeyError(f"Model {key} not found in registry")
        existing = self._entries[key]
        if existing.status == "SMOKE_TRAINED" and status == "APPROVED_FOR_EXPERIMENTAL_USE":
            raise ValueError(
                "Smoke-trained models cannot be directly approved for experimental use"
            )
        updated = existing.model_copy(update={"status": status})
        self._entries[key] = updated
        self.save()
        return updated

    def list_models(self) -> list[RegisteredModelEntry]:
        return list(self._entries.values())

    def get(self, model_id: str, model_version: str) -> RegisteredModelEntry | None:
        return self._entries.get(f"{model_id}:{model_version}")

    def save(self) -> None:
        payload = {"models": [m.model_dump() for m in self._entries.values()]}
        self.registry_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
