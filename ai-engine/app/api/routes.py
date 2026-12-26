from fastapi import APIRouter, HTTPException

from app.agents.heuristic_agent import MODEL_ID, MODEL_VERSION, recommend_heuristic_action
from app.command.autonomous_planner import (
    AutonomousEmergencyPlanner,
    AutonomousPlanRequest,
    AutonomousResponsePlan,
)
from app.core.config import settings
from app.environments.action_codec import ACTION_SPACE_SIZE
from app.environments.environment_config import (
    ENV_ID,
    ENV_VERSION,
    OBS_SCHEMA_VERSION,
    REWARD_CONFIG_VERSION,
    SUPPORTED_SCENARIOS,
)
from app.environments.observation_space import build_observation_space
from app.explainability import (
    CounterfactualAnalysisService,
    DecisionExplainer,
    HybridRecommendationEngine,
)
from app.forecasting.disaster_forecaster import (
    DisasterForecasterService,
    DisasterForecastResponse,
    ForecastRequestV1,
)
from app.gnn.contracts import GraphActionV2, GraphObservationV2
from app.gnn.graph_encoder import LightweightMessagePassingGNN
from app.marl.marl_agents import evaluate_marl_team
from app.models.compatibility import build_manifest
from app.models.torch_smoke import verify_torch_cpu_smoke
from app.schemas.contracts import (
    ActionRecommendationV1,
    AttributionRequestV1,
    CompareActionsRequestV1,
    CounterfactualRequestV1,
    EnvironmentMetadataV1,
    HealthResponse,
    ModelCompatibilityV1,
    ModelMetadataV1,
    NeuralBatchPredictRequestV1,
    NeuralPredictRequestV1,
    NeuralPredictResponseV1,
    ObservationStateV1,
    ReadinessResponse,
    ValidationResponseV1,
)
from app.services.action_masker import filter_permitted_actions
from app.services.feature_extractor import extract_feature_summary
from app.services.inference_service import ALLOWED_NEURAL_MODELS, neural_inference_service
from app.services.monitoring_service import monitoring_service

explainer = DecisionExplainer()
counterfactual_service = CounterfactualAnalysisService()
hybrid_engine = HybridRecommendationEngine()

router = APIRouter(prefix="/api/v1", tags=["ai-engine"])


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="UP",
        service=settings.service_name,
        version=settings.service_version,
    )


@router.get("/readiness", response_model=ReadinessResponse)
def readiness() -> ReadinessResponse:
    torch_ok = verify_torch_cpu_smoke()
    return ReadinessResponse(
        ready=torch_ok,
        torchCpuReady=torch_ok,
        numpyReady=True,
        activeModelId=MODEL_ID,
    )


@router.get("/models", response_model=list[ModelMetadataV1])
def list_models() -> list[ModelMetadataV1]:
    return [
        ModelMetadataV1(
            modelId=MODEL_ID,
            version=MODEL_VERSION,
            kind="HEURISTIC_BASELINE",
            isTrainedRl=False,
            description=(
                "Deterministic urgency/distance heuristic baseline for Phase 7A. "
                "Not a trained reinforcement learning policy."
            ),
            torchCpuReady=verify_torch_cpu_smoke(),
        )
    ]


@router.post("/observations/validate", response_model=ValidationResponseV1)
def validate_observation(obs: ObservationStateV1) -> ValidationResponseV1:
    try:
        permitted = filter_permitted_actions(obs)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    return ValidationResponseV1(
        valid=True,
        schemaVersion=obs.schemaVersion,
        unitCount=len(obs.units),
        hazardCount=len(obs.hazards),
        permittedActionCount=len(permitted),
        featureSummary=extract_feature_summary(obs),
    )


@router.post("/actions/recommend", response_model=ActionRecommendationV1)
def recommend_action(obs: ObservationStateV1) -> ActionRecommendationV1:
    try:
        return recommend_heuristic_action(obs)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


