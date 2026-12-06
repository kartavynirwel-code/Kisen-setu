import os
from collections.abc import Mapping
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    token: str
    max_rows: int = 5000  # rows per screening request (the upload limit in the Java API)
    max_claims: int = 20000  # claims per analytics request
    max_body_bytes: int = 8 * 1024 * 1024
    max_warnings: int = 1000


def load_settings(env: Mapping[str, str] | None = None) -> Settings:
    """Reads configuration from the environment and refuses to start with a missing or weak service token."""
    env = os.environ if env is None else env
    token = env.get("INSIGHTS_TOKEN", "")
    if len(token) < 32:
        raise RuntimeError("INSIGHTS_TOKEN must be set and at least 32 characters long")
    return Settings(
        token=token,
        max_rows=int(env.get("INSIGHTS_MAX_ROWS", 5000)),
        max_claims=int(env.get("INSIGHTS_MAX_CLAIMS", 20000)),
    )
