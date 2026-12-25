import logging
import time
import uuid

from fastapi import FastAPI, Request, Response

from app.api.routes import router
from app.core.config import settings
from app.core.logging import configure_logging, correlation_id_var

configure_logging(settings.log_level)
logger = logging.getLogger("crisisverse.ai")

app = FastAPI(
    title="CrisisVerse AI Engine",
    version=settings.service_version,
    description=(
        "Deterministic heuristic baseline & PyTorch CPU-ready inference gateway (Phase 7A)."
    ),
)


@app.middleware("http")
async def correlation_id_middleware(request: Request, call_next) -> Response:
    cid = request.headers.get("X-Correlation-Id") or str(uuid.uuid4())
    token = correlation_id_var.set(cid)
    t0 = time.perf_counter()
    try:
        response = await call_next(request)
        duration_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        response.headers["X-Correlation-Id"] = cid
        logger.info(
            "method=%s path=%s status=%s durationMs=%.2f",
            request.method,
            request.url.path,
            response.status_code,
            duration_ms,
        )
        return response
    finally:
        correlation_id_var.reset(token)


app.include_router(router)
