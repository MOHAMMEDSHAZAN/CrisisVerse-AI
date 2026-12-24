# Cache Invalidation Strategy

- **Post-Commit Eviction**: `CacheService.evictAfterCommit(cacheName, key)` registers a `TransactionSynchronization.afterCommit()` callback when a Spring transaction is active, preventing premature eviction on rolled-back transactions.
- **No `KEYS` or Wildcard Deletion**: Only targeted `DEL` on explicit keys or dataset/catalog version bumps are used (`O(1)`).
- **Versioned Namespaces**: Updating `catalogVersion` or `datasetVersion` immediately isolates new reads while older keys expire naturally via TTL.
