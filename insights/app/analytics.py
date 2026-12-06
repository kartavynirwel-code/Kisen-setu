"""Portfolio analytics over saved claims. Pure functions: data in, numbers out."""

from datetime import datetime

import pandas as pd

from .models import AnalyticsClaim, ErrorCount

AGEING_BUCKETS = [("0-7 days", 0, 7), ("8-30 days", 8, 30), ("31-90 days", 31, 90), ("Over 90 days", 91, None)]
STATUSES = ("PENDING", "APPROVED", "REJECTED")
COLUMN_ALIAS = {"financial_year": "financialYear", "claim_type": "claimType"}


def _money(value: float) -> float:
    return round(float(value), 2)


def _status_counts(frame: pd.DataFrame) -> dict[str, int]:
    counts = frame["status"].value_counts()
    return {s.lower(): int(counts.get(s, 0)) for s in STATUSES}


def _grouped(df: pd.DataFrame, column: str) -> list[dict]:
    rows = []
    for key, part in df.groupby(column):
        rows.append(
            {
                COLUMN_ALIAS[column]: key,
                "claims": len(part),
                **_status_counts(part),
                "claimAmount": _money(part["claim_amount"].sum()),
            }
        )
    return rows


def compute(claims: list[AnalyticsClaim], error_counts: list[ErrorCount], as_of: datetime | None = None) -> dict:
    as_of = as_of or datetime.now()  # noqa: DTZ005 - claim timestamps are naive local time as well
    top_errors = [
        {"code": e.code, "count": e.count}
        for e in sorted(error_counts, key=lambda e: (-e.count, e.code))
        if e.count > 0
    ][:8]
    if not claims:
        return {
            "analyzedClaims": 0,
            "totals": {
                "claims": 0,
                "loanAmount": 0.0,
                "claimAmount": 0.0,
                "approved": 0,
                "pending": 0,
                "rejected": 0,
                "approvalRate": None,
                "avgDaysToDecision": None,
            },
            "amountByStatus": {"approved": 0.0, "pending": 0.0, "rejected": 0.0},
            "byFinancialYear": [],
            "byClaimType": [],
            "pendingAgeing": [{"bucket": b[0], "count": 0} for b in AGEING_BUCKETS],
            "topErrors": top_errors,
        }

    df = pd.DataFrame([c.model_dump() for c in claims])
    df["created_at"] = pd.to_datetime(df["created_at"])
    df["updated_at"] = pd.to_datetime(df["updated_at"])

    counts = _status_counts(df)
    decided_mask = df["status"].isin(["APPROVED", "REJECTED"])
    decided = counts["approved"] + counts["rejected"]
    days = ((df.loc[decided_mask, "updated_at"] - df.loc[decided_mask, "created_at"]).dt.total_seconds() / 86400).clip(
        lower=0
    )

    pending_age = (pd.Timestamp(as_of) - df.loc[df["status"] == "PENDING", "created_at"]).dt.days.clip(lower=0)
    ageing = []
    for label, low, high in AGEING_BUCKETS:
        in_bucket = (pending_age >= low) if high is None else pending_age.between(low, high)
        ageing.append({"bucket": label, "count": int(in_bucket.sum())})

    return {
        "analyzedClaims": len(df),
        "totals": {
            "claims": len(df),
            "loanAmount": _money(df["loan_amount"].sum()),
            "claimAmount": _money(df["claim_amount"].sum()),
            **counts,
            "approvalRate": round(counts["approved"] / decided, 4) if decided else None,
            "avgDaysToDecision": round(float(days.mean()), 1) if len(days) else None,
        },
        "amountByStatus": {s.lower(): _money(df.loc[df["status"] == s, "claim_amount"].sum()) for s in STATUSES},
        "byFinancialYear": sorted(_grouped(df, "financial_year"), key=lambda r: r["financialYear"], reverse=True),
        "byClaimType": sorted(_grouped(df, "claim_type"), key=lambda r: r["claimType"]),
        "pendingAgeing": ageing,
        "topErrors": top_errors,
    }
