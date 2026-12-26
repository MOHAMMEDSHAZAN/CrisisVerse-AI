from fastapi.testclient import TestClient

from app.main import app
from app.marl.multi_agent_env import MultiAgentCrisisEnv

client = TestClient(app)


def _make_graph_obs(num_nodes: int, reverse_nodes: bool = False) -> dict:
    nodes = [
        {
            "nodeId": f"n-{i}",
            "normX": round((i / max(1, num_nodes - 1)) * 2 - 1, 3),
            "normY": round(((i % 5) / 4.0) * 2 - 1, 3),
            "intersectionType": "MAJOR_JUNCTION" if i % 4 == 0 else "LOCAL",
            "syntheticPopulation": 20 + i,
            "rescueTaskCount": 1 if i == num_nodes - 1 else 0,
            "hazardExposure": 0.8 if i == num_nodes - 1 else 0.1,
            "facilityAvailable": i == 0,
            "vehiclePresent": i == 0,
        }
        for i in range(num_nodes)
    ]
    if reverse_nodes:
        nodes = list(reversed(nodes))
    edges = [
        {
            "edgeId": f"e-{i}",
            "fromNodeId": f"n-{i}",
            "toNodeId": f"n-{i + 1}",
            "distanceMeters": 120.0,
            "travelCost": 140.0,
            "roadClass": "ARTERIAL",
            "bidirectional": True,
            "closed": False,
            "hazardSeverity": 0.1,
        }
        for i in range(num_nodes - 1)
    ]
    return {
        "schemaVersion": "2.0",
        "datasetId": f"graph-{num_nodes}",
        "graphVersion": "v1",
        "tick": 3,
        "nodes": nodes,
        "edges": edges,
        "candidateActions": [
            {
                "actionId": "act-1",
                "vehicleId": "veh-1",
                "vehicleNodeId": "n-0",
                "taskId": "task-1",
                "targetNodeId": f"n-{num_nodes - 1}",
                "actionType": "DISPATCH_UNIT",
                "urgency": 0.9,
                "typeMatch": True,
                "permitted": True,
            },
            {
                "actionId": "act-wait",
                "vehicleId": "veh-1",
                "vehicleNodeId": "n-0",
                "taskId": "task-none",
                "targetNodeId": "n-0",
                "actionType": "WAIT",
                "urgency": 0.1,
                "typeMatch": False,
                "permitted": True,
            },
        ],
    }


def test_gnn_supports_variable_graph_sizes_and_node_permutation_invariance():
    for size in (12, 36, 42):
        res = client.post("/api/v1/gnn/recommend", json=_make_graph_obs(size))
        assert res.status_code == 200
        body = res.json()
        assert body["compatibilityStatus"] == "VARIABLE_GRAPH_COMPATIBLE"
        assert body["selectedActionId"] == "act-1"

    r_fwd = client.post(
        "/api/v1/gnn/recommend", json=_make_graph_obs(42, reverse_nodes=False)
    ).json()
    r_rev = client.post(
        "/api/v1/gnn/recommend", json=_make_graph_obs(42, reverse_nodes=True)
    ).json()
    assert r_fwd["selectedActionId"] == r_rev["selectedActionId"]
    assert abs(r_fwd["score"] - r_rev["score"]) < 1e-4


def test_marl_environment_conflict_resolution_and_evaluation():
    env = MultiAgentCrisisEnv(seed=9100)
    # Two agents target the exact same task 0 -> deterministic conflict resolution
    _, _, _, info = env.step(
        {
            "AMBULANCE_AGENT": 0,
            "FIRE_RESPONSE_AGENT": 0,
            "POLICE_AGENT": 6,
            "SAR_AGENT": 6,
            "COMMAND_COORDINATOR": 6,
        }
    )
    assert info["conflictsResolved"] == 1
    assert info["resourcesRemaining"] == 90

    eval_res = client.post("/api/v1/marl/evaluate")
    assert eval_res.status_code == 200
    data = eval_res.json()
    assert data["invalidActionRate"] == 0.0
    assert data["teamRescueRate"] >= 0.8


def test_disaster_forecast_and_autonomous_command_endpoints():
    models_res = client.get("/api/v1/forecasts/models")
    assert models_res.status_code == 200
    assert len(models_res.json()) == 3

    fc_res = client.post(
        "/api/v1/forecasts/predict",
        json={
            "datasetId": "bengaluru-indiranagar-v1",
            "graphVersion": "blr-graph-v1",
            "modelId": "temporal-gru-v1",
            "horizonSteps": 4,
            "history": [
                {
                    "tick": 0,
                    "floodSeverity": 0.2,
                    "fireSpread": 0.1,
                    "roadClosureRisk": 0.15,
                    "rescueDemand": 20.0,
                },
                {
                    "tick": 1,
                    "floodSeverity": 0.3,
                    "fireSpread": 0.15,
                    "roadClosureRisk": 0.22,
                    "rescueDemand": 28.0,
                },
                {
                    "tick": 2,
                    "floodSeverity": 0.38,
                    "fireSpread": 0.18,
                    "roadClosureRisk": 0.28,
                    "rescueDemand": 34.0,
                },
            ],
        },
    )
    assert fc_res.status_code == 200
    fc = fc_res.json()
    assert len(fc["predictions"]) == 4
    assert "not a real-world emergency warning" in fc["educationalDisclaimer"]

    plan_res = client.post(
        "/api/v1/command/plan",
        json={
            "mode": "AI_ASSISTED",
            "useExperimentalGnn": True,
            "observation": _make_graph_obs(42),
        },
    )
    assert plan_res.status_code == 200
    plan = plan_res.json()
    assert len(plan["steps"]) >= 1
    assert "NO_DUPLICATE_TASK_ASSIGNMENT" in plan["constraintsChecked"]
