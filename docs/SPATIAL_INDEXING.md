# CrisisVerse AI — Spatial Indexing (`KdTree2D`)

- **Structure:** 2D K-D Tree (`O(N log N)` build; `O(log N)` average, `O(N)` worst-case query).
- **Queries:** `kNearest`, `radiusSearch`, and `bruteForceKNearest` baseline, with facility type and operational status filters.
- **Coordinate Note:** Uses planar Euclidean coordinates of the fictional city grid; geometric proximity does not guarantee road-network reachability (combine with `DijkstraRouter` / `AStarRouter` for travel routes).
