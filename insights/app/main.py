from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from . import analytics, screening
from .config import Settings, load_settings
from .models import AnalyticsRequest, ScreenRequest, ScreenResponse
from .security import require_service_token


def create_app(settings: Settings | None = None) -> FastAPI:
    """App factory. uvicorn runs it with --factory so the service token is read from the environment at start-up."""
    settings = settings or load_settings()
    app = FastAPI(title="KisanSetu insights", version="0.1.0", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.settings = settings

    @app.middleware("http")
    async def limit_body(request: Request, call_next):
        declared = request.headers.get("content-length")
        if declared and declared.isdigit() and int(declared) > settings.max_body_bytes:
            return JSONResponse(status_code=413, content={"detail": "Request body too large"})
        return await call_next(request)

    @app.exception_handler(RequestValidationError)
    async def invalid_request(request: Request, exc: RequestValidationError):
        # Report where the problem is, but never echo the submitted values back (they may be personal data).
        problems = [
            {"field": ".".join(str(p) for p in e["loc"] if p != "body"), "problem": e["msg"]} for e in exc.errors()[:20]
        ]
        return JSONResponse(status_code=422, content={"detail": "Invalid request", "errors": problems})

    @app.get("/health")
    def health() -> dict:
        return {"status": "UP"}

    @app.post("/v1/screen", response_model=ScreenResponse, dependencies=[Depends(require_service_token)])
    def screen_rows(request: ScreenRequest):
        if len(request.rows) > settings.max_rows:
            return JSONResponse(status_code=413, content={"detail": f"At most {settings.max_rows} rows per request"})
        warnings, truncated = screening.screen(request.rows, settings.max_warnings)
        return ScreenResponse(warnings=warnings, rows_screened=len(request.rows), truncated=truncated)

    @app.post("/v1/analytics", dependencies=[Depends(require_service_token)])
    def compute_analytics(request: AnalyticsRequest):
        if len(request.claims) > settings.max_claims:
            return JSONResponse(
                status_code=413, content={"detail": f"At most {settings.max_claims} claims per request"}
            )
        return analytics.compute(request.claims, request.error_counts, request.as_of)

    return app
