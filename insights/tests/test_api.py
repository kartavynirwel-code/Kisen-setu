import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings, load_settings
from app.main import create_app

from .helpers import digest

TOKEN = "t" * 40
AUTH = {"X-Service-Token": TOKEN}
CONTRACTS = Path(__file__).resolve().parent.parent / "contracts"


@pytest.fixture
def client():
    return TestClient(create_app(Settings(token=TOKEN, max_rows=50, max_claims=50)))


def screen_row(n=1, **extra):
    base = {
        "rowNo": n,
        "farmerKey": digest(f"f{n}"),
        "mobileHash": digest(f"m{n}"),
        "bankAccountHash": digest(f"b{n}"),
        "landHash": digest(f"l{n}"),
        "ifsc": "SBIN0001234",
        "claimType": "IS",
        "financialYear": "2025-2026",
        "loanAmount": 100000,
        "claimAmount": 3000,
        "areaHectares": 2.0,
        "village": "Mhow",
        "district": "Indore",
    }
    base.update(extra)
    return base


def test_health_is_open(client):
    assert client.get("/health").json() == {"status": "UP"}


@pytest.mark.parametrize(
    "headers", [{}, {"X-Service-Token": "wrong"}, {"X-Service-Token": ""}, {"X-Service-Token": TOKEN + "x"}]
)
def test_data_endpoints_require_the_service_token(client, headers):
    assert client.post("/v1/screen", json={"rows": []}, headers=headers).status_code == 401
    assert client.post("/v1/analytics", json={"claims": []}, headers=headers).status_code == 401


def test_docs_and_openapi_are_not_exposed(client):
    assert client.get("/docs").status_code == 404 and client.get("/openapi.json").status_code == 404


def test_screen_returns_camel_case(client):
    shared = digest("p")
    rows = [screen_row(n, mobileHash=shared) for n in range(1, 4)]
    body = client.post("/v1/screen", json={"rows": rows}, headers=AUTH).json()
    assert body["rowsScreened"] == 3 and body["truncated"] is False
    assert set(body["warnings"][0]) == {"rowNo", "field", "code", "message", "suggestion"}
    assert body["warnings"][0]["code"] == "SHARED_MOBILE"


def test_personal_data_cannot_be_sent(client):
    # an unexpected field is refused, and the value is not echoed back in the error
    response = client.post("/v1/screen", json={"rows": [screen_row(aadhaar="234123412346")]}, headers=AUTH)
    assert response.status_code == 422 and "234123412346" not in response.text
    # a plain phone number where a digest is required is refused as well
    response = client.post("/v1/screen", json={"rows": [screen_row(mobileHash="9876543210")]}, headers=AUTH)
    assert response.status_code == 422 and "9876543210" not in response.text


def test_validation_errors_report_the_field_only(client):
    body = client.post("/v1/screen", json={"rows": [screen_row(rowNo=0)]}, headers=AUTH).json()
    assert body["detail"] == "Invalid request" and "input" not in json.dumps(body)
    assert any("rowNo" in e["field"] for e in body["errors"])


def test_too_many_rows_and_too_many_claims(client):
    rows = [screen_row(n) for n in range(1, 52)]
    assert client.post("/v1/screen", json={"rows": rows}, headers=AUTH).status_code == 413
    claim = {
        "claimType": "IS",
        "financialYear": "2025-2026",
        "status": "PENDING",
        "loanAmount": 1,
        "claimAmount": 1,
        "createdAt": "2026-11-01T10:00:00",
        "updatedAt": "2026-11-01T10:00:00",
    }
    assert client.post("/v1/analytics", json={"claims": [claim] * 51}, headers=AUTH).status_code == 413


def test_oversized_body_is_refused_before_parsing():
    small = TestClient(create_app(Settings(token=TOKEN, max_body_bytes=100)))
    headers = {**AUTH, "Content-Type": "application/json"}
    assert small.post("/v1/screen", content=b"x" * 500, headers=headers).status_code == 413


def test_analytics_round_trip_with_java_style_timestamps(client):
    claim = {
        "claimType": "IS",
        "financialYear": "2025-2026",
        "status": "APPROVED",
        "loanAmount": 100000.0,
        "claimAmount": 4000.0,
        "createdAt": "2026-11-01T10:00:00.123456",
        "updatedAt": "2026-11-05T10:00:00.123456",
    }
    payload = {"claims": [claim], "errorCounts": [{"code": "MOBILE_FORMAT", "count": 3}], "asOf": "2026-11-30T00:00:00"}
    body = client.post("/v1/analytics", json=payload, headers=AUTH).json()
    assert body["totals"]["approved"] == 1 and body["totals"]["avgDaysToDecision"] == 4.0
    assert body["topErrors"] == [{"code": "MOBILE_FORMAT", "count": 3}]


def test_weak_or_missing_token_stops_start_up():
    with pytest.raises(RuntimeError):
        load_settings({})
    with pytest.raises(RuntimeError):
        load_settings({"INSIGHTS_TOKEN": "short"})
    assert load_settings({"INSIGHTS_TOKEN": "x" * 32}).max_rows == 5000


@pytest.mark.parametrize("name", ["screen", "analytics"])
def test_golden_contract_files(client, name):
    """The same files are loaded by the Java tests, so both sides agree on the JSON."""
    request = json.loads((CONTRACTS / f"{name}-request.json").read_text())
    expected = json.loads((CONTRACTS / f"{name}-response.json").read_text())
    assert client.post(f"/v1/{name}", json=request, headers=AUTH).json() == expected
