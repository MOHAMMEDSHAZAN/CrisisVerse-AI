# CrisisVerse AI — Mission Session Lifecycle

## State Machine
```mermaid
stateDiagram-v2
    [*] --> CREATED: POST /mission-sessions
    CREATED --> IN_PROGRESS: POST /start
    CREATED --> ABANDONED: POST /abandon
    IN_PROGRESS --> COMPLETED: POST /complete (success=true)
    IN_PROGRESS --> FAILED: POST /complete (success=false)
    IN_PROGRESS --> ABANDONED: POST /abandon
```

## Verification & Concurrency
- All client-submitted outcomes are stored with `VerificationStatus.UNVERIFIED` because the authoritative simulation currently runs in TypeScript.
- `POST /complete` uses `PESSIMISTIC_WRITE` locking (`findByIdForUpdate`) and `Idempotency-Key` deduplication to prevent concurrent or duplicate completion writes.
- Strict ownership checks (`403 Forbidden`) prevent cross-account session access.
