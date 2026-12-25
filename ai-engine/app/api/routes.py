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
from app.models.torch_smoke import verify_torch_cpu_smoke
from app.schemas.contracts import (
    ActionRecommendationV1,
    EnvironmentMetadataV1,
    HealthResponse,
    ModelMetadataV1,
    ObservationStateV1,
    ReadinessResponse,
    ValidationResponseV1,
)
from app.services.action_masker import filter_permitted_actions
from app.services.feature_extractor import extract_feature_summary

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
