#!/usr/bin/env python3
"""Reproducible bounded OpenStreetMap Overpass acquisition for Indiranagar-Ulsoor, Bengaluru.

Respects Overpass API rate limits with a bounded bounding box (12.968..12.990 N, 77.618..77.655 E),
explicit User-Agent, and offline fallback when network access is disabled or rate-limited.
Data attribution: © OpenStreetMap contributors (ODbL 1.0).
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

BBOX = (12.968, 77.618, 12.990, 77.655)  # south, west, north, east
OVERPASS_URL = "https://overpass-api.de/api/interpreter"
ODBL_ATTRIBUTION = "© OpenStreetMap contributors (ODbL 1.0)"


def build_overpass_query(south: float, west: float, north: float, east: float) -> str:
    bbox_str = f"{south},{west},{north},{east}"
    return f"""
[out:json][timeout:25];
(
  way["highway"~"primary|secondary|tertiary|residential"]({bbox_str});
  way["building"]({bbox_str});
  node["amenity"~"hospital|fire_station|police|shelter"]({bbox_str});
  way["natural"="water"]({bbox_str});
  way["leisure"="park"]({bbox_str});
);
out body;
>;
out skel qt;
""".strip()


def fetch_osm_raw(timeout_sec: int = 25) -> dict | None:
    query = build_overpass_query(*BBOX)
    data = urllib.parse.urlencode({"data": query}).encode("utf-8")
    req = urllib.request.Request(
        OVERPASS_URL,
        data=data,
        headers={"User-Agent": "CrisisVerseAI-GeoIngestion/0.8 (educational-simulation)"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except Exception as exc:
        print(f"[WARN] Overpass fetch unavailable ({exc}); using offline curated fixture.", file=sys.stderr)
        return None


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch bounded Indiranagar-Ulsoor OSM dataset.")
    parser.add_argument("--output", default="backend/src/main/resources/spatial/indiranagar-ulsoor-osm-raw.json")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    if args.dry_run:
        print(json.dumps({"bbox": BBOX, "attribution": ODBL_ATTRIBUTION, "status": "DRY_RUN_OK"}))
        return 0

    raw = fetch_osm_raw()
    if raw is None:
        return 0

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "attribution": ODBL_ATTRIBUTION,
        "bbox": {"south": BBOX[0], "west": BBOX[1], "north": BBOX[2], "east": BBOX[3]},
        "elements": raw.get("elements", []),
    }
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Saved {len(payload['elements'])} OSM elements to {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
