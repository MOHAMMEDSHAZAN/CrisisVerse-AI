from fastapi import APIRouter, HTTPException

from app.agents.heuristic_agent import MODEL_ID, MODEL_VERSION, recommend_heuristic_action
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
from app.models.compatibility import build_manifest
from app.models.torch_smoke import verify_torch_cpu_smoke
from app.schemas.contracts import (
    ActionRecommendationV1,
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
        return NeuralPredictResponseV1(**res)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/inference/batch", response_model=list[NeuralPredictResponseV1])
def predict_neural_batch(req: NeuralBatchPredictRequestV1) -> list[NeuralPredictResponseV1]:
    try:
        return [
            NeuralPredictResponseV1(
                **neural_inference_service.predict(req.modelId, item.observation, item.actionMask)
            )
            for item in req.items
        ]
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
