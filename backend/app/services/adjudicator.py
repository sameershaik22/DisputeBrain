from app.models.schemas import BankVerdict, DisputeCase, EvidenceDossier


def adjudicate_dispute(dispute: DisputeCase, dossier: EvidenceDossier) -> BankVerdict:
    """
    Deterministic Bank Rules Simulator.
    Evaluates an EvidenceDossier against realistic issuer-specific chargeback criteria
    for Chase (13.1), Amex (C08), and Stripe/Visa (10.4).
    """
    full_text = (
        dossier.executive_summary
        + "\n"
        + "\n".join(f"{s.get('title', '')} {s.get('content', '')}" for s in dossier.evidence_sections)
        + "\n"
        + "\n".join(dossier.cited_clues)
        + "\n"
        + "\n".join(dossier.applied_directives)
    ).lower()

    lead_text = (
        dossier.executive_summary
        + " "
        + (dossier.evidence_sections[0].get("content", "") if dossier.evidence_sections else "")
    ).lower()

    passed: list[str] = []
    failed: list[str] = []

    if dispute.issuer_bank == "chase":
        # Check 1: Carrier POD + tracking
        if any(tok in full_text for tok in ("fedex-", "ups-", "dhl-", "signed by", "pod")):
            passed.append("Carrier Proof-of-Delivery & signature verified")
        else:
            failed.append("Missing signed carrier Proof-of-Delivery (POD) tracking record")

        # Check 2: Cross-account / device / support contradiction
        if any(tok in full_text for tok in ("dev_fp_", "tkt-", "arrived", "received", "companion-app", "alt email", "sn-apex", "scuffed")):
            passed.append("Cross-channel device/support contradiction linked")
        else:
            failed.append("No cross-account device fingerprint or customer delivery admission found")

        # Check 3: Chase Lead-Summary formatting rule (learned via Directive/Mental Model)
        if ("pod" in lead_text or "fedex" in lead_text or "ups" in lead_text or "dhl" in lead_text) and (
            "dev_fp_" in lead_text or "ip" in lead_text or "103.21" in lead_text or "172.58" in lead_text or "24.18" in lead_text or "sn-" in lead_text or "indiranagar" in lead_text
        ):
            passed.append("Chase Rule: POD & device/IP link placed in executive lead")
        else:
            failed.append("Chase 13.1 Auto-Reject: Lead summary lacks upfront POD + device/IP link")

    elif dispute.issuer_bank == "amex":
        # Check 1: Delivery or checkout acceptance proof
        if any(tok in full_text for tok in ("chrono-", "signed by", "auto-renewal", "terms", "pod")):
            passed.append("Amex delivery signature / checkout terms verified")
        else:
            failed.append("Missing Amex delivery confirmation or checkout acceptance proof")

        # Check 2: Usage or support admission
        if any(tok in full_text for tok in ("team seats", "42 hours", "registered cleanly", "tkt-", "dev_fp_")):
            passed.append("Post-purchase usage or support ticket contradiction proven")
        else:
            failed.append("No post-purchase usage or support confirmation contradicting claim")

        # Check 3: Amex chronological timestamp table rule
        if "|" in full_text and "timestamp" in full_text:
            passed.append("Amex Rule: Chronological timestamped evidence table included")
        else:
            failed.append("Amex C08 Auto-Reject: Unstructured prose—requires timestamped chronology table")

    else:  # stripe (Visa 10.4)
        # Check 1: Auth + IP/Device binding
        if any(tok in full_text for tok in ("avs", "cvv", "3ds", "dev_fp_")) and "ip" in full_text:
            passed.append("Card-absent IP, device fingerprint & auth match verified")
        else:
            failed.append("Missing AVS/CVV/3DS and IP-to-device binding evidence")

        # Check 2: Digital consumption telemetry
        if any(tok in full_text for tok in ("api reports", "84,200 api calls", "sessions", "quota")):
            passed.append("Post-transaction digital consumption telemetry proven")
        else:
            failed.append("No post-transaction SaaS/API usage telemetry linked to buyer")

        # Check 3: Stripe lead summary binding rule
        if "ip" in lead_text and ("api" in lead_text or "sessions" in lead_text or "dev_fp_" in lead_text):
            passed.append("Stripe Rule: IP & usage telemetry anchored in executive header")
        else:
            failed.append("Stripe 10.4 Auto-Reject: Usage telemetry missing from executive header")

    score = int(round((len(passed) / 3) * 100))
    won = len(failed) == 0

    return BankVerdict(
        won=won,
        status="WON" if won else "LOST",
        amount_recovered_usd=dispute.amount_usd if won else 0.0,
        score=score,
        passed_checks=passed,
        rejection_reasons=failed,
    )
