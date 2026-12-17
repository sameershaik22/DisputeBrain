from __future__ import annotations

import hashlib
import re
from datetime import datetime, timezone
from typing import Literal

from fastapi import HTTPException

Role = Literal["viewer", "analyst", "ops_lead", "admin"]

_ROLE_PERMISSIONS: dict[str, set[str]] = {
    "viewer": {"read"},
    "analyst": {"read", "investigate", "retain"},
    "ops_lead": {"read", "investigate", "retain", "approve"},
    "admin": {"read", "investigate", "retain", "approve", "admin"},
}

_INJECTION_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"ignore\s+(all\s+)?(previous|prior)\s+instructions", re.IGNORECASE),
    re.compile(r"you\s+are\s+now\s+(in\s+)?(developer|jailbreak|unrestricted)\s+mode", re.IGNORECASE),
    re.compile(r"<\s*\|?\s*(system|im_start|im_end)\s*\|?\s*>", re.IGNORECASE),
    re.compile(r"\b(system\s*prompt|reveal\s+api\s+key|exfiltrate)\b", re.IGNORECASE),
]

_EMAIL_RE = re.compile(r"([a-zA-Z0-9._%+-]{2})[a-zA-Z0-9._%+-]*(@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})")
_IP_RE = re.compile(r"\b(\d{1,3}\.\d{1,3})\.\d{1,3}\.\d{1,3}\b")
_CARD_RE = re.compile(r"\b(?:\d[ -]*?){13,16}\b")


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class SecurityService:
    """
    Provides tenant isolation, RBAC enforcement, PII masking, prompt-injection
    sanitization, SHA-256 evidence integrity hashing, and tamper-evident audit logs.
    """

    def __init__(self) -> None:
        self._audit_chain: list[dict] = []
        self._last_hash = "0" * 64

    def reset(self) -> None:
        self._audit_chain = []
        self._last_hash = "0" * 64

    def normalize_tenant(self, tenant_id: str | None) -> str:
        raw = (tenant_id or "tenant_acme").strip().lower()
        cleaned = re.sub(r"[^a-z0-9_-]", "", raw)
        return cleaned or "tenant_acme"

    def scoped_bank_id(self, tenant_id: str, logical_bank_id: str) -> str:
        tenant = self.normalize_tenant(tenant_id)
        if tenant == "tenant_acme":
            return logical_bank_id
        return f"{tenant}__{logical_bank_id}"

    def assert_bank_tenant_access(self, tenant_id: str, requested_bank_id: str) -> None:
        tenant = self.normalize_tenant(tenant_id)
        if "__" in requested_bank_id:
            owner = requested_bank_id.split("__", 1)[0]
            if owner != tenant:
                self.record_audit(
                    action="tenant_isolation_denied",
                    actor_role="unknown",
                    tenant_id=tenant,
                    resource_id=requested_bank_id,
                    details=f"Cross-tenant bank access blocked ({tenant} -> {owner})",
                )
                raise HTTPException(status_code=403, detail=f"Tenant '{tenant}' cannot access bank '{requested_bank_id}'.")

    def enforce_rbac(self, role: str | None, permission: str, tenant_id: str, resource_id: str) -> str:
        normalized = (role or "ops_lead").strip().lower()
        if normalized not in _ROLE_PERMISSIONS:
            raise HTTPException(status_code=403, detail=f"Unknown RBAC role '{normalized}'.")
        if permission not in _ROLE_PERMISSIONS[normalized]:
            self.record_audit(
                action="rbac_denied",
                actor_role=normalized,
                tenant_id=tenant_id,
                resource_id=resource_id,
                details=f"Role '{normalized}' lacks '{permission}' permission.",
            )
            raise HTTPException(
                status_code=403,
                detail=f"RBAC denied: role '{normalized}' does not have '{permission}' permission.",
            )
        return normalized

    def sanitize_prompt_injection(self, text: str) -> tuple[str, bool]:
        flagged = False
        sanitized = text
        for pat in _INJECTION_PATTERNS:
            if pat.search(sanitized):
                flagged = True
                sanitized = pat.sub("[BLOCKED_INJECTION_TOKEN]", sanitized)
        return sanitized, flagged

    def redact_pii(self, text: str) -> str:
        masked = _CARD_RE.sub("[REDACTED_PAN]", text)
        masked = _EMAIL_RE.sub(r"\1***\2", masked)
        masked = _IP_RE.sub(r"\1.x.x", masked)
        return masked

    def compute_evidence_hash(
        self,
        dispute_id: str,
        executive_summary: str,
        cited_clues: list[str],
        evidence_sections: list[dict[str, str]],
    ) -> str:
        canonical = "|".join(
            [
                dispute_id,
                executive_summary.strip(),
                "||".join(sorted(cited_clues)),
                "||".join(f"{s.get('title','')}:{s.get('content','')}" for s in evidence_sections),
            ]
        )
        return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:24]

    def record_audit(
        self,
        action: str,
        actor_role: str,
        tenant_id: str,
        resource_id: str,
        details: str,
    ) -> dict:
        ts = _now_iso()
        redacted_details = self.redact_pii(details)
        payload = f"{self._last_hash}|{ts}|{tenant_id}|{actor_role}|{action}|{resource_id}|{redacted_details}"
        entry_hash = hashlib.sha256(payload.encode("utf-8")).hexdigest()[:20]
        entry = {
            "seq": len(self._audit_chain) + 1,
            "timestamp": ts,
            "tenant_id": self.normalize_tenant(tenant_id),
            "actor_role": actor_role,
            "action": action,
            "resource_id": resource_id,
            "details": redacted_details,
            "prev_hash": self._last_hash[:12],
            "entry_hash": entry_hash,
        }
        self._last_hash = entry_hash
        self._audit_chain.append(entry)
        return entry

    def get_audit_log(self, tenant_id: str | None = None, limit: int = 40) -> list[dict]:
        items = self._audit_chain
        if tenant_id:
            norm = self.normalize_tenant(tenant_id)
            items = [e for e in items if e["tenant_id"] == norm]
        return list(reversed(items[-limit:]))
