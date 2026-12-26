import json
from pathlib import Path

from app.models.model_metadata import ModelLifecycleState, RegisteredModelEntry


class ModelRegistry:
    """Versioned JSON model registry enforcing lifecycle & rollback guardrails."""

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
        if existing.status == "SMOKE_TRAINED" and status in (
            "APPROVED_FOR_EXPERIMENTAL_USE",
            "ACTIVE",
        ):
            raise ValueError(
                "Smoke-trained models cannot be directly approved or activated"
            )
        deploy_status = existing.deploymentStatus
        if status == "ACTIVE":
            deploy_status = "ACTIVE"
        elif status == "RETIRED":
            deploy_status = "RETIRED"
        elif status == "APPROVED_FOR_EXPERIMENTAL_USE":
            deploy_status = "EXPERIMENTAL_ARENA"

        updated = existing.model_copy(
            update={"status": status, "deploymentStatus": deploy_status}
        )
        self._entries[key] = updated
        self.save()
        return updated

    def rollback(self, model_id: str, target_version: str) -> RegisteredModelEntry:
        """Roll back active deployment status to a previously evaluated/approved version."""
        target_key = f"{model_id}:{target_version}"
        if target_key not in self._entries:
            raise KeyError(f"Rollback target {target_key} not found")
        target = self._entries[target_key]
        if target.status in ("SMOKE_TRAINED", "REJECTED", "UNTRAINED"):
            raise ValueError(f"Cannot roll back to {target.status} model {target_key}")

        for k, entry in list(self._entries.items()):
            if entry.modelId == model_id and entry.status == "ACTIVE":
                self._entries[k] = entry.model_copy(
                    update={"status": "RETIRED", "deploymentStatus": "RETIRED"}
                )
        restored = target.model_copy(
            update={"status": "ACTIVE", "deploymentStatus": "ACTIVE"}
        )
        self._entries[target_key] = restored
        self.save()
        return restored

    def list_models(self) -> list[RegisteredModelEntry]:
        return list(self._entries.values())

    def get(self, model_id: str, model_version: str) -> RegisteredModelEntry | None:
        return self._entries.get(f"{model_id}:{model_version}")

    def save(self) -> None:
        payload = {"models": [m.model_dump() for m in self._entries.values()]}
        self.registry_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
