import hmac

from fastapi import Header, HTTPException, Request


def require_service_token(request: Request, x_service_token: str | None = Header(default=None)) -> None:
    """Service-to-service authentication: the Spring API sends the shared token in X-Service-Token."""
    expected: str = request.app.state.settings.token
    provided = x_service_token or ""
    # constant-time comparison so the token cannot be guessed from response timing
    if not hmac.compare_digest(provided.encode("utf-8"), expected.encode("utf-8")):
        raise HTTPException(status_code=401, detail="Missing or invalid service token")
