from app.models.schemas import DisputeCase

# 30 progressive chargebacks (Days 1 -> 30) plus the flagship Hero Case ($2,400 Chase 13.1),
# AND 6 unseen holdout scenarios to measure generalization without overfitting.

HERO_DISPUTE = DisputeCase(
    dispute_id="DSP-2026-030",
    day_index=30,
    order_id="ORD-89412",
    customer_name="Rohan Mehta",
    customer_email="rohan.mehta94@gmail.com",
    amount_usd=2400.0,
    issuer_bank="chase",
    reason_code="13.1",
    reason_label="Merchandise / Services Not Received",
    claim_text=(
        "Cardholder states the $2,400.00 Apex Studio Pro Workstation never arrived at their "
        "Bengaluru address and no package was signed for."
    ),
    dispute_date="2026-12-16",
    is_hero_case=True,
)

# Ground-truth relevant event IDs per order for Precision/Recall & Entity-Link Accuracy
EXPECTED_EVIDENCE_BY_ORDER: dict[str, list[str]] = {
    "ORD-89412": ["EVT-1001", "EVT-1002", "EVT-1003", "EVT-1004"],
    "ORD-88101": ["EVT-0901", "EVT-0902"],
    "ORD-88214": ["EVT-0903", "EVT-0904", "EVT-0905"],
    "ORD-88390": ["EVT-0906", "EVT-0907"],
    "ORD-88520": ["EVT-0908", "EVT-0909", "EVT-0910"],
    "ORD-88705": ["EVT-0911", "EVT-0912"],
    "ORD-88910": ["EVT-0913", "EVT-0914", "EVT-0915"],
}


def build_progressive_disputes() -> list[DisputeCase]:
    """Generate the original 30 realistic chargebacks cycling across Chase, Amex, and Stripe."""
    templates = [
        ("ORD-88101", "Priya Kapoor", "priya.kapoor@studio9.io", 490.0, "stripe", "10.4", "Other Fraud - Card Absent",
         "Cardholder claims unauthorized $490 SaaS annual charge."),
        ("ORD-88214", "Marcus Vance", "marcus.vance@gmail.com", 820.0, "chase", "13.1", "Merchandise Not Received",
         "Cardholder reports Mechanical Dock Kit never arrived."),
        ("ORD-88390", "Elena Rostova", "elena.rostova@nordicdesign.se", 1350.0, "amex", "C08", "Goods/Services Not Received or Cancelled",
         "Cardholder claims subscription was cancelled and team never used licenses."),
        ("ORD-88520", "Daniel Kim", "daniel.k@cloudforge.dev", 1120.0, "chase", "13.1", "Merchandise Not Received",
         "Cardholder alleges Reference Monitor was never delivered."),
        ("ORD-88705", "Ananya Iyer", "ananya.iyer@fintechlabs.in", 680.0, "stripe", "10.4", "Other Fraud - Card Absent",
         "Cardholder disputes $680 API credit purchase as unrecognized."),
        ("ORD-88910", "Lucas Bernard", "lucas.bernard@atelier.fr", 1590.0, "amex", "C08", "Goods/Services Not Received",
         "Cardholder states Audio DSP unit was never delivered to studio."),
    ]

    cases: list[DisputeCase] = []
    for idx in range(1, 30):
        order_id, name, email, amt, bank, code, label, claim = templates[(idx - 1) % len(templates)]
        adjusted_amt = round(amt + ((idx % 4) * 65.0), 2)
        cases.append(
            DisputeCase(
                dispute_id=f"DSP-2026-{idx:03d}",
                day_index=idx,
                order_id=order_id,
                customer_name=name,
                customer_email=email,
                amount_usd=adjusted_amt,
                issuer_bank=bank,  # type: ignore[arg-type]
                reason_code=code,
                reason_label=label,
                claim_text=claim,
                dispute_date=f"2026-11-{(idx % 28) + 1:02d}",
                is_hero_case=False,
            )
        )
    cases.append(HERO_DISPUTE)
    return cases


def build_unseen_holdout_disputes() -> list[DisputeCase]:
    """
    6 unseen holdout scenarios (including 1 legitimately weak/missing-POD case)
    used to evaluate generalization after the 30-day learning phase.
    """
    return [
        DisputeCase(
            dispute_id="DSP-HOLD-01",
            day_index=31,
            order_id="ORD-88214",
            customer_name="Marcus Vance",
            customer_email="marcus.vance@gmail.com",
            amount_usd=885.0,
            issuer_bank="chase",
            reason_code="13.1",
            reason_label="Merchandise Not Received",
            claim_text="Buyer disputes replacement shipment claiming it never arrived.",
            dispute_date="2026-12-17",
            is_unseen_holdout=True,
        ),
        DisputeCase(
            dispute_id="DSP-HOLD-02",
            day_index=32,
            order_id="ORD-88910",
            customer_name="Lucas Bernard",
            customer_email="lucas.bernard@atelier.fr",
            amount_usd=1590.0,
            issuer_bank="amex",
            reason_code="C08",
            reason_label="Goods/Services Not Received",
            claim_text="Studio states audio unit was never received.",
            dispute_date="2026-12-17",
            is_unseen_holdout=True,
        ),
        DisputeCase(
            dispute_id="DSP-HOLD-03",
            day_index=33,
            order_id="ORD-88705",
            customer_name="Ananya Iyer",
            customer_email="ananya.iyer@fintechlabs.in",
            amount_usd=720.0,
            issuer_bank="stripe",
            reason_code="10.4",
            reason_label="Other Fraud - Card Absent",
            claim_text="Cardholder says API credit purchase was unauthorized.",
            dispute_date="2026-12-17",
            is_unseen_holdout=True,
        ),
        DisputeCase(
            dispute_id="DSP-HOLD-04",
            day_index=34,
            order_id="ORD-89412",
            customer_name="Rohan Mehta",
            customer_email="rohan.mehta94@gmail.com",
            amount_usd=2400.0,
            issuer_bank="chase",
            reason_code="13.1",
            reason_label="Merchandise Not Received",
            claim_text="Second inquiry alleging non-delivery of workstation.",
            dispute_date="2026-12-17",
            is_unseen_holdout=True,
        ),
        DisputeCase(
            dispute_id="DSP-HOLD-05",
            day_index=35,
            order_id="ORD-88390",
            customer_name="Elena Rostova",
            customer_email="elena.rostova@nordicdesign.se",
            amount_usd=1350.0,
            issuer_bank="amex",
            reason_code="C08",
            reason_label="Cancelled Subscription",
            claim_text="Cardholder insists team seats were never activated.",
            dispute_date="2026-12-17",
            is_unseen_holdout=True,
        ),
        DisputeCase(
            dispute_id="DSP-HOLD-06",
            day_index=36,
            order_id="ORD-UNKNOWN-999",
            customer_name="Nikhil Rao",
            customer_email="nikhil.rao@unknown.io",
            amount_usd=950.0,
            issuer_bank="chase",
            reason_code="13.1",
            reason_label="Merchandise Not Received",
            claim_text="Buyer reports item ORD-UNKNOWN-999 was never shipped or delivered.",
            dispute_date="2026-12-17",
            is_unseen_holdout=True,
        ),
    ]


PROGRESSIVE_DISPUTES: list[DisputeCase] = build_progressive_disputes()
UNSEEN_HOLDOUT_DISPUTES: list[DisputeCase] = build_unseen_holdout_disputes()
