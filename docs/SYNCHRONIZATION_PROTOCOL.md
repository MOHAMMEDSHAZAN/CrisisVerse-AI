# CrisisVerse AI — Cloud Save Synchronization Protocol

## Revision & Optimistic Locking
1. Every `SavedGame` maintains a monotonically increasing integer `currentRevision` (starting at `1`) alongside a JPA `@Version` column and server-computed `contentHash` (SHA-256).
2. `GET /api/v1/saves/{saveId}` and `PUT /api/v1/saves/{saveId}` return an `ETag: "rev-<currentRevision>"` header.
3. Clients updating a save pass `If-Match: "rev-<expected>"` (or `expectedRevision` in the request body).
4. If `expectedRevision != currentRevision`, the server rejects the update with `409 Conflict` (`REVISION_CONFLICT`) containing the current revision and `contentHash` so a future UI can prompt the player to overwrite, fork, or reload.

## Version History & Non-Destructive Restore
- Every `PUT` update archives the previous state into `save_game_versions` (retaining up to `5` historical revisions per save).
- `POST /api/v1/saves/{saveId}/versions/{versionId}/restore` archives the current state and promotes the restored payload into a **new** `currentRevision` (`N + 1`), never rewriting history.
