from __future__ import annotations

import json
import logging
from typing import Literal

import httpx
from groq import Groq
from pydantic import BaseModel

from app.config import settings
from app.models.schemas import (
    CriticAssessment,
    DisputeCase,
    EvidenceDossier,
    ForensicInvestigation,
    RecalledMemoryItem,
)

logger = logging.getLogger(__name__)


class _CriticLLMResponse(BaseModel):
    verdict: Literal["APPROVED", "REVISE_REQUIRED", "ESCALATE_HUMAN"]
    unsupported_claims: list[str]
    overclaimed_identity_links: list[str]
    alternative_explanations: list[str]
    critic_summary: str


class IndependentCriticAgent:
    """
    Independent Critic Agent that challenges the Strategist's draft dossier:
    - Flags claims in executive_summary/cited_clues not grounded in recalled memories.
    - Rejects treating shared IP/device/address alone as proof of fraud.
    - Surfaces alternative benign explanations and escalates weak cases to Human Ops.
    """

    def __init__(self) -> None:
        self._client = Groq(api_key=settings.groq_api_key, timeout=15.0) if settings.groq_api_key else None

    def review(
        self,
        dispute: DisputeCase,
        dossier: EvidenceDossier,
        recalled: list[RecalledMemoryItem],
        forensics: ForensicInvestigation,
    ) -> CriticAssessment:
        if self._client is not None:
            try:
                return self._call_groq_critic(dispute, dossier, recalled, forensics)
            except Exception as exc:
                logger.warning("Groq Critic fallback to deterministic verification: %s", exc)

        if settings.gemini_api_key:
            try:
                return self._call_gemini_native_critic(dispute, dossier, recalled, forensics)
            except Exception as exc:
                logger.warning("Gemini Critic fallback to deterministic verification: %s", exc)

        if settings.cerebras_api_key or settings.openrouter_api_key or (settings.llm_base_url and settings.llm_model):
            try:
                return self._call_compat_critic(dispute, dossier, recalled, forensics)
            except Exception as exc:
                logger.warning("Compat LLM Critic fallback to deterministic verification: %s", exc)

        return self._deterministic_review(dispute, dossier, recalled, forensics)

    def _call_gemini_native_critic(
        self,
        dispute: DisputeCase,
        dossier: EvidenceDossier,
        recalled: list[RecalledMemoryItem],
        forensics: ForensicInvestigation,
    ) -> CriticAssessment:
        configured_model = settings.gemini_model.removeprefix("models/")
        candidates = [
            *([] if configured_model in ("gemini-2.5-flash", "gemini-2.5-flash-lite") else [configured_model]),
            "gemini-3.5-flash-lite",
            "gemini-flash-latest",
        ]
        facts_text = "\n".join(f"- [{m.id}] {m.text}" for m in recalled) or "- None"
        prompt = (
            f"Dispute {dispute.dispute_id} (${dispute.amount_usd:.2f}, {dispute.issuer_bank.upper()} {dispute.reason_code}).\n"
            f"Draft Executive Summary:\n{dossier.executive_summary}\n\n"
            f"Grounded Hindsight Facts:\n{facts_text}\n\n"
            f"Missing Evidence: {forensics.missing_evidence}\n"
            "Challenge any unsupported claim, check whether shared IP/device is over-claimed as sole fraud proof, "
            "and list alternative benign explanations. Return JSON with keys: verdict (APPROVED|REVISE_REQUIRED|ESCALATE_HUMAN), "
            "unsupported_claims (list[str]), overclaimed_identity_links (list[str]), alternative_explanations (list[str]), critic_summary (str)."
        )
        last_exc: Exception | None = None
        for model in dict.fromkeys(candidates):
            try:
                r = httpx.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                    headers={"x-goog-api-key": settings.gemini_api_key},
                    json={
                        "systemInstruction": {"parts": [{"text": "You are an independent forensic Critic Agent. Be skeptical and strictly evidence-based."}]},
                        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                        "generationConfig": {"temperature": 0.0, "responseMimeType": "application/json"},
                    },
                    timeout=8.0,
                )
                r.raise_for_status()
                raw = r.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
                if raw.startswith("```"):
                    raw = raw.strip("`").removeprefix("json").strip()
                parsed = _CriticLLMResponse.model_validate(json.loads(raw))
                return CriticAssessment(
                    verdict=parsed.verdict,
                    unsupported_claims=parsed.unsupported_claims,
                    overclaimed_identity_links=parsed.overclaimed_identity_links,
                    alternative_explanations=parsed.alternative_explanations,
                    critic_summary=parsed.critic_summary,
                    execution_mode=f"gemini:{model}",
                )
            except Exception as exc:
                last_exc = exc
        raise RuntimeError(str(last_exc))

    def _call_compat_critic(
        self,
        dispute: DisputeCase,
        dossier: EvidenceDossier,
        recalled: list[RecalledMemoryItem],
        forensics: ForensicInvestigation,
    ) -> CriticAssessment:
        if settings.gemini_api_key:
            provider, url, key, model = ("gemini", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", settings.gemini_api_key, settings.gemini_model)
        elif settings.cerebras_api_key:
            provider, url, key, model = ("cerebras", "https://api.cerebras.ai/v1/chat/completions", settings.cerebras_api_key, settings.cerebras_model)
        elif settings.openrouter_api_key:
            provider, url, key, model = ("openrouter", "https://openrouter.ai/api/v1/chat/completions", settings.openrouter_api_key, settings.openrouter_model)
        else:
            provider, url, key, model = ("custom_llm", settings.llm_base_url.rstrip("/") + "/chat/completions", settings.llm_api_key or "local-key", settings.llm_model)

        facts_text = "\n".join(f"- [{m.id}] {m.text}" for m in recalled) or "- None"
        prompt = (
            f"Dispute {dispute.dispute_id} (${dispute.amount_usd:.2f}, {dispute.issuer_bank.upper()} {dispute.reason_code}).\n"
            f"Draft Executive Summary:\n{dossier.executive_summary}\n\n"
            f"Grounded Hindsight Facts:\n{facts_text}\n\n"
            f"Missing Evidence: {forensics.missing_evidence}\n"
            "Return JSON with keys: verdict (APPROVED|REVISE_REQUIRED|ESCALATE_HUMAN), unsupported_claims (list[str]), "
            "overclaimed_identity_links (list[str]), alternative_explanations (list[str]), critic_summary (str)."
        )
        r = httpx.post(
            url,
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
            json={
                "model": model,
                "temperature": 0.0,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": "You are an independent forensic Critic Agent."},
                    {"role": "user", "content": prompt},
                ],
            },
            timeout=15.0,
        )
        r.raise_for_status()
        raw = r.json()["choices"][0]["message"]["content"].strip()
        if raw.startswith("```"):
            raw = raw.strip("`").removeprefix("json").strip()
        parsed = _CriticLLMResponse.model_validate(json.loads(raw))
        return CriticAssessment(
            verdict=parsed.verdict,
            unsupported_claims=parsed.unsupported_claims,
            overclaimed_identity_links=parsed.overclaimed_identity_links,
            alternative_explanations=parsed.alternative_explanations,
            critic_summary=parsed.critic_summary,
            execution_mode=f"{provider}:{model}",
        )

    def _call_groq_critic(
        self,
        dispute: DisputeCase,
        dossier: EvidenceDossier,
        recalled: list[RecalledMemoryItem],
        forensics: ForensicInvestigation,
    ) -> CriticAssessment:
        assert self._client is not None
        facts_text = "\n".join(f"- [{m.id}] {m.text}" for m in recalled) or "- None"
        prompt = (
            f"Dispute {dispute.dispute_id} (${dispute.amount_usd:.2f}, {dispute.issuer_bank.upper()} {dispute.reason_code}).\n"
            f"Draft Executive Summary:\n{dossier.executive_summary}\n\n"
            f"Grounded Hindsight Facts:\n{facts_text}\n\n"
            f"Missing Evidence Detected: {forensics.missing_evidence}\n"
            f"Entity Links: {[el.model_dump() for el in forensics.entity_links]}\n\n"
            "Challenge any unsupported claim, check whether shared IP/device is over-claimed as sole fraud proof, "
            "and list alternative benign explanations. Return JSON with keys: verdict (APPROVED|REVISE_REQUIRED|ESCALATE_HUMAN), "
            "unsupported_claims (list[str]), overclaimed_identity_links (list[str]), alternative_explanations (list[str]), critic_summary (str)."
        )
        last_exc: Exception | None = None
        for model_name in dict.fromkeys([settings.groq_fast_model, "openai/gpt-oss-20b", settings.groq_reasoning_model]):
            try:
                resp = self._client.chat.completions.create(
                    model=model_name,
                    temperature=0.0,
                    response_format={"type": "json_object"},
                    messages=[
                        {"role": "system", "content": "You are an independent forensic Critic Agent. Be skeptical and strictly evidence-based."},
                        {"role": "user", "content": prompt},
                    ],
                )
                parsed = _CriticLLMResponse.model_validate(json.loads(resp.choices[0].message.content or "{}"))
                return CriticAssessment(
                    verdict=parsed.verdict,
                    unsupported_claims=parsed.unsupported_claims,
                    overclaimed_identity_links=parsed.overclaimed_identity_links,
                    alternative_explanations=parsed.alternative_explanations,
                    critic_summary=parsed.critic_summary,
                    execution_mode=f"groq:{model_name}",
                )
            except Exception as exc:
                last_exc = exc
        raise RuntimeError(str(last_exc))

    def _deterministic_review(
        self,
        dispute: DisputeCase,
        dossier: EvidenceDossier,
        recalled: list[RecalledMemoryItem],
        forensics: ForensicInvestigation,
    ) -> CriticAssessment:
        recalled_blob = " ".join(m.text.lower() for m in recalled)
        unsupported_claims: list[str] = []

        for clue in dossier.cited_clues:
            # Verify cited clue overlaps meaningfully with recalled ground-truth facts
            clue_tokens = [w for w in clue.lower().split() if len(w) > 4][:6]
            if clue_tokens and not any(tok in recalled_blob for tok in clue_tokens):
                unsupported_claims.append(f"Cited clue lacks backing in recalled Hindsight records: '{clue[:80]}'")

        overclaimed_links: list[str] = []
        alt_explanations: list[str] = []
        for link in forensics.entity_links:
            alt_explanations.extend(link.alternative_explanations)
            if link.corroboration_status == "circumstantial_only":
                overclaimed_links.append(
                    f"Link {link.primary_entity} <-> {link.linked_entity} relies only on device/IP ({', '.join(link.link_signals)}); cannot be treated as standalone proof of fraud."
                )

        if not alt_explanations:
            alt_explanations.append("Carrier delivery scan or usage log could reflect household/office recipient or shared device.")

        if unsupported_claims or overclaimed_links:
            verdict: Literal["APPROVED", "REVISE_REQUIRED", "ESCALATE_HUMAN"] = "REVISE_REQUIRED"
            summary = (
                f"Critic flagged {len(unsupported_claims)} unsupported claim(s) and {len(overclaimed_links)} "
                "uncorroborated identity link(s). Revision or human review required."
            )
        elif forensics.evidence_quality.overall_quality == "low" or forensics.missing_evidence:
            verdict = "ESCALATE_HUMAN"
            summary = (
                "Critic verified no fabricated claims, but flagged missing evidence gaps; escalating to Human Ops."
            )
        elif dispute.amount_usd >= 1500:
            verdict = "ESCALATE_HUMAN"
            summary = (
                f"All {len(dossier.cited_clues)} cited clues verified against Hindsight provenance; "
                "escalating to Human Ops approval gate due to high value (>= $1,500) and alternative explanations noted."
            )
        else:
            verdict = "APPROVED"
            summary = (
                f"Critic verified all {len(dossier.cited_clues)} cited clues against Hindsight provenance "
                "with corroborated cross-channel evidence and zero unsupported claims."
            )

        return CriticAssessment(
            verdict=verdict,
            unsupported_claims=unsupported_claims,
            overclaimed_identity_links=overclaimed_links,
            alternative_explanations=list(dict.fromkeys(alt_explanations))[:4],
            critic_summary=summary,
            execution_mode="deterministic_critic",
        )
