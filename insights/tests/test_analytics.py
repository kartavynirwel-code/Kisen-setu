from datetime import datetime, timedelta

from app.analytics import compute
from app.models import ErrorCount

from .helpers import claim

AS_OF = datetime(2026, 11, 30)


def test_empty_portfolio():
    result = compute([], [], AS_OF)
    assert result["totals"]["claims"] == 0
    assert result["totals"]["approvalRate"] is None
    assert [b["count"] for b in result["pendingAgeing"]] == [0, 0, 0, 0]


def test_totals_and_approval_rate_use_decided_claims_only():
    claims = [
        claim("APPROVED", decided_after_days=4),
        claim("APPROVED", decided_after_days=6),
        claim("REJECTED", decided_after_days=2),
        claim("PENDING"),
        claim("PENDING"),
    ]
    totals = compute(claims, [], AS_OF)["totals"]
    assert (totals["claims"], totals["approved"], totals["rejected"], totals["pending"]) == (5, 2, 1, 2)
    assert totals["approvalRate"] == round(2 / 3, 4)  # pending claims are not counted as refusals
    assert totals["avgDaysToDecision"] == 4.0  # (4 + 6 + 2) / 3
    assert totals["loanAmount"] == 500000.0 and totals["claimAmount"] == 15000.0


def test_amount_by_status():
    claims = [
        claim("APPROVED", amount=4000.0, decided_after_days=1),
        claim("REJECTED", amount=1000.0, decided_after_days=1),
        claim("PENDING", amount=2500.0),
    ]
    assert compute(claims, [], AS_OF)["amountByStatus"] == {"approved": 4000.0, "pending": 2500.0, "rejected": 1000.0}


def test_pending_ageing_buckets():
    def created(days_ago):
        return AS_OF - timedelta(days=days_ago)

    claims = [claim("PENDING", created=created(d)) for d in (0, 7, 8, 30, 31, 90, 91, 400)]
    claims.append(claim("APPROVED", created=created(200), decided_after_days=3))  # decided: not aged
    assert {b["bucket"]: b["count"] for b in compute(claims, [], AS_OF)["pendingAgeing"]} == {
        "0-7 days": 2,
        "8-30 days": 2,
        "31-90 days": 2,
        "Over 90 days": 2,
    }


def test_grouping_by_year_newest_first_and_by_type():
    claims = [
        claim(year="2024-2025"),
        claim(year="2025-2026", kind="PRI"),
        claim(year="2025-2026", kind="IS"),
        claim("APPROVED", year="2025-2026", decided_after_days=1),
    ]
    result = compute(claims, [], AS_OF)
    assert [r["financialYear"] for r in result["byFinancialYear"]] == ["2025-2026", "2024-2025"]
    assert result["byFinancialYear"][0]["claims"] == 3 and result["byFinancialYear"][0]["approved"] == 1
    assert {r["claimType"]: r["claims"] for r in result["byClaimType"]} == {"IS": 3, "PRI": 1}


def test_top_errors_sorted_capped_and_zero_counts_dropped():
    errors = [ErrorCount(code=f"E{i}", count=i) for i in range(0, 12)]
    top = compute([claim()], errors, AS_OF)["topErrors"]
    assert len(top) == 8 and top[0] == {"code": "E11", "count": 11} and all(t["count"] > 0 for t in top)


def test_decision_time_never_negative():
    odd = claim("APPROVED", created=datetime(2026, 11, 10), decided_after_days=-5)
    assert compute([odd], [], AS_OF)["totals"]["avgDaysToDecision"] == 0.0
