from app.models.schemas import BankVerdict, DirectiveItem, DisputeCase, MentalModelSnapshot
from app.services.hindsight_service import HindsightMemoryService


_DIRECTIVE_LESSONS: list[tuple[str, str]] = [
    (
        "lead summary lacks upfront pod + device/ip link",
        "DIRECTIVE (Chase 13.1): Always lead Executive Summary with signed Carrier POD tracking ID AND device fingerprint/IP binding.",
    ),
    (
        "missing signed carrier proof-of-delivery",
        "DIRECTIVE (Chase 13.1): Query carrier_pod channel and embed tracking number + recipient signature before submitting.",
    ),
    (
        "requires timestamped chronology table",
        "DIRECTIVE (Amex C08): Format evidence using a strict Markdown chronological timestamp table linking order, POD, and usage.",
    ),
    (
        "usage telemetry missing from executive header",
        "DIRECTIVE (Stripe 10.4): Anchor buyer IP address and post-purchase API/session usage counts inside the opening paragraph.",
    ),
]


def run_postmortem(
    memory_service: HindsightMemoryService,
    dispute: DisputeCase,
    verdict: BankVerdict,
    prior_model: MentalModelSnapshot,
    tenant_id: str = "tenant_acme",
    cloud_sync: bool = True,
) -> tuple[MentalModelSnapshot, list[DirectiveItem], str]:
    """
    Closed-loop learning worker:
    Retains the WON/LOST outcome into the issuer's Hindsight bank, promotes any
    unseen rejection reason into a validated Directive, and records Mental Model history.
    """
    learned_rule: str | None = None

    if verdict.won:
        outcome_summary = (
            f"DISPUTE {dispute.dispute_id} ({dispute.issuer_bank.upper()} {dispute.reason_code}, "
            f"${dispute.amount_usd:.2f}): WON (simulated). Winning factors: {'; '.join(verdict.passed_checks)}."
        )
        updated_model_text = (
            f"{dispute.issuer_bank.upper()} Playbook (v{prior_model.version + 1}): "
            f"Verified winning formula via {dispute.dispute_id} — "
            + "; ".join(verdict.passed_checks)
            + "."
        )
        delta_summary = f"Reinforced winning pattern from {dispute.dispute_id}"
        note = (
            f"Retained WIN for {dispute.dispute_id} (+${dispute.amount_usd:,.2f}) into issuer_{dispute.issuer_bank}. "
            "Mental Model reinforced."
        )
    else:
        reasons_blob = " | ".join(verdict.rejection_reasons).lower()
        for trigger_phrase, directive_text in _DIRECTIVE_LESSONS:
            if trigger_phrase in reasons_blob:
                learned_rule = directive_text
                break

        if not learned_rule and verdict.rejection_reasons:
            learned_rule = f"DIRECTIVE ({dispute.issuer_bank.upper()}): Resolve '{verdict.rejection_reasons[0]}' in executive lead."

        outcome_summary = (
            f"DISPUTE {dispute.dispute_id} ({dispute.issuer_bank.upper()} {dispute.reason_code}, "
            f"${dispute.amount_usd:.2f}): LOST (simulated). Rejection reasons: {'; '.join(verdict.rejection_reasons)}."
        )
        updated_model_text = (
            f"{dispute.issuer_bank.upper()} Playbook (v{prior_model.version + 1}): "
            f"Updated after {dispute.dispute_id} loss. Critical pitfall identified: "
            f"{'; '.join(verdict.rejection_reasons)}. Enforcing new Directive on next case."
        )
        delta_summary = f"Loss post-mortem on {dispute.dispute_id} promoted new Directive"
        note = (
            f"Post-mortem on {dispute.dispute_id} loss promoted validated Directive to issuer_{dispute.issuer_bank} "
            "and updated the bank's Mental Model."
        )

    updated_model, directives = memory_service.record_outcome_and_evolve(
        issuer_bank=dispute.issuer_bank,
        dispute_id=dispute.dispute_id,
        outcome_summary=outcome_summary,
        new_mental_model_text=updated_model_text,
        new_directive_rule=learned_rule,
        delta_summary=delta_summary,
        tenant_id=tenant_id,
        cloud_sync=cloud_sync,
    )
    return updated_model, directives, note
