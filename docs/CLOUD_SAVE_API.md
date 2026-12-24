# CrisisVerse AI — Cloud Save Game API Reference

## Overview
Provides authenticated, versioned, GZIP-compressed cloud save persistence compatible with `saveManager.ts` (`VersionedSavePayload` v2/v3) while preserving local `localStorage` and guest mode.

## Endpoints
| Method | Endpoint | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/saves` | Create a manual save or upsert autosave | Bearer JWT |
| `PUT` | `/api/v1/saves/autosave` | Dedicated autosave slot upsert (`slotKey = "autosave"`) | Bearer JWT |
| `GET` | `/api/v1/saves` | Paginated metadata-only save list | Bearer JWT |
| `GET` | `/api/v1/saves/{saveId}` | Retrieve full save + decompressed `payloadJson` + `ETag` | Bearer JWT |
| `PUT` | `/api/v1/saves/{saveId}` | Update save with `If-Match` / `expectedRevision` check | Bearer JWT |
| `PATCH` | `/api/v1/saves/{saveId}/metadata` | Rename save slot | Bearer JWT |
| `DELETE` | `/api/v1/saves/{saveId}` | Delete save and cascading version history | Bearer JWT |
| `GET` | `/api/v1/saves/{saveId}/versions` | List archived historical revisions | Bearer JWT |
| `GET` | `/api/v1/saves/{saveId}/versions/{versionId}` | Retrieve full historical revision payload | Bearer JWT |
| `POST` | `/api/v1/saves/{saveId}/versions/{versionId}/restore` | Restore historical revision as a new current revision | Bearer JWT |

## Storage & Quotas
- **Max manual slots:** `10` | **Max autosave slots:** `1` | **Max revisions per save:** `5`
- **Max payload size:** `2 MiB` uncompressed (`2,097,152` bytes)
- **Integrity:** Server computes SHA-256 over UTF-8 JSON bytes and compresses payloads with GZIP.