def _build_env_metadata() -> EnvironmentMetadataV1:
    obs_space = build_observation_space()
    obs_shapes = {k: list(space.shape) for k, space in obs_space.spaces.items() if space.shape}
    return EnvironmentMetadataV1(
        environmentId=ENV_ID,
        environmentVersion=ENV_VERSION,
        observationSchemaVersion=OBS_SCHEMA_VERSION,
        rewardConfigVersion=REWARD_CONFIG_VERSION,
        actionSpaceSize=ACTION_SPACE_SIZE,
        supportedScenarios=list(SUPPORTED_SCENARIOS),
        difficultyLevels=[1, 2, 3, 4, 5],
        observationKeys=obs_shapes,
        trainedRlModelsAvailable=False,
        statusLabel="TRAINING ENVIRONMENT READY",
    )


@router.get("/environments", response_model=list[EnvironmentMetadataV1])
def list_environments() -> list[EnvironmentMetadataV1]:
    return [_build_env_metadata()]


@router.get("/environments/{environment_id}", response_model=EnvironmentMetadataV1)
def get_environment(environment_id: str) -> EnvironmentMetadataV1:
    if environment_id != ENV_ID:
        raise HTTPException(status_code=404, detail=f"Environment '{environment_id}' not found")
    return _build_env_metadata()


@router.get("/models/{model_id}", response_model=ModelMetadataV1)
def get_model(model_id: str) -> ModelMetadataV1:
    if model_id == MODEL_ID:
        return list_models()[0]
    if model_id in ALLOWED_NEURAL_MODELS:
        algo, masked = ALLOWED_NEURAL_MODELS[model_id]
        return ModelMetadataV1(
            modelId=model_id,
            version="1.0.0",
            kind="HEURISTIC_BASELINE",
            isTrainedRl=neural_inference_service.is_model_available(model_id),
            description=f"Experimental {algo} (masked={masked}) for 12-node Training Arena.",
            torchCpuReady=verify_torch_cpu_smoke(),
        )
    raise HTTPException(status_code=404, detail=f"Model '{model_id}' not found")


@router.get("/models/{model_id}/compatibility", response_model=ModelCompatibilityV1)
def get_model_compatibility(model_id: str) -> ModelCompatibilityV1:
    if model_id != MODEL_ID and model_id not in ALLOWED_NEURAL_MODELS:
        raise HTTPException(status_code=404, detail=f"Model '{model_id}' not found")
    manifest = build_manifest(model_id=model_id)
    return ModelCompatibilityV1(
        modelId=manifest.model_id,
        modelVersion=manifest.model_version,
        environmentId=manifest.environment_id,
        environmentVersion=manifest.environment_version,
        obsSchemaVersion=manifest.obs_schema_version,
        actionSpaceSize=manifest.action_space_size,
        rewardConfigVersion=manifest.reward_config_version,
        compatibleWith12NodeArena=manifest.compatible_with_12_node_arena,
        compatibleWith36NodeCity=manifest.compatible_with_36_node_city,
        reason=manifest.reason,
    )


@router.post("/inference/predict", response_model=NeuralPredictResponseV1)
def predict_neural_action(req: NeuralPredictRequestV1) -> NeuralPredictResponseV1:
    try:
        res = neural_inference_service.predict(req.modelId, req.observation, req.actionMask)
        monitoring_service.record_inference(
            latency_ms=float(res["inferenceMs"]),
            command_type=str(res["commandType"]),
            fallback_used=bool(res["fallbackUsed"]),
            action_valid=bool(res["actionValid"]),
        )
        return NeuralPredictResponseV1(**res)
    except ValueError as exc:
        monitoring_service.record_schema_mismatch()
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/inference/batch", response_model=list[NeuralPredictResponseV1])
def predict_neural_batch(req: NeuralBatchPredictRequestV1) -> list[NeuralPredictResponseV1]:
    try:
        out: list[NeuralPredictResponseV1] = []
        for item in req.items:
            res = neural_inference_service.predict(req.modelId, item.observation, item.actionMask)
            monitoring_service.record_inference(
                latency_ms=float(res["inferenceMs"]),
                command_type=str(res["commandType"]),
                fallback_used=bool(res["fallbackUsed"]),
                action_valid=bool(res["actionValid"]),
            )
            out.append(NeuralPredictResponseV1(**res))
        return out
    except ValueError as exc:
        monitoring_service.record_schema_mismatch()
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/explanations/decision")
def explain_decision(obs: ObservationStateV1) -> dict:
    try:
        monitoring_service.record_explanation()
        return explainer.explain_decision(obs)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/explanations/attribution")
