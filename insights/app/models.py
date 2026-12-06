"""Request and response models. JSON uses camelCase, to match the Java records on the Spring side.

Requests forbid unknown fields and require digests where an identifier would otherwise be sent, so personal
data (Aadhaar, names, phone and account numbers) cannot reach this service even by mistake.
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

# 64 lowercase hex characters (an HMAC-SHA256 digest) or empty when the value was missing
DIGEST = r"^([0-9a-f]{64})?$"


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


# ---------- screening ----------


class ScreenRow(CamelModel):
    row_no: int = Field(ge=1)
    farmer_key: str = Field(pattern=r"^[0-9a-f]{64}$")  # digest of the KCC account number
    mobile_hash: str = Field(default="", pattern=DIGEST)
    bank_account_hash: str = Field(default="", pattern=DIGEST)
    land_hash: str = Field(default="", pattern=DIGEST)  # digest of district + land record id
    ifsc: str = Field(default="", max_length=11)
    claim_type: str = Field(default="", max_length=10)
    financial_year: str = Field(default="", max_length=9)
    loan_amount: float | None = Field(default=None, ge=0)
    claim_amount: float | None = Field(default=None, ge=0)
    area_hectares: float | None = Field(default=None, ge=0)
    village: str | None = Field(default=None, max_length=100)
    district: str | None = Field(default=None, max_length=100)


class ScreenRequest(CamelModel):
    rows: list[ScreenRow]


class Warning(CamelModel):
    row_no: int
    field: str
    code: str
    message: str
    suggestion: str


class ScreenResponse(CamelModel):
    warnings: list[Warning]
    rows_screened: int
    truncated: bool = False


# ---------- analytics ----------


class AnalyticsClaim(CamelModel):
    claim_type: str = Field(max_length=10)
    financial_year: str = Field(max_length=9)
    status: Literal["PENDING", "APPROVED", "REJECTED"]
    loan_amount: float = Field(ge=0)
    claim_amount: float = Field(ge=0)
    created_at: datetime
    updated_at: datetime


class ErrorCount(CamelModel):
    code: str = Field(max_length=50)
    count: int = Field(ge=0)


class AnalyticsRequest(CamelModel):
    claims: list[AnalyticsClaim]
    error_counts: list[ErrorCount] = Field(default_factory=list)
    as_of: datetime | None = None
