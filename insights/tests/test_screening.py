from app.screening import screen

from .helpers import digest, row


def codes(rows):
    warnings, _ = screen(rows)
    return [(w.row_no, w.code) for w in warnings]


def test_clean_file_has_no_warnings():
    assert codes([row(n) for n in range(1, 21)]) == []


def test_empty_file():
    assert screen([]) == ([], False)


def test_mobile_shared_by_three_farmers_is_flagged_but_two_is_not():
    shared = digest("one-phone")
    two = [row(1, mobile_hash=shared), row(2, mobile_hash=shared), row(3)]
    assert codes(two) == []
    three = [row(1, mobile_hash=shared), row(2, mobile_hash=shared), row(3, mobile_hash=shared), row(4)]
    assert codes(three) == [(1, "SHARED_MOBILE"), (2, "SHARED_MOBILE"), (3, "SHARED_MOBILE")]


def test_same_farmer_on_two_rows_does_not_share_with_themselves():
    farmer, phone, bank, land = digest("farmer-x"), digest("phone-x"), digest("b"), digest("l")
    rows = [
        row(1, farmer_key=farmer, mobile_hash=phone, bank_account_hash=bank, land_hash=land, claim_type="IS"),
        row(2, farmer_key=farmer, mobile_hash=phone, bank_account_hash=bank, land_hash=land, claim_type="PRI"),
        row(3),
    ]
    assert codes(rows) == []


def test_bank_account_shared_by_two_farmers_is_flagged():
    shared = digest("one-account")
    assert codes([row(1, bank_account_hash=shared), row(2, bank_account_hash=shared), row(3)]) == [
        (1, "SHARED_BANK_ACCOUNT"),
        (2, "SHARED_BANK_ACCOUNT"),
    ]


def test_land_record_claimed_by_two_farmers_is_flagged():
    shared = digest("Indore|MP/IND/1234")
    assert codes([row(1, land_hash=shared), row(2, land_hash=shared)]) == [
        (1, "SHARED_LAND_RECORD"),
        (2, "SHARED_LAND_RECORD"),
    ]


def test_missing_values_are_never_grouped_together():
    rows = [row(n, mobile_hash="", bank_account_hash="", land_hash="") for n in range(1, 8)]
    assert codes(rows) == []


def test_claim_ratio_outlier_is_flagged_in_a_big_enough_group():
    rows = [row(n, claim_amount=3000.0 + (n % 3) * 500) for n in range(1, 13)]  # ratios 3.0% to 4.0%
    rows.append(row(13, claim_amount=60000.0))  # 60% of the loan
    assert codes(rows) == [(13, "CLAIM_RATIO_OUTLIER")]


def test_claim_ratio_needs_ten_comparable_rows():
    rows = [row(n, claim_amount=3000.0 + (n % 3) * 500) for n in range(1, 8)] + [row(8, claim_amount=60000.0)]
    assert codes(rows) == []


def test_ratio_groups_are_per_claim_type_and_year():
    rows = [row(n, claim_amount=3000.0 + (n % 3) * 500) for n in range(1, 13)]
    rows += [row(n, claim_type="PRI", claim_amount=60000.0) for n in range(13, 23)]  # high, but normal for PRI here
    assert codes(rows) == []


def test_ratio_rule_when_most_values_are_identical():
    rows = [row(n, claim_amount=3000.0) for n in range(1, 13)] + [row(13, claim_amount=90000.0)]
    assert codes(rows) == [(13, "CLAIM_RATIO_OUTLIER")]


def test_loan_per_hectare_outlier():
    rows = [row(n, loan_amount=100000.0 + n * 2000, area_hectares=2.0 + (n % 4) * 0.25) for n in range(1, 13)]
    rows.append(row(13, loan_amount=2000000.0, claim_amount=60000.0, area_hectares=0.1))  # ratio stays normal (3%)
    assert codes(rows) == [(13, "LOAN_PER_HECTARE_OUTLIER")]


def test_rows_without_amounts_or_area_are_skipped_by_the_numeric_rules():
    rows = [row(n, loan_amount=None, claim_amount=None, area_hectares=None) for n in range(1, 15)]
    assert codes(rows) == []


def test_messages_never_contain_a_digest_or_identifier():
    shared = digest("one-phone")
    warnings, _ = screen([row(n, mobile_hash=shared) for n in range(1, 5)])
    assert warnings and all(shared not in w.message and shared not in w.suggestion for w in warnings)


def test_warning_list_is_capped_and_reports_truncation():
    shared = digest("one-phone")
    warnings, truncated = screen([row(n, mobile_hash=shared) for n in range(1, 31)], max_warnings=10)
    assert len(warnings) == 10 and truncated is True
