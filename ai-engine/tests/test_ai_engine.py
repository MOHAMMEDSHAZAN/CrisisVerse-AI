from fastapi.testclient import TestClient

from app.main import app
from app.models.torch_smoke import verify_torch_cpu_smoke

client = TestClient(app)


def _sample_observation(include_permitted: bool = True) -> dict:
    return {
        "schemaVersion": "1.0",
        "missionId": "operation-rising-waters",
        "tick": 16,
        "seed": 4201,
        "units": [
            {
                "id": "res-1",
                "unitType": "RESCUE",
                "status": "IDLE",
                "x": 10.0,
                "y": 15.0,
                "fuelOrEnergy": 0.9,
            },
            {
                "id": "amb-1",
                "unitType": "AMBULANCE",
                "status": "IDLE",
                "x": 120.0,
                "y": 140.0,
                "fuelOrEnergy": 0.8,
            },
        ],
        "hazards": [
            {
                "id": "flood-1",
                "disasterType": "FLOOD",
                "severity": 0.85,
                "x": 15.0,
                "y": 20.0,
                "civiliansAtRisk": 18,
            },
            {
                "id": "flood-2",
                "disasterType": "FLOOD",
                "severity": 0.30,
                "x": 200.0,
                "y": 210.0,
                "civiliansAtRisk": 3,
            },
        ],
        "shelters": [
            {"id": "shelter-1", "availableCapacity": 45, "x": 5.0, "y": 5.0},
        ],
        "validActionMask": [
            {
                "actionId": "act-evac-1",
                "actionType": "EVACUATE",
                "unitId": "res-1",
                "targetId": "flood-1",
                "permitted": include_permitted,
            },
            {
                "actionId": "act-disp-2",
                "actionType": "DISPATCH_UNIT",
                "unitId": "amb-1",
                "targetId": "flood-2",
                "permitted": include_permitted,
            },
        ],
    }


def test_health_readiness_and_models():
    h = client.get("/api/v1/health", headers={"X-Correlation-Id": "test-cid-7a"})
    assert h.status_code == 200
    assert h.headers["x-correlation-id"] == "test-cid-7a"
    assert h.json()["status"] == "UP"

    r = client.get("/api/v1/readiness")
    assert r.status_code == 200
    assert r.json()["ready"] is True
    assert r.json()["torchCpuReady"] is True

    m = client.get("/api/v1/models")
    assert m.status_code == 200
    models = m.json()
    assert len(models) == 1
    assert models[0]["kind"] == "HEURISTIC_BASELINE"
    assert models[0]["isTrainedRl"] is False


def test_torch_cpu_smoke():
    assert verify_torch_cpu_smoke() is True


def test_observation_validation_and_masking():
    ok = client.post("/api/v1/observations/validate", json=_sample_observation(True))
    assert ok.status_code == 200
    body = ok.json()
    assert body["valid"] is True
    assert body["permittedActionCount"] == 2
    assert body["featureSummary"]["maxHazardSeverity"] == 0.85

    bad = client.post("/api/v1/observations/validate", json=_sample_observation(False))
    assert bad.status_code == 422


def test_deterministic_heuristic_recommendation():
    obs = _sample_observation(True)
    r1 = client.post("/api/v1/actions/recommend", json=obs)
    r2 = client.post("/api/v1/actions/recommend", json=obs)
    assert r1.status_code == 200
    assert r2.status_code == 200
    j1, j2 = r1.json(), r2.json()
    assert j1["recommendationType"] == "HEURISTIC_BASELINE"
    assert j1["isTrainedModel"] is False
    assert j1["actionId"] == "act-evac-1"
    assert j1["actionId"] == j2["actionId"]
    assert j1["confidence"] == j2["confidence"]
    assert "Heuristic baseline" in j1["explanation"]
