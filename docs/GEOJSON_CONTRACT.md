# GeoJSON Contract (`SpatialDtos.GeoJsonFeatureCollection`)

`GET /api/v1/spatial/facilities` returns a standard RFC 7946 `FeatureCollection`:

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "id": "fac-hosp-1",
      "geometry": {
        "type": "Point",
        "coordinates": [77.581, 12.961]
      },
      "properties": {
        "datasetId": "synth-city-v1",
        "facilityName": "Synthetic Central Hospital",
        "facilityType": "HOSPITAL",
        "simulatedCapacity": 120,
        "available": true
      }
    }
  ]
}
```

- **Coordinate Reference System**: WGS84 (`EPSG:4326`), `[longitude, latitude]` order.
- **Polygon Input Validation**: `POST /api/v1/spatial/intersections` accepts a GeoJSON `Polygon` string (`<= 32768` bytes, `<= 500` vertices), verified via `ST_IsValid` in PostGIS.
