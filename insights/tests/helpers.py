import hashlib
from datetime import datetime, timedelta

from app.models import AnalyticsClaim, ScreenRow


def digest(text: str) -> str:
    """Stand-in for the Java side's keyed hash: any 64-char hex digest is accepted by the service."""
    return hashlib.sha256(text.encode()).hexdigest()


def row(n: int, **overrides) -> ScreenRow:
    """A row that triggers no rule: its own farmer, phone, account and land."""
    fields = dict(
        row_no=n,
        farmer_key=digest(f"farmer{n}"),
        mobile_hash=digest(f"mobile{n}"),
        bank_account_hash=digest(f"bank{n}"),
        land_hash=digest(f"land{n}"),
        ifsc="SBIN0001234",
        claim_type="IS",
        financial_year="2025-2026",
        loan_amount=100000.0,
        claim_amount=3000.0,
        area_hectares=2.0,
        village="Mhow",
        district="Indore",
    )
    fields.update(overrides)
    return ScreenRow(**fields)


def claim(
    status="PENDING",
    year="2025-2026",
    kind="IS",
    loan=100000.0,
    amount=3000.0,
    created=datetime(2026, 11, 1),
    decided_after_days=None,
) -> AnalyticsClaim:
    updated = created + timedelta(days=decided_after_days) if decided_after_days is not None else created
    return AnalyticsClaim(
        claim_type=kind,
        financial_year=year,
        status=status,
        loan_amount=loan,
        claim_amount=amount,
        created_at=created,
        updated_at=updated,
    )
