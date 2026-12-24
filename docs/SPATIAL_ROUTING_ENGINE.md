# Spatial Routing Engine (`SpatialGraphAdapter`)

`SpatialGraphAdapter` bridges PostGIS spatial road networks and the pure-Java `com.crisisverse.optimization` routing engine:

1. Fetches `spatial_road_nodes` and `spatial_road_segments` for the requested `datasetId`.
2. If `disasterZoneId` is provided, invokes `SpatialQueryService.analyzeDisasterZoneImpact` (`ST_Intersects`) and marks intersecting road segments as `closed`.
3. Builds an immutable `WeightedGraph` (`directed = true`, adding `_rev` edges for bidirectional segments).
4. Executes `DijkstraRouter` (`DIJKSTRA`) or `AStarRouter` (`ASTAR`) based on `optimizeByTravelCost` (`baseTravelCost` vs `lengthMeters`).
5. Returns `SpatialRouteResponse` containing `reachable`, `nodeIds`, `edgeIds`, `totalDistance`, `estimatedTravelCost`, `exploredNodes`, `relaxedEdges`, `executionTimeNanos`, and `closedRoadSegmentIds`.