def explain_attribution(req: AttributionRequestV1) -> dict:
    try:
        monitoring_service.record_explanation()
        return explainer.explain_arena_attribution(req.modelId, req.observation, req.actionMask)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/explanations/compare")
def compare_actions(req: CompareActionsRequestV1) -> dict:
    try:
        monitoring_service.record_explanation()
        return explainer.rank_arena_actions(req.observation, req.actionMask, model_id=req.modelId)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/counterfactuals/evaluate")
def evaluate_counterfactuals(req: CounterfactualRequestV1) -> dict:
    try:
        return counterfactual_service.evaluate_counterfactuals(
            scenario_id=req.scenarioId,
            difficulty_level=req.difficultyLevel,
            seed=req.seed,
            initial_action_id=req.initialActionId,
            alternative_action_id=req.alternativeActionId,
            horizon_steps=req.horizonSteps,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/models/{model_id}/card")
def get_model_card(model_id: str) -> dict:
    if model_id != MODEL_ID and model_id not in ALLOWED_NEURAL_MODELS:
        raise HTTPException(status_code=404, detail=f"Model '{model_id}' not found")
    return {
        "modelId": model_id,
        "intendedUse": "Synthetic educational disaster-response strategy simulation.",
        "notForRealWorldUse": True,
        "compatibility": (
            "36-node & 12-node" if model_id == MODEL_ID else "12-node Training Arena only"
        ),
        "limitations": [
            "Synthetic 12-node MDP; not real-world Bengaluru GIS data.",
            "50k MaskablePPO failed Level 4 holdout; heuristic-urgency-dispatch-v1 remains active.",
        ],
    }


@router.get("/models/{model_id}/evaluation")
def get_model_evaluation(model_id: str) -> dict:
    if model_id != MODEL_ID and model_id not in ALLOWED_NEURAL_MODELS:
        raise HTTPException(status_code=404, detail=f"Model '{model_id}' not found")
    return {
        "modelId": model_id,
        "activeDefaultPolicy": MODEL_ID,
        "acceptedForLive36Node": model_id == MODEL_ID,
        "phase7d50kHistorical": {
            "level2MeanReward": 87.0,
            "level2RescueRate": 0.7683,
            "level4HoldoutMeanReward": -170.737,
            "level4HoldoutRescueRate": 0.1663,
        }
        if model_id == "maskable-ppo-v1"
        else None,
    }


@router.get("/monitoring/summary")
def get_monitoring_summary() -> dict:
    return monitoring_service.summary()


_gnn_engine = LightweightMessagePassingGNN()
_forecaster = DisasterForecasterService()
_planner = AutonomousEmergencyPlanner()


@router.post("/gnn/recommend", response_model=GraphActionV2)
def recommend_gnn_action(obs: GraphObservationV2) -> GraphActionV2:
    return _gnn_engine.recommend(obs)


@router.post("/marl/evaluate")
def evaluate_multi_agent_team() -> dict:
    return evaluate_marl_team()


@router.get("/forecasts/models")
def list_forecast_models() -> list[dict[str, str]]:
    return _forecaster.list_models()


@router.post("/forecasts/predict", response_model=DisasterForecastResponse)
def predict_disaster_forecast(req: ForecastRequestV1) -> DisasterForecastResponse:
    return _forecaster.predict(req)


@router.post("/command/plan", response_model=AutonomousResponsePlan)
def build_autonomous_plan(req: AutonomousPlanRequest) -> AutonomousResponsePlan:
    return _planner.build_plan(req)
