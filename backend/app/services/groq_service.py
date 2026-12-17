import json
import logging
from typing import Any

import httpx
from groq import Groq
from pydantic import BaseModel

from app.config import settings
from app.models.schemas import DisputeCase, EvidenceDossier, RecalledMemoryItem
from app.services.security import SecurityService

logger = logging.getLogger(__name__)


class _GroqDossierPayload(BaseModel):
    executive_summary: str
    evidence_sections: list[dict[str, str]]
    cited_clues: list[str]
    confidence_score: int


class GroqReasoningService:
    """
    Fast multi-provider LLM reasoning engine supporting:
      1. Groq (openai/gpt-oss-120b + qwen/qwen3-32b)
      2. Google Gemini Flash (gemini-2.5-flash via OpenAI-compatible endpoint)
      3. Cerebras / OpenRouter / Custom OpenAI-compatible (Ollama, vLLM, etc.)
      4. Deterministic offline fallback if no provider key is set or a call fails.
    """

    def __init__(self, security: SecurityService | None = None) -> None:
        self._security = security or SecurityService()
        self._client = Groq(api_key=settings.groq_api_key, timeout=15.0) if settings.groq_api_key else None
        self.last_error: str | None = None

    def _active_openai_compat_target(self) -> tuple[str, str, str, str] | None:
        """Returns (provider_label, base_url, api_key, model_name) for fast non-Groq providers."""
        if settings.gemini_api_key:
            return (
                "gemini",
                "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                settings.gemini_api_key,
                settings.gemini_model,
            )
        if settings.cerebras_api_key:
            return (
                "cerebras",
                "https://api.cerebras.ai/v1/chat/completions",
                settings.cerebras_api_key,
                settings.cerebras_model,
            )
        if settings.openrouter_api_key:
            return (
                "openrouter",
                "https://openrouter.ai/api/v1/chat/completions",
                settings.openrouter_api_key,
                settings.openrouter_model,
            )
        if settings.llm_base_url and settings.llm_model:
            return (
                "custom_llm",
                settings.llm_base_url.rstrip("/") + "/chat/completions",
                settings.llm_api_key or "local-key",
                settings.llm_model,
            )
        return None

    @property
    def is_live(self) -> bool:
        return self._client is not None or self._active_openai_compat_target() is not None

    @property
    def active_provider_name(self) -> str:
        if self._client is not None:
            return f"groq:{settings.groq_reasoning_model}"
        if settings.gemini_api_key:
            configured_model = settings.gemini_model.removeprefix("models/")
            candidates = [
                *([] if configured_model in ("gemini-2.5-flash", "gemini-2.5-flash-lite") else [configured_model]),
                "gemini-3.5-flash-lite",
                "gemini-3.5-flash",
                "gemini-flash-latest",
            ]
            for g_idx, model in enumerate(dict.fromkeys(candidates)):
                try:
                    payload = self._call_gemini_native_json(
                        model_name=model,
                        dispute=dispute,
                        mode=mode,
                        recalled_memories=recalled_memories,
                        mental_model_text=mental_model_text,
                        directives=directives,
                    )
                    ehash = self._security.compute_evidence_hash(
                        dispute.dispute_id,
                        payload.executive_summary,
                        payload.cited_clues,
                        payload.evidence_sections,
                    )
                    return EvidenceDossier(
                        mode="stateless" if mode == "stateless" else "hindsight_memory",
                        executive_summary=payload.executive_summary,
                        evidence_sections=payload.evidence_sections,
                        cited_clues=payload.cited_clues,
                        applied_directives=directives if mode != "stateless" else [],
                        confidence_score=max(10, min(99, payload.confidence_score)),
                        llm_provider_used=f"gemini:{model}",
                        evidence_hash=ehash,
                        fallback_triggered=fallback_triggered or g_idx > 0,
                    )
                except Exception as exc:
                    fallback_triggered = True
                    self.last_error = f"gemini:{model}: {exc}"
                    logger.warning("Gemini model %s failed (%s); trying next.", model, exc)

        compat = self._active_openai_compat_target()
        if compat is not None and compat[0] != "gemini":
            return f"{compat[0]}:{compat[3]}"
        return "deterministic-fallback"

    def verify_connectivity(self) -> dict[str, Any]:
        if self._client is not None:
            try:
                models = self._client.models.list()
                count = len(getattr(models, "data", []) or [])
                return {
                    "configured": True,
                    "live_verified": True,
                    "provider": "groq",
                    "model": settings.groq_reasoning_model,
                    "available_models": count,
                }
            except Exception as exc:
                self.last_error = str(exc)
                return {"configured": True, "live_verified": False, "provider": "groq", "reason": str(exc)}

        if settings.gemini_api_key:
            configured_model = settings.gemini_model.removeprefix("models/")
            candidates = [
                *([] if configured_model in ("gemini-2.5-flash", "gemini-2.5-flash-lite") else [configured_model]),
                "gemini-3.5-flash-lite",
                "gemini-3.5-flash",
                "gemini-flash-latest",
            ]
            for model in dict.fromkeys(candidates):
                try:
                    r = httpx.post(
                        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                        headers={"x-goog-api-key": settings.gemini_api_key},
                        json={"contents": [{"parts": [{"text": "Reply with OK"}]}]},
                        timeout=20.0,
                    )
                    r.raise_for_status()
                    return {"configured": True, "live_verified": True, "provider": "gemini", "model": model}
                except Exception as exc:
                    self.last_error = str(exc)
            return {"configured": True, "live_verified": False, "provider": "gemini", "model": candidates[0], "reason": self.last_error}

        if settings.gemini_api_key:
            configured_model = settings.gemini_model.removeprefix("models/")
            candidates = [
                *([] if configured_model in ("gemini-2.5-flash", "gemini-2.5-flash-lite") else [configured_model]),
                "gemini-3.5-flash-lite",
                "gemini-3.5-flash",
                "gemini-flash-latest",
            ]
            for g_idx, model in enumerate(dict.fromkeys(candidates)):
                try:
                    payload = self._call_gemini_native_json(
                        model_name=model,
                        dispute=dispute,
                        mode=mode,
                        recalled_memories=recalled_memories,
                        mental_model_text=mental_model_text,
                        directives=directives,
                    )
                    ehash = self._security.compute_evidence_hash(
                        dispute.dispute_id,
                        payload.executive_summary,
                        payload.cited_clues,
                        payload.evidence_sections,
                    )
                    return EvidenceDossier(
                        mode="stateless" if mode == "stateless" else "hindsight_memory",
                        executive_summary=payload.executive_summary,
                        evidence_sections=payload.evidence_sections,
                        cited_clues=payload.cited_clues,
                        applied_directives=directives if mode != "stateless" else [],
                        confidence_score=max(10, min(99, payload.confidence_score)),
                        llm_provider_used=f"gemini:{model}",
                        evidence_hash=ehash,
                        fallback_triggered=fallback_triggered or g_idx > 0,
                    )
                except Exception as exc:
                    fallback_triggered = True
                    self.last_error = f"gemini:{model}: {exc}"
                    logger.warning("Gemini model %s failed (%s); trying next.", model, exc)

        compat = self._active_openai_compat_target()
        if compat is not None and compat[0] != "gemini":
            provider, url, api_key, model = compat
            try:
                r = httpx.post(
                    url,
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    json={"model": model, "messages": [{"role": "user", "content": "Reply with OK"}], "max_tokens": 5},
                    timeout=15.0,
                )
                r.raise_for_status()
                return {"configured": True, "live_verified": True, "provider": provider, "model": model}
            except Exception as exc:
                self.last_error = str(exc)
                return {"configured": True, "live_verified": False, "provider": provider, "model": model, "reason": str(exc)}

        return {
            "configured": False,
            "live_verified": False,
            "provider": "none",
            "reason": "No GROQ_API_KEY, GEMINI_API_KEY, CEREBRAS_API_KEY, or OPENROUTER_API_KEY set in .env",
        }

    def generate_dossier(
        self,
        dispute: DisputeCase,
        mode: str,
        recalled_memories: list[RecalledMemoryItem],
        mental_model_text: str,
        directives: list[str],
    ) -> EvidenceDossier:
        fallback_triggered = False

        if self._client is not None:
            models_to_try = [settings.groq_reasoning_model, settings.groq_fast_model]
            for idx, model_name in enumerate(models_to_try):
                try:
                    payload = self._call_groq_json(
                        model_name=model_name,
                        dispute=dispute,
                        mode=mode,
                        recalled_memories=recalled_memories,
                        mental_model_text=mental_model_text,
                        directives=directives,
                    )
                    ehash = self._security.compute_evidence_hash(
                        dispute.dispute_id,
                        payload.executive_summary,
                        payload.cited_clues,
                        payload.evidence_sections,
                    )
                    return EvidenceDossier(
                        mode="stateless" if mode == "stateless" else "hindsight_memory",
                        executive_summary=payload.executive_summary,
                        evidence_sections=payload.evidence_sections,
                        cited_clues=payload.cited_clues,
                        applied_directives=directives if mode != "stateless" else [],
                        confidence_score=max(10, min(99, payload.confidence_score)),
                        llm_provider_used=f"groq:{model_name}",
                        evidence_hash=ehash,
                        fallback_triggered=idx > 0,
                    )
                except Exception as exc:
                    fallback_triggered = True
                    self.last_error = f"{model_name}: {exc}"
                    logger.warning("Groq model %s failed (%s); falling back.", model_name, exc)

        if settings.gemini_api_key:
            configured_model = settings.gemini_model.removeprefix("models/")
            candidates = [
                *([] if configured_model in ("gemini-2.5-flash", "gemini-2.5-flash-lite") else [configured_model]),
                "gemini-3.5-flash-lite",
                "gemini-3.5-flash",
                "gemini-flash-latest",
            ]
            for g_idx, model in enumerate(dict.fromkeys(candidates)):
                try:
                    payload = self._call_gemini_native_json(
                        model_name=model,
                        dispute=dispute,
                        mode=mode,
                        recalled_memories=recalled_memories,
                        mental_model_text=mental_model_text,
                        directives=directives,
                    )
                    ehash = self._security.compute_evidence_hash(
                        dispute.dispute_id,
                        payload.executive_summary,
                        payload.cited_clues,
                        payload.evidence_sections,
                    )
                    return EvidenceDossier(
                        mode="stateless" if mode == "stateless" else "hindsight_memory",
                        executive_summary=payload.executive_summary,
                        evidence_sections=payload.evidence_sections,
                        cited_clues=payload.cited_clues,
                        applied_directives=directives if mode != "stateless" else [],
                        confidence_score=max(10, min(99, payload.confidence_score)),
                        llm_provider_used=f"gemini:{model}",
                        evidence_hash=ehash,
                        fallback_triggered=fallback_triggered or g_idx > 0,
                    )
                except Exception as exc:
                    fallback_triggered = True
                    self.last_error = f"gemini:{model}: {exc}"
                    logger.warning("Gemini model %s failed (%s); trying next.", model, exc)

        compat = self._active_openai_compat_target()
        if compat is not None and compat[0] != "gemini":
            provider, url, api_key, model_name = compat
            try:
                payload = self._call_openai_compat_json(
                    url=url,
                    api_key=api_key,
                    model_name=model_name,
                    dispute=dispute,
                    mode=mode,
                    recalled_memories=recalled_memories,
                    mental_model_text=mental_model_text,
                    directives=directives,
                )
                ehash = self._security.compute_evidence_hash(
                    dispute.dispute_id,
                    payload.executive_summary,
                    payload.cited_clues,
                    payload.evidence_sections,
                )
                return EvidenceDossier(
                    mode="stateless" if mode == "stateless" else "hindsight_memory",
                    executive_summary=payload.executive_summary,
                    evidence_sections=payload.evidence_sections,
                    cited_clues=payload.cited_clues,
                    applied_directives=directives if mode != "stateless" else [],
                    confidence_score=max(10, min(99, payload.confidence_score)),
                    llm_provider_used=f"{provider}:{model_name}",
                    evidence_hash=ehash,
                    fallback_triggered=fallback_triggered,
                )
            except Exception as exc:
                fallback_triggered = True
                self.last_error = f"{provider}:{model_name}: {exc}"
                logger.warning("LLM provider %s failed (%s); falling back.", provider, exc)

        dossier = self._deterministic_synthesize(
            dispute=dispute,
            mode=mode,
            recalled_memories=recalled_memories,
            mental_model_text=mental_model_text,
            directives=directives,
        )
        dossier.fallback_triggered = fallback_triggered
        return dossier

    def _build_prompts(
        self,
        dispute: DisputeCase,
        mode: str,
        recalled_memories: list[RecalledMemoryItem],
        mental_model_text: str,
        directives: list[str],
    ) -> tuple[str, str]:
        safe_claim, _ = self._security.sanitize_prompt_injection(dispute.claim_text)
        if mode == "stateless":
            system_prompt = (
                "You are a basic stateless chargeback assistant. You ONLY see the current dispute "
                "and order ID. Do NOT invent carrier tracking, IP logs, or support tickets you were not given. "
                "Respond strictly in JSON matching keys: executive_summary (str), evidence_sections (list of {title, content}), "
                "cited_clues (list of str), confidence_score (int 1-100)."
            )
            user_prompt = (
                f"Dispute {dispute.dispute_id} | Order {dispute.order_id} | Amount ${dispute.amount_usd:.2f}\n"
                f"Issuer: {dispute.issuer_bank.upper()} Reason {dispute.reason_code} ({dispute.reason_label})\n"
                f"Customer: {dispute.customer_name} ({self._security.redact_pii(dispute.customer_email)})\n"
                f"Claim: {safe_claim}\n"
                "Draft a polite rebuttal using only the information above."
            )
            return system_prompt, user_prompt

        clues_block = "\n".join(
            f"- [{m.id} | {m.timestamp or 'unknown'} | {m.source_channel}] {self._security.sanitize_prompt_injection(m.text)[0]}"
            for m in recalled_memories
        ) or "- No historical events found."
        directives_block = "\n".join(f"- {d}" for d in directives) or "- None yet."
        system_prompt = (
            "You are DisputeBrain, a forensic chargeback defense agent powered by Hindsight Memory. "
            "You MUST obey every active Directive and synthesize the Issuer Mental Model + Recalled Memories. "
            "Never treat a shared IP, device, or address alone as proof of fraud—cite delivery PODs or usage admissions. "
            "Lead executive_summary with concrete POD tracking, device/IP bindings, and usage/chat contradictions. "
            "Include a timestamped Markdown timeline table in evidence_sections when helpful. "
            "Respond strictly in JSON matching keys: executive_summary (str), evidence_sections (list of {title, content}), "
            "cited_clues (list of str), confidence_score (int 1-100)."
        )
        user_prompt = (
            f"Dispute {dispute.dispute_id} | Order {dispute.order_id} | Amount ${dispute.amount_usd:.2f}\n"
            f"Issuer: {dispute.issuer_bank.upper()} Reason {dispute.reason_code} ({dispute.reason_label})\n"
            f"Customer: {dispute.customer_name} ({dispute.customer_email})\n"
            f"Claim: {safe_claim}\n\n"
            f"ISSUER MENTAL MODEL:\n{mental_model_text}\n\n"
            f"ACTIVE DIRECTIVES (MANDATORY):\n{directives_block}\n\n"
            f"HINDSIGHT RECALLED MEMORIES:\n{clues_block}"
        )
        return system_prompt, user_prompt

    def _call_groq_json(
        self,
        model_name: str,
        dispute: DisputeCase,
        mode: str,
        recalled_memories: list[RecalledMemoryItem],
        mental_model_text: str,
        directives: list[str],
    ) -> _GroqDossierPayload:
        assert self._client is not None
        system_prompt, user_prompt = self._build_prompts(dispute, mode, recalled_memories, mental_model_text, directives)
        response = self._client.chat.completions.create(
            model=model_name,
            temperature=0.1,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "content", "content": user_prompt},
            ],
        )
        raw_content: Any = response.choices[0].message.content or "{}"
        return _GroqDossierPayload.model_validate(json.loads(raw_content))

    def _call_gemini_native_json(
        self,
        model_name: str,
        dispute: DisputeCase,
        mode: str,
        recalled_memories: list[RecalledMemoryItem],
        mental_model_text: str,
        directives: list[str],
    ) -> _GroqDossierPayload:
        system_prompt, user_prompt = self._build_prompts(dispute, mode, recalled_memories, mental_model_text, directives)
        resp = httpx.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent",
            headers={"x-goog-api-key": settings.gemini_api_key},
            json={
                "systemInstruction": {"parts": [{"text": system_prompt}]},
                "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                "generationConfig": {
                    "temperature": 0.1,
                    "responseMimeType": "application/json",
                },
            },
            timeout=25.0,
        )
        resp.raise_for_status()
        data = resp.json()
        raw_content = data["candidates"][0]["content"]["parts"][0]["text"]
        cleaned = raw_content.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.strip("`").removeprefix("json").strip()
        return _GroqDossierPayload.model_validate(json.loads(cleaned))

    def _call_openai_compat_json(
        self,
        url: str,
        api_key: str,
        model_name: str,
        dispute: DisputeCase,
        mode: str,
        recalled_memories: list[RecalledMemoryItem],
        mental_model_text: str,
        directives: list[str],
    ) -> _GroqDossierPayload:
        system_prompt, user_prompt = self._build_prompts(dispute, mode, recalled_memories, mental_model_text, directives)
        resp = httpx.post(
            url,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": model_name,
                "temperature": 0.1,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "content", "content": user_prompt},
                ],
            },
            timeout=15.0,
        )
        resp.raise_for_status()
        data = resp.json()
        raw_content = data["choices"][0]["message"]["content"]
        # Strip optional markdown code fences if a provider wraps JSON
        cleaned = raw_content.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.strip("`").removeprefix("json").strip()
        return _GroqDossierPayload.model_validate(json.loads(cleaned))

    def _deterministic_synthesize(
        self,
        dispute: DisputeCase,
        mode: str,
        recalled_memories: list[RecalledMemoryItem],
        mental_model_text: str,
        directives: list[str],
    ) -> EvidenceDossier:
        if mode == "stateless":
            exec_sum = (
                f"Merchant disputes chargeback {dispute.dispute_id} for Order {dispute.order_id} "
                f"(${dispute.amount_usd:.2f}) filed by {dispute.customer_name} ({dispute.customer_email}). "
                f"Our billing ledger confirms a valid purchase was completed on {dispute.dispute_date}. "
                "We respectfully request the issuing bank reverse this dispute."
            )
            sections = [
                {
                    "title": "Transaction Summary",
                    "content": (
                        f"Order ID: {dispute.order_id}. Amount: ${dispute.amount_usd:.2f}. "
                        f"Reason Code: {dispute.reason_code} ({dispute.reason_label}). "
                        "No cross-channel delivery, telemetry, or support history was attached by stateless context."
                    ),
                }
            ]
            cited = [f"Billing receipt for {dispute.order_id} (${dispute.amount_usd:.2f})"]
            return EvidenceDossier(
                mode="stateless",
                executive_summary=exec_sum,
                evidence_sections=sections,
                cited_clues=cited,
                applied_directives=[],
                confidence_score=31,
                llm_provider_used="deterministic-stateless-fallback",
                evidence_hash=self._security.compute_evidence_hash(dispute.dispute_id, exec_sum, cited, sections),
            )

        clue_texts = [m.text for m in recalled_memories]
        joined = " ".join(clue_texts)

        lead_parts = [
            f"REBUTTAL DOSSIER {dispute.dispute_id} — Order {dispute.order_id} (${dispute.amount_usd:.2f}) "
            f"against {dispute.issuer_bank.upper()} Reason {dispute.reason_code}."
        ]
        if directives:
            lead_parts.append(f"Enforced Directives ({len(directives)}): " + " | ".join(directives[:2]))

        highlights = [f"[{m.id}] {m.text}" for m in recalled_memories[:3]]
        if highlights:
            lead_parts.append("Lead Forensic Proof: " + " // ".join(highlights))

        timeline_rows = ["| Event ID | Timestamp | Channel | Verified Forensic Fact |", "| :--- | :--- | :--- | :--- |"]
        for m in recalled_memories:
            ts = m.timestamp or "2026-11-XX"
            timeline_rows.append(f"| {m.id} | {ts} | {m.source_channel} | {m.text} |")

        exec_sum = " ".join(lead_parts)
        sections = [
            {
                "title": "1. Executive Evidence Lead & Contradiction",
                "content": exec_sum,
            },
            {
                "title": "2. Chronological Evidence Timeline",
                "content": "\n".join(timeline_rows) if recalled_memories else f"No timeline events recalled for {dispute.order_id}.",
            },
            {
                "title": f"3. {dispute.issuer_bank.upper()} Mental Model Alignment",
                "content": mental_model_text or "Initial baseline issuer profile.",
            },
        ]

        conf = min(97, 45 + len(recalled_memories) * 10 + len(directives) * 8)
        if "dev_fp_" in joined and ("pod" in joined.lower() or "api" in joined.lower() or "seats" in joined.lower()):
            conf = max(conf, 91)

        return EvidenceDossier(
            mode="hindsight_memory",
            executive_summary=exec_sum,
            evidence_sections=sections,
            cited_clues=clue_texts,
            applied_directives=directives,
            confidence_score=conf,
            llm_provider_used="deterministic-hindsight-synthesizer",
            evidence_hash=self._security.compute_evidence_hash(dispute.dispute_id, exec_sum, clue_texts, sections),
        )
