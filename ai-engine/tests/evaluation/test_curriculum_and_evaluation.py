import json
from pathlib import Path

from app.agents.greedy_agent import GreedyRescueAgent
from app.agents.masked_random_agent import MaskedRandomAgent
from app.agents.random_agent import RandomAgent
from app.agents.strategic_agent import StrategicHeuristicAgent
from app.curriculum.difficulty_levels import DIFFICULTY_LEVELS
from app.curriculum.scenario_sampler import ScenarioSampler
from app.environments.crisisverse_env import CrisisVerseEnv
from app.environments.environment_config import EnvironmentConfig
from app.environments.scenario_generator import (
    EVAL_SEEDS,
    SYNTHETIC_ROAD_EDGES,
    TRAIN_SEEDS,
    VALIDATION_SEEDS,
)
from app.evaluation.episode_recorder import EpisodeRecorder
from app.evaluation.episode_runner import run_baseline_tournament, run_episode
from app.simulation.routing import shortest_path_distance


def test_curriculum_levels_and_disjoint_seed_splits():
    assert set(DIFFICULTY_LEVELS.keys()) == {1, 2, 3, 4, 5}
    assert set(TRAIN_SEEDS).isdisjoint(VALIDATION_SEEDS)
    assert set(TRAIN_SEEDS).isdisjoint(EVAL_SEEDS)
    assert set(VALIDATION_SEEDS).isdisjoint(EVAL_SEEDS)

    sampler = ScenarioSampler(sampler_seed=42)
    train_ep = sampler.sample(split="train", min_difficulty=1, max_difficulty=2)
    eval_ep = sampler.sample(split="eval", min_difficulty=3, max_difficulty=5)
    assert train_ep.seed in TRAIN_SEEDS
    assert eval_ep.seed in EVAL_SEEDS


def test_episode_recorder_exports_json_and_csv(tmp_path: Path):
    env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=15))
    recorder = EpisodeRecorder(max_records=100)
    agent = StrategicHeuristicAgent()
    outcome = run_episode(
        env, agent, "operation-rising-waters", 2, EVAL_SEEDS[0], recorder=recorder
    )
    assert outcome.steps > 0
    assert len(recorder.records) == outcome.steps

    json_path = tmp_path / "ep.json"
    csv_path = tmp_path / "ep.csv"
    recorder.export_json(json_path)
    recorder.export_csv(csv_path)
    assert json_path.exists() and csv_path.exists()


def test_baseline_tournament_smoke():
    agents = [
        RandomAgent(seed=101),
        MaskedRandomAgent(seed=202),
        GreedyRescueAgent(),
        StrategicHeuristicAgent(),
    ]
    report = run_baseline_tournament(
        agents=agents,
        scenarios=("operation-rising-waters", "ember-cascade"),
        seeds=EVAL_SEEDS[:2],
        difficulty_level=2,
        max_steps=60,
    )
    assert len(report["summaries"]) == 4
    by_id = {s["agent_id"]: s for s in report["summaries"]}
    assert by_id["masked-random-v1"]["invalid_action_rate"] == 0.0
    assert by_id["strategic-heuristic-v1"]["invalid_action_rate"] == 0.0
    assert by_id["random-unmasked-v1"]["invalid_action_rate"] > 0.0


def test_cross_language_parity_fixture():
    fixture_path = (
        Path(__file__).resolve().parents[1] / "fixtures" / "cross_language_parity_fixture.json"
    )
    fixture = json.loads(fixture_path.read_text(encoding="utf-8"))

    ok, dist, _ = shortest_path_distance(
        fixture["roadGraph"]["numNodes"], SYNTHETIC_ROAD_EDGES, set(), 0, 3
    )
    assert ok is True
    assert dist == fixture["roadGraph"]["shortestPath0To3Distance"]

    _, dist_blocked, _ = shortest_path_distance(
        fixture["roadGraph"]["numNodes"], SYNTHETIC_ROAD_EDGES, {(0, 1)}, 0, 3
    )
    assert dist_blocked == fixture["roadGraph"]["shortestPath0To3Blocked01Distance"]

    env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=40))
    _, info = env.reset(
        seed=fixture["seed"],
        options={
            "scenario_id": fixture["scenarioId"],
            "difficulty_level": fixture["difficultyLevel"],
        },
    )
    assert env._state is not None
    assert len(env._state.vehicles) == fixture["expectedInitialInvariants"]["vehicleCount"]
    assert len(env._state.facilities) == fixture["expectedInitialInvariants"]["facilityCount"]
    assert (
        sum(f.max_capacity for f in env._state.facilities)
        == fixture["expectedInitialInvariants"]["totalFacilityCapacity"]
    )
    assert info["rescued_count"] == fixture["expectedInitialInvariants"]["initialRescued"]

    for act in fixture["actionSequence"]:
        _, _, term, trunc, info = env.step(act)
    assert info["step"] == fixture["expectedAfterWaitSteps"]["stepCount"]
    assert term is fixture["expectedAfterWaitSteps"]["terminated"]
    assert trunc is fixture["expectedAfterWaitSteps"]["truncated"]
    assert info["rescued_count"] == fixture["expectedAfterWaitSteps"]["rescuedCount"]
