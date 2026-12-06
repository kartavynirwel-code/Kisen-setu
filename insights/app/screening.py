"""Pattern screening of one uploaded file. Everything here is a *warning*: a prompt for a person to look, never a
reason to reject a row. Rules work only on digests and amounts."""

import math

import pandas as pd

from .models import ScreenRow, Warning

MIN_GROUP = 10  # outlier rules need at least this many comparable rows
Z_LIMIT = 3.5  # modified z-score above which a value counts as an outlier (Iglewicz and Hoaglin)


def _modified_z(values: pd.Series) -> pd.Series | None:
    """Robust z-score based on the median and MAD. None when MAD is 0 (more than half the values are equal)."""
    median = values.median()
    mad = (values - median).abs().median()
    if mad == 0:
        return None
    return 0.6745 * (values - median) / mad


def _outliers(values: pd.Series) -> pd.Series:
    """Boolean mask of outliers. With MAD 0, anything far from the shared value counts."""
    z = _modified_z(values)
    if z is not None:
        return z.abs() > Z_LIMIT
    median = values.median()
    return (values - median).abs() > max(0.5 * abs(median), 1e-9)


def _shared(
    df: pd.DataFrame, column: str, min_farmers: int, code: str, field: str, what: str, advice: str
) -> list[Warning]:
    present = df[df[column] != ""]
    farmers = present.groupby(column)["farmer_key"].nunique()
    flagged = farmers[farmers >= min_farmers]
    out = []
    for _, row in present[present[column].isin(flagged.index)].iterrows():
        n = int(flagged[row[column]])
        out.append(
            Warning(
                row_no=int(row["row_no"]),
                field=field,
                code=code,
                message=f"This {what} appears for {n} different farmers in this file",
                suggestion=advice,
            )
        )
    return out


def _claim_ratio(df: pd.DataFrame) -> list[Warning]:
    usable = df[(df["loan_amount"] > 0) & df["claim_amount"].notna()].copy()
    usable["ratio"] = usable["claim_amount"] / usable["loan_amount"]
    out = []
    for _, group in usable.groupby(["claim_type", "financial_year"]):
        if len(group) < MIN_GROUP:
            continue
        median = group["ratio"].median()
        for _, row in group[_outliers(group["ratio"])].iterrows():
            out.append(
                Warning(
                    row_no=int(row["row_no"]),
                    field="claim_amount",
                    code="CLAIM_RATIO_OUTLIER",
                    message=f"Claim is {row['ratio']:.1%} of the loan; most {row['claim_type']} claims for "
                    f"{row['financial_year']} in this file are about {median:.1%}",
                    suggestion="Check the claim and loan amounts against the loan account",
                )
            )
    return out


def _loan_per_hectare(df: pd.DataFrame) -> list[Warning]:
    usable = df[(df["loan_amount"] > 0) & (df["area_hectares"] > 0)].copy()
    if len(usable) < MIN_GROUP:
        return []
    usable["per_ha"] = usable["loan_amount"] / usable["area_hectares"]
    logs = usable["per_ha"].map(math.log)  # loan per hectare is heavy-tailed, so compare on a log scale
    typical = math.exp(logs.median())
    out = []
    for index in usable[_outliers(logs)].index:
        row = usable.loc[index]
        out.append(
            Warning(
                row_no=int(row["row_no"]),
                field="loan_amount",
                code="LOAN_PER_HECTARE_OUTLIER",
                message=f"Loan is about Rs {row['per_ha']:,.0f} per hectare; the typical figure in this file is "
                f"about Rs {typical:,.0f}",
                suggestion="Check the land area and the loan amount",
            )
        )
    return out


def screen(rows: list[ScreenRow], max_warnings: int = 1000) -> tuple[list[Warning], bool]:
    """Returns (warnings sorted by row, truncated)."""
    if not rows:
        return [], False
    df = pd.DataFrame([r.model_dump() for r in rows])
    warnings: list[Warning] = []
    warnings += _shared(
        df,
        "mobile_hash",
        3,
        "SHARED_MOBILE",
        "mobile",
        "mobile number",
        "One phone number should not belong to many farmers; check for typing errors",
    )
    warnings += _shared(
        df,
        "bank_account_hash",
        2,
        "SHARED_BANK_ACCOUNT",
        "bank_account_no",
        "bank account",
        "Subsidy would be paid into one account for different farmers; verify each account",
    )
    warnings += _shared(
        df,
        "land_hash",
        2,
        "SHARED_LAND_RECORD",
        "land_record_id",
        "land record",
        "Fine for co-owners; otherwise check which farmer the land really belongs to",
    )
    warnings += _claim_ratio(df)
    warnings += _loan_per_hectare(df)
    warnings.sort(key=lambda w: (w.row_no, w.code))
    return warnings[:max_warnings], len(warnings) > max_warnings
