# CrisisVerse AI — Cloud Save Synchronization & Conflict Resolution

```mermaid
sequenceDiagram
    participant Player
    participant Sync as cloudSyncService
    participant API as SaveGameController
    Player->>Sync: Overwrite Save (expectedRevision=1)
    Sync->>API: PUT /api/v1/saves/{id} (If-Match: "rev-1")
    API-->>Sync: 409 Conflict (REVISION_CONFLICT)
    Sync->>API: GET /api/v1/saves/{id}
    API-->>Sync: Server Metadata (currentRevision=2)
    Sync-->>Player: Open SaveConflictDialog
    Note over Player: Keep Both (New Slot) / Load Server / Replace Server (rev-2) / Cancel
```

- **Local Development Backend Notice:** UI clearly labels server-backed saves as local development backend storage (`localhost:8080`).
- **Non-Destructive Versioning:** Restoring an archived revision (`POST /saves/{id}/versions/{vId}/restore`) creates a new revision (`N + 1`) without rewriting history.
