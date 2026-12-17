from __future__ import annotations

import re
from datetime import datetime
from typing import Literal

from app.models.schemas import (
    ContradictionFinding,
    DisputeCase,
    EntityLinkAssessment,
    EvidenceQualityAssessment,
    ForensicInvestigation,
    RecalledMemoryItem,
    TimelineEntry,
)


def _parse_date(ts: str | None) -> datetime | None:
    if not ts:
        return None
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00"))
    except ValueError:
        return None


def build_forensic_investigation(
    dispute: DisputeCase,
    recalled: list[RecalledMemoryItem],
) -> ForensicInvestigation:
    """
    Produces structured forensic analysis from recalled Hindsight memories:
    - Provenance & source references
    - Cross-account entity resolution with confidence & benign alternative explanations
      (explicitly NEVER treating shared IP/device/address alone as proof of fraud)
    - Chronological timeline
    - Contradiction & missing-evidence detection
    - Evidence quality & explainable recommendations
    """
    joined = "\n".join(m.text for m in recalled)
    joined_lower = joined.lower()

    has_pod = any(m.source_channel == "carrier_pod" or "fedex-" in m.text.lower() or "ups-" in m.text.lower() or "dhl-" in m.text.lower() or "chrono-" in m.text.lower() for m in recalled)
    has_chat_admission = any(m.source_channel == "support_chat" or "tkt-" in m.text.lower() for m in recalled)
    has_usage_telemetry = any(
        m.source_channel == "telemetry" and any(k in m.text.lower() for k in ("session", "api", "seats", "active"))
        for m in recalled
    )
    has_auth = any(k in joined_lower for k in ("3ds", "avs", "cvv", "auto-renewal", "terms"))

    # 1. Entity resolution with explicit confidence & benign alternative explanations
    entity_links: list[EntityLinkAssessment] = []
    devices = sorted(set(re.findall(r"(dev_fp_[a-z0-9]+)", joined, re.IGNORECASE)))
    emails = [e for e in sorted(set(re.findall(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", joined))) if e.lower() != dispute.customer_email.lower()]
    ips = sorted(set(re.findall(r"\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b", joined)))

    for alt_email in emails:
        corroborated = has_pod or has_usage_telemetry or has_chat_admission
        # Shared device/IP alone is weak (~0.42); corroborated with serial/POD/admission reaches ~0.92
        confidence = 0.92 if (devices and corroborated) else (0.76 if corroborated else 0.42)
        alternatives = [
            "Shared corporate VPN, office NAT gateway, or household Wi-Fi router used by coworkers or family.",
            "Workplace mailroom or shared procurement device used to open support tickets on behalf of the buyer.",
        ]
        if not corroborated:
            alternatives.append("No direct delivery signature or post-delivery telemetry confirms the same individual.")
        entity_links.append(
            EntityLinkAssessment(
                primary_entity=dispute.customer_email,
                linked_entity=alt_email,
                link_signals=[*(devices[:2]), *(ips[:2])],
                relationship_confidence=confidence,
                corroboration_status="corroborated" if corroborated else "circumstantial_only",
                alternative_explanations=alternatives,
                source_refs=[m.id for m in recalled if alt_email in m.text or any(d in m.text for d in devices)],
            )
        )

    if not entity_links and (devices or ips):
        entity_links.append(
            EntityLinkAssessment(
                primary_entity=dispute.customer_email,
                linked_entity=devices[0] if devices else ips[0],
                link_signals=[*(devices[:1]), *(ips[:1])],
                relationship_confidence=0.78 if has_usage_telemetry else 0.40,
                corroboration_status="corroborated" if has_usage_telemetry else "circumstantial_only",
                alternative_explanations=[
                    "Shared IP or browser fingerprint alone does not prove identity—could be household/office NAT or dynamic ISP assignment."
                ],
                source_refs=[m.id for m in recalled[:2]],
            )
        )

    # 2. Chronological timeline
    order_dt = next((_parse_date(m.timestamp) for m in recalled if m.source_channel == "order"), None)
    timeline: list[TimelineEntry] = []
    for m in sorted(recalled, key=lambda x: x.timestamp or ""):
        dt = _parse_date(m.timestamp)
        delta_days = (dt - order_dt).days if (dt and order_dt) else None
        sig = {
            "order": "Checkout & authentication baseline",
            "carrier_pod": "Physical delivery & recipient signature",
            "support_chat": "Customer post-delivery communication",
            "telemetry": "Post-purchase product/session consumption",
        }.get(m.source_channel, "Historical memory event")
        timeline.append(
            TimelineEntry(
                event_id=m.id,
                timestamp=m.timestamp or "unknown",
                channel=m.source_channel,
                delta_days_from_order=delta_days,
                summary=m.text,
                forensic_significance=sig,
                provenance=f"{m.bank_id}:{m.id} ({m.retrieved_via})",
            )
        )

    # 3. Contradiction detection
    contradictions: list[ContradictionFinding] = []
    if has_pod and "not received" in dispute.claim_text.lower() or "never arrived" in dispute.claim_text.lower() or "never delivered" in dispute.claim_text.lower():
        pod_refs = [m.id for m in recalled if m.source_channel == "carrier_pod" or "pod" in m.text.lower() or "fedex-" in m.text.lower()]
        if pod_refs:
            contradictions.append(
                ContradictionFinding(
                    claim=dispute.claim_text,
                    contradicting_evidence="Signed Carrier Proof-of-Delivery confirms physical handoff at billing/shipping address.",
                    severity="high",
                    source_refs=pod_refs,
                )
            )
    if has_chat_admission:
        chat_refs = [m.id for m in recalled if m.source_channel == "support_chat"]
        contradictions.append(
            ContradictionFinding(
                claim=dispute.claim_text,
                contradicting_evidence="Customer support message explicitly acknowledges possession/arrival of the item or service.",
                severity="high",
                source_refs=chat_refs,
            )
        )
    if has_usage_telemetry:
        tel_refs = [m.id for m in recalled if m.source_channel == "telemetry"]
        contradictions.append(
            ContradictionFinding(
                claim=dispute.claim_text,
                contradicting_evidence="Post-purchase product/API telemetry records continued active sessions after purchase/delivery.",
                severity="high" if dispute.issuer_bank == "stripe" else "medium",
                source_refs=tel_refs,
            )
        )

    # 4. Missing-evidence detection (honest gaps!)
    missing_evidence: list[str] = []
    if dispute.issuer_bank in ("chase", "amex") and not has_pod and dispute.reason_code in ("13.1", "C08"):
        if not has_auth:
            missing_evidence.append("Signed carrier POD or checkout terms acceptance not found in recalled events.")
    if dispute.issuer_bank == "stripe" and not has_usage_telemetry:
        missing_evidence.append("Post-purchase session/API usage log missing from telemetry bank.")
    if not has_auth and dispute.issuer_bank == "stripe":
        missing_evidence.append("AVS/CVV/3DS verification token missing from order metadata.")
    if emails and not has_chat_admission and not has_pod:
        missing_evidence.append("Alt-account link relies only on IP/device signals without direct delivery or usage corroboration.")

    # 5. Evidence quality assessment
    strengths: list[str] = []
    weaknesses: list[str] = []
    if has_pod:
        strengths.append("Verified carrier tracking & delivery signature present")
    if has_chat_admission:
        strengths.append("Direct customer support admission contradicts non-receipt claim")
    if has_usage_telemetry:
        strengths.append("Post-purchase usage telemetry demonstrates active benefit")
    if has_auth:
        strengths.append("Checkout authentication (3DS/AVS/CVV or terms) recorded")

    if not recalled:
        weaknesses.append("Zero historical events recalled from Hindsight")
    if missing_evidence:
        weaknesses.extend(missing_evidence)
    if any(el.corroboration_status == "circumstantial_only" for el in entity_links):
        weaknesses.append("At least one entity link is circumstantial (IP/device only) and requires corroboration")

    raw_score = 20 + len(strengths) * 20 - len(missing_evidence) * 12
    quality_score = max(10, min(98, raw_score))
    overall_quality: Literal["high", "medium", "low"] = (
        "high" if quality_score >= 75 else ("medium" if quality_score >= 45 else "low")
    )

    quality = EvidenceQualityAssessment(
        overall_quality=overall_quality,
        quality_score=quality_score,
        strengths=strengths,
        weaknesses=weaknesses,
    )

    # 6. Explainable recommendations
    recommendations: list[str] = []
    if overall_quality == "high" and contradictions:
        recommendations.append(
            f"Submit rebuttal dossier to {dispute.issuer_bank.upper()} ({dispute.reason_code}) citing corroborated delivery/usage contradictions."
        )
    elif missing_evidence:
        recommendations.append(
            f"Gather missing evidence before submission: {missing_evidence[0]}"
        )
    else:
        recommendations.append("Hold for Human Ops review; current evidence is insufficient for automated bank submission.")

    if dispute.amount_usd >= 1500:
        recommendations.append("High-value dispute (>= $1,500): require Human Ops approval on current evidence hash.")

    return ForensicInvestigation(
        entity_links=entity_links,
        timeline=timeline,
        contradictions=contradictions,
        missing_evidence=missing_evidence,
        evidence_quality=quality,
        recommendations=recommendations,
    )
