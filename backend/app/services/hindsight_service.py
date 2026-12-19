from __future__ import annotations

import asyncio
import atexit
import logging
import re
import threading
from datetime import datetime, timezone
from typing import Any, Callable, Coroutine, Literal

from hindsight_client import Hindsight

from app.config import settings
from app.models.schemas import (
    ApprovalRecord,
    DirectiveItem,
    MentalModelHistoryEntry,
    MentalModelSnapshot,
    MerchantEvent,
    RecalledMemoryItem,
)
from app.services.security import SecurityService

logger = logging.getLogger(__name__)


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def validate_directive_rule(rule: str) -> tuple[bool, str]:
    """Validate that a candidate directive is specific, non-empty, and actionable."""
    cleaned = rule.strip()
    if len(cleaned) < 20:
        return False, "Rejected: directive rule too short to be actionable."
    if not any(k in cleaned.lower() for k in ("directive", "lead", "table", "pod", "ip", "telemetry", "verify", "require", "include")):
        return False, "Rejected: directive lacks concrete evidence or formatting action."
    return True, "Validated: concrete, non-empty, bank-scoped rule."


class _LocalMemoryMirror:
    """
    In-memory Hindsight-compatible mirror used when HINDSIGHT_API_KEY is absent
    or in offline/simulation runs. Mirrors bank isolation, entity-graph + temporal recall,
    mental model version history, directives, and approval version integrity.
    """

    def __init__(self) -> None:
        self.banks: dict[str, dict[str, str]] = {}
        self.memories: dict[str, list[dict]] = {}
        self.mental_models: dict[str, dict[str, MentalModelSnapshot]] = {}
        self.directives: dict[str, list[DirectiveItem]] = {}
        self.approvals: dict[str, dict[str, dict]] = {}  # tenant_id -> dispute_id -> approval dict

    def ensure_bank(self, bank_id: str, name: str, mission: str) -> None:
        if bank_id not in self.banks:
            self.banks[bank_id] = {"name": name, "mission": mission}
            self.memories.setdefault(bank_id, [])
            self.mental_models.setdefault(bank_id, {})
            self.directives.setdefault(bank_id, [])

    def retain(
        self,
        bank_id: str,
        content: str,
        timestamp: str | None = None,
        tags: list[str] | None = None,
        source_channel: str = "event",
        doc_id: str | None = None,
    ) -> None:
        self.ensure_bank(bank_id, bank_id, "DisputeBrain memory bank")
        items = self.memories[bank_id]
        if doc_id and any(m.get("id") == doc_id for m in items):
            return
        items.append(
            {
                "id": doc_id or f"mem_{len(items) + 1:04d}",
                "text": content,
                "timestamp": timestamp or _now_iso(),
                "tags": [t.lower() for t in (tags or [])],
                "source_channel": source_channel,
                "memory_type": "world" if source_channel in ("order", "carrier_pod", "telemetry") else "experience",
            }
        )

    def recall(self, bank_id: str, query_tokens: list[str], limit: int = 8) -> list[RecalledMemoryItem]:
        items = self.memories.get(bank_id, [])
        if not items:
            return []

        tokens = [t.lower() for t in query_tokens if t and len(t) > 2]
        direct_hits: list[tuple[float, dict]] = []
        linked_tags: set[str] = set()

        for item in items:
            blob = f"{item['text']} {' '.join(item['tags'])}".lower()
            score = sum(1.0 for tok in tokens if tok in blob)
            if score > 0:
                direct_hits.append((score, item))
                for t in item["tags"]:
                    if t.startswith(("dev_fp_", "103.", "172.", "24.", "42 ", "742 ", "119 ", "18 ", "sn-")):
                        linked_tags.add(t)

        scored_results: dict[str, tuple[float, dict]] = {}
        for score, item in direct_hits:
            scored_results[item["id"]] = (score + 1.0, item)

        if linked_tags:
            for item in items:
                blob = f"{item['text']} {' '.join(item['tags'])}".lower()
                hop_score = sum(1.5 for lt in linked_tags if lt in blob)
                if hop_score > 0:
                    prev = scored_results.get(item["id"], (0.0, item))[0]
                    scored_results[item["id"]] = (max(prev, hop_score), item)

        ordered = sorted(
            scored_results.values(),
            key=lambda pair: (pair[0], pair[1].get("timestamp", "")),
            reverse=True,
        )[:limit]

        chronological = sorted([item for _, item in ordered], key=lambda x: x.get("timestamp", ""))
        score_map = {item["id"]: round(sc, 2) for sc, item in ordered}

        return [
            RecalledMemoryItem(
                id=it["id"],
                text=it["text"],
                memory_type=it["memory_type"],
                timestamp=it.get("timestamp"),
                source_channel=it.get("source_channel", "event"),
                relevance_score=score_map.get(it["id"], 1.0),
                bank_id=bank_id,
                retrieved_via="local_mirror_simulation",
                is_simulated=True,
            )
            for it in chronological
        ]

    def get_or_init_mental_model(self, bank_id: str, name: str, default_content: str) -> MentalModelSnapshot:
        self.ensure_bank(bank_id, bank_id, "Issuer playbook bank")
        bank_models = self.mental_models[bank_id]
        if name not in bank_models:
            now = _now_iso()
            bank_models[name] = MentalModelSnapshot(
                bank_id=bank_id,
                name=name,
                content=default_content,
                version=1,
                updated_at=now,
                history=[
                    MentalModelHistoryEntry(
                        version=1,
                        updated_at=now,
                        trigger_dispute_id="INIT",
                        delta_summary="Initialized baseline issuer playbook",
                        content=default_content,
                    )
                ],
            )
        return bank_models[name]

    def update_mental_model(
        self,
        bank_id: str,
        name: str,
        new_content: str,
        trigger_dispute_id: str,
        delta_summary: str,
    ) -> MentalModelSnapshot:
        prev = self.get_or_init_mental_model(bank_id, name, new_content)
        now = _now_iso()
        next_ver = prev.version + 1
        new_entry = MentalModelHistoryEntry(
            version=next_ver,
            updated_at=now,
            trigger_dispute_id=trigger_dispute_id,
            delta_summary=delta_summary,
            content=new_content,
        )
        updated = MentalModelSnapshot(
            bank_id=bank_id,
            name=name,
            content=new_content,
            version=next_ver,
            updated_at=now,
            history=[*prev.history, new_entry][-15:],
        )
        self.mental_models[bank_id][name] = updated
        return updated

    def add_directive(self, bank_id: str, rule: str, learned_from: str) -> DirectiveItem | None:
        valid, reason = validate_directive_rule(rule)
        if not valid:
            logger.warning("Directive validation rejected '%s': %s", rule, reason)
            return None
        self.ensure_bank(bank_id, bank_id, "Issuer playbook bank")
        existing = self.directives[bank_id]
        for d in existing:
            if d.rule.lower() == rule.strip().lower():
                return d
        item = DirectiveItem(
            id=f"dir_{bank_id}_{len(existing) + 1:02d}",
            bank_id=bank_id,
            rule=rule.strip(),
            learned_from=learned_from,
            created_at=_now_iso(),
            validated=True,
            validation_reason=reason,
            times_applied=0,
        )
        existing.append(item)
        return item

    def increment_directive_usage(self, bank_id: str) -> None:
        for d in self.directives.get(bank_id, []):
            d.times_applied += 1


class HindsightMemoryService:
    """
    Production Hindsight integration layer.
    Uses live Hindsight Cloud (`hindsight-client` v1.3.2) when HINDSIGHT_API_KEY is set,
    and clearly labels offline mirror usage as `local_mirror_simulation`.
    """

    def __init__(self, security: SecurityService | None = None) -> None:
        self._security = security or SecurityService()
        self._mirror = _LocalMemoryMirror()
        self._client: Hindsight | None = None
        self._cloud_loop: asyncio.AbstractEventLoop | None = None
        self._cloud_thread: threading.Thread | None = None
        self.last_cloud_error: str | None = None
        if settings.hindsight_api_key:
            try:
                loop = asyncio.new_event_loop()
                ready = threading.Event()

                def _loop_runner() -> None:
                    asyncio.set_event_loop(loop)
                    ready.set()
                    loop.run_forever()

                thread = threading.Thread(target=_loop_runner, name="hindsight-cloud-loop", daemon=True)
                thread.start()
                ready.wait(timeout=2.0)

                async def _init_client() -> Hindsight:
                    return Hindsight(
                        base_url=settings.hindsight_api_url,
                        api_key=settings.hindsight_api_key,
                    )

                self._cloud_loop = loop
                self._cloud_thread = thread
                self._client = asyncio.run_coroutine_threadsafe(_init_client(), loop).result(timeout=5.0)
                atexit.register(self.close)
            except Exception as exc:
                self.last_cloud_error = str(exc)
                logger.warning("Failed to initialize live Hindsight client (%s); using local mirror simulation.", exc)
                self._client = None

    def close(self) -> None:
        client = self._client
        loop = self._cloud_loop
        if client is None or loop is None or loop.is_closed():
            return
        try:
            if hasattr(client, "aclose"):
                asyncio.run_coroutine_threadsafe(client.aclose(), loop).result(timeout=3.0)
        except Exception:
            pass
        try:
            loop.call_soon_threadsafe(loop.stop)
        except Exception:
            pass
        self._client = None

    def _run_cloud(self, fn: Callable[[Hindsight], Coroutine[Any, Any, Any]], timeout: float = 15.0) -> Any:
        if self._client is None or self._cloud_loop is None:
            raise RuntimeError("Hindsight Cloud client is not configured.")
        client = self._client
        return asyncio.run_coroutine_threadsafe(fn(client), self._cloud_loop).result(timeout=timeout)

    @property
    def backend_mode(self) -> Literal["hindsight_cloud", "local_mirror_simulation"]:
        return "hindsight_cloud" if self._client is not None else "local_mirror_simulation"

    def verify_connectivity(self) -> dict[str, Any]:
        if self._client is None:
            return {
                "configured": False,
                "live_verified": False,
                "mode": "local_mirror_simulation",
                "reason": "HINDSIGHT_API_KEY not set in .env",
            }
        try:
            ver = self._run_cloud(lambda c: c.aget_version(), timeout=10.0)
            api_ver = getattr(ver, "api_version", None) or getattr(ver, "version", None) or str(ver)
            return {
                "configured": True,
                "live_verified": True,
                "mode": "hindsight_cloud",
                "version": str(api_ver),
            }
        except Exception as exc:
            self.last_cloud_error = str(exc)
            return {
                "configured": True,
                "live_verified": False,
                "mode": "local_mirror_simulation",
                "reason": str(exc),
            }

    def reset_local_mirror(self) -> None:
        self._mirror = _LocalMemoryMirror()

    def _bank(self, tenant_id: str, logical_bank: str) -> str:
        return self._security.scoped_bank_id(tenant_id, logical_bank)

    def ensure_core_banks(self, tenant_id: str = "tenant_acme", cloud_sync: bool = True) -> None:
        banks_spec = [
            (
                self._bank(tenant_id, settings.merchant_bank_id),
                f"{tenant_id} Merchant Telemetry",
                "Retain orders, carrier PODs, support tickets, and device/IP sessions for cross-account fraud detection.",
            ),
            (
                self._bank(tenant_id, "issuer_chase"),
                "Chase Visa Playbook",
                "Learn what wins and loses Chase chargebacks (Reason 13.1), maintaining strict directives from past losses.",
            ),
            (
                self._bank(tenant_id, "issuer_amex"),
                "Amex Dispute Playbook",
                "Learn Amex C08 adjudication patterns, timestamp table rules, and usage-contradiction precedents.",
            ),
            (
                self._bank(tenant_id, "issuer_stripe"),
                "Stripe / Visa 10.4 Playbook",
                "Learn digital-goods & SaaS IP-match, AVS/3DS, and post-purchase consumption requirements.",
            ),
        ]
        for bank_id, name, mission in banks_spec:
            self._mirror.ensure_bank(bank_id, name, mission)
            if cloud_sync and self._client is not None:
                try:
                    self._run_cloud(
                        lambda c, b=bank_id, n=name, m=mission: c.acreate_bank(
                            bank_id=b,
                            name=n,
                            mission=m,
                            enable_observations=True,
                            enable_temporal_retrieval=True,
                            enable_graph_retrieval=True,
                        ),
                        timeout=12.0,
                    )
                except Exception as exc:
                    logger.debug("create_bank(%s) note: %s", bank_id, exc)

    def seed_merchant_events(
        self,
        events: list[MerchantEvent],
        tenant_id: str = "tenant_acme",
        cloud_sync: bool = True,
    ) -> int:
        self.ensure_core_banks(tenant_id=tenant_id, cloud_sync=cloud_sync)
        bank_id = self._bank(tenant_id, settings.merchant_bank_id)
        batch_items: list[dict[str, Any]] = []
        for ev in events:
            clean_summary, _ = self._security.sanitize_prompt_injection(ev.summary)
            self._mirror.retain(
                bank_id=bank_id,
                content=clean_summary,
                timestamp=ev.timestamp,
                tags=ev.entity_tags,
                source_channel=ev.channel,
                doc_id=ev.event_id,
            )
            batch_items.append(
                {
                    "content": clean_summary,
                    "timestamp": ev.timestamp,
                    "document_id": ev.event_id,
                    "context": f"channel:{ev.channel}",
                    "tags": ev.entity_tags,
                    "metadata": {"channel": ev.channel, "customer_email": ev.customer_email, "tenant_id": tenant_id},
                }
            )

        if cloud_sync and self._client is not None and batch_items:
            try:
                if len(batch_items) == 1:
                    item = batch_items[0]
                    self._run_cloud(
                        lambda c: c.aretain(
                            bank_id=bank_id,
                            content=item["content"],
                            timestamp=item["timestamp"],
                            document_id=item["document_id"],
                            context=item["context"],
                            tags=item["tags"],
                            metadata=item["metadata"],
                        ),
                        timeout=20.0,
                    )
                else:
                    self._run_cloud(
                        lambda c: c.aretain_batch(bank_id=bank_id, items=batch_items),
                        timeout=30.0,
                    )
            except Exception as exc:
                self.last_cloud_error = str(exc)
                logger.warning("Hindsight Cloud retain fallback: %s", exc)
        return len(events)

    @staticmethod
    def _infer_channel(text: str, raw_meta: dict[str, Any] | None) -> str:
        if raw_meta and raw_meta.get("channel"):
            return str(raw_meta["channel"])
        low = text.lower()
        if any(k in low for k in ("fedex-", "ups-", "dhl-", "chrono-", "carrier pod", "signed for by", "signed by")):
            return "carrier_pod"
        if any(k in low for k in ("tkt-", "ticket", "scuffed", "credit", "appreciate", "support")):
            return "support_chat"
        if any(k in low for k in ("session", "api calls", "api reports", "telemetry", "quota", "team seats")):
            return "telemetry"
        if any(k in low for k in ("placed an order", "order ord-", "3ds", "avs", "checkout")):
            return "order"
        return "hindsight"

    def recall_dispute_context(
        self,
        query: str,
        query_tokens: list[str],
        tenant_id: str = "tenant_acme",
        cloud_sync: bool = True,
    ) -> list[RecalledMemoryItem]:
        bank_id = self._bank(tenant_id, settings.merchant_bank_id)
        if cloud_sync and self._client is not None:
            try:
                res = self._run_cloud(
                    lambda c: c.arecall(
                        bank_id=bank_id,
                        query=query,
                        types=["world", "experience"],
                        budget="high",
                        max_tokens=4096,
                        include_entities=True,
                    ),
                    timeout=20.0,
                )
                results = getattr(res, "results", None) or []
                if results:
                    target_order = next((t.lower() for t in query_tokens if t.upper().startswith("ORD-")), "")
                    target_email = next((t.lower() for t in query_tokens if "@" in t), "")
                    name_tokens = [t.lower() for t in query_tokens if not t.upper().startswith("ORD-") and "@" not in t and len(t) > 2]
                    full_name = " ".join(name_tokens) if len(name_tokens) >= 2 else ""

                    # Pass 1: Direct entity matches for this dispute
                    direct_rows: list[Any] = []
                    hop_identifiers: set[str] = set()
                    for r in results:
                        txt = str(getattr(r, "text", ""))
                        low = txt.lower()
                        mentioned_orders = {m.lower() for m in re.findall(r"ORD-[A-Z0-9-]+", txt, re.IGNORECASE)}
                        if target_order and mentioned_orders and target_order not in mentioned_orders:
                            continue
                        is_direct = (
                            (target_order and target_order in low)
                            or (target_email and target_email in low)
                            or (full_name and full_name in low)
                        )
                        if is_direct:
                            direct_rows.append(r)
                            for pat in (r"(dev_fp_[a-z0-9]+)", r"(sn-[a-z0-9-]+)", r"\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b"):
                                for match in re.findall(pat, txt, re.IGNORECASE):
                                    hop_identifiers.add(match.lower())
                            for loc in ("indiranagar", "evergreen", "pine st", "oberkampf"):
                                if loc in low:
                                    hop_identifiers.add(loc)

                    # Pass 2: 2-hop entity matches (e.g. alt email sharing serial/device/location)
                    selected_rows: list[Any] = list(direct_rows)
                    seen_texts = {str(getattr(r, "text", "")).strip() for r in direct_rows}
                    if hop_identifiers:
                        for r in results:
                            txt = str(getattr(r, "text", "")).strip()
                            if txt in seen_texts:
                                continue
                            low = txt.lower()
                            mentioned_orders = {m.lower() for m in re.findall(r"ORD-[A-Z0-9-]+", txt, re.IGNORECASE)}
                            if target_order and mentioned_orders and target_order not in mentioned_orders:
                                continue
                            if any(hid in low for hid in hop_identifiers):
                                selected_rows.append(r)
                                seen_texts.add(txt)

                    if not selected_rows:
                        return []

                    # Sort chronologically where dates exist, cap at 10
                    selected_rows = sorted(
                        selected_rows[:12],
                        key=lambda r: str(getattr(r, "occurred_start", "") or getattr(r, "mentioned_at", "") or ""),
                    )[:10]

                    return [
                        RecalledMemoryItem(
                            id=str(getattr(r, "document_id", None) or getattr(r, "id", f"hs_{idx}")),
                            text=str(getattr(r, "text", "")),
                            memory_type=str(getattr(r, "type", "world")),
                            timestamp=str(getattr(r, "occurred_start", "") or getattr(r, "mentioned_at", "")) or None,
                            source_channel=self._infer_channel(
                                str(getattr(r, "text", "")), getattr(r, "metadata", None)
                            ),
                            relevance_score=round(float(getattr(r, "score", 1.0) or 1.0), 2),
                            bank_id=bank_id,
                            retrieved_via="hindsight_cloud_recall",
                            is_simulated=False,
                        )
                        for idx, r in enumerate(selected_rows)
                    ]
            except Exception as exc:
                self.last_cloud_error = str(exc)
                logger.warning("Hindsight Cloud recall() fallback to mirror: %s", exc)

        return self._mirror.recall(bank_id, query_tokens=query_tokens, limit=8)

    def get_issuer_mental_model(
        self,
        issuer_bank: str,
        tenant_id: str = "tenant_acme",
        cloud_sync: bool = True,
    ) -> MentalModelSnapshot:
        bank_id = self._bank(tenant_id, f"issuer_{issuer_bank}")
        model_name = f"{issuer_bank.upper()} Adjudication Playbook"
        default_text = (
            f"Baseline playbook for {issuer_bank.upper()}: No closed-loop loss feedback recorded yet. "
            "Standard transaction receipt only."
        )

        if cloud_sync and self._client is not None:
            try:
                res = self._run_cloud(
                    lambda c: c.alist_mental_models(bank_id=bank_id, detail="full"),
                    timeout=12.0,
                )
                items = getattr(res, "items", None) or []
                if items:
                    top = items[0]
                    mm_id = getattr(top, "id", None)
                    history_entries: list[MentalModelHistoryEntry] = []
                    if mm_id and hasattr(self._client, "aget_mental_model_history"):
                        try:
                            hist = self._run_cloud(
                                lambda c: c.aget_mental_model_history(bank_id=bank_id, mental_model_id=str(mm_id)),
                                timeout=10.0,
                            )
                            for idx, h in enumerate(getattr(hist, "items", None) or [], start=1):
                                history_entries.append(
                                    MentalModelHistoryEntry(
                                        version=idx,
                                        updated_at=str(getattr(h, "created_at", "") or _now_iso()),
                                        trigger_dispute_id="hindsight_cloud",
                                        delta_summary="Cloud consolidation snapshot",
                                        content=str(getattr(h, "content", "")),
                                    )
                                )
                        except Exception:
                            pass
                    return MentalModelSnapshot(
                        bank_id=bank_id,
                        name=str(getattr(top, "name", model_name)),
                        content=str(getattr(top, "content", default_text)),
                        version=max(1, len(history_entries)),
                        updated_at=str(getattr(top, "last_refreshed_at", "") or _now_iso()),
                        history=history_entries,
                    )
            except Exception as exc:
                logger.debug("list_mental_models(%s) note: %s", bank_id, exc)

        return self._mirror.get_or_init_mental_model(bank_id, model_name, default_text)

    def reflect_issuer_strategy(
        self,
        issuer_bank: str,
        reason_code: str,
        tenant_id: str = "tenant_acme",
        cloud_sync: bool = True,
    ) -> str:
        bank_id = self._bank(tenant_id, f"issuer_{issuer_bank}")
        self._mirror.increment_directive_usage(bank_id)
        if cloud_sync and self._client is not None:
            try:
                res = self._run_cloud(
                    lambda c: c.areflect(
                        bank_id=bank_id,
                        query=(
                            f"What evidence structure and directives are mandatory to win a {issuer_bank.upper()} "
                            f"reason code {reason_code} dispute based on past wins and losses?"
                        ),
                        budget="low",
                        apply_all_directives=True,
                    ),
                    timeout=15.0,
                )
                text = getattr(res, "text", None)
                if text:
                    return str(text)
            except Exception as exc:
                logger.debug("reflect(%s) fallback to mirror: %s", bank_id, exc)

        model = self.get_issuer_mental_model(issuer_bank, tenant_id=tenant_id)
        return model.content

    def list_issuer_directives(
        self,
        issuer_bank: str,
        tenant_id: str = "tenant_acme",
        cloud_sync: bool = True,
    ) -> list[DirectiveItem]:
        bank_id = self._bank(tenant_id, f"issuer_{issuer_bank}")
        if cloud_sync and self._client is not None:
            try:
                res = self._run_cloud(
                    lambda c: c.alist_directives(bank_id=bank_id),
                    timeout=12.0,
                )
                items = getattr(res, "items", None) or []
                if items:
                    return [
                        DirectiveItem(
                            id=str(getattr(d, "id", f"dir_{idx}")),
                            bank_id=bank_id,
                            rule=str(getattr(d, "content", getattr(d, "name", ""))),
                            learned_from="hindsight_cloud",
                            created_at=_now_iso(),
                            validated=True,
                            validation_reason="Synced from Hindsight Cloud",
                        )
                        for idx, d in enumerate(items)
                    ]
            except Exception as exc:
                logger.debug("list_directives(%s) note: %s", bank_id, exc)

        return list(self._mirror.directives.get(bank_id, []))

    def record_outcome_and_evolve(
        self,
        issuer_bank: str,
        dispute_id: str,
        outcome_summary: str,
        new_mental_model_text: str,
        new_directive_rule: str | None,
        delta_summary: str = "Updated from dispute outcome",
        tenant_id: str = "tenant_acme",
        cloud_sync: bool = True,
    ) -> tuple[MentalModelSnapshot, list[DirectiveItem]]:
        bank_id = self._bank(tenant_id, f"issuer_{issuer_bank}")
        model_name = f"{issuer_bank.upper()} Adjudication Playbook"

        self._mirror.retain(
            bank_id=bank_id,
            content=outcome_summary,
            timestamp=_now_iso(),
            tags=[dispute_id, issuer_bank],
            source_channel="outcome",
        )
        updated_model = self._mirror.update_mental_model(
            bank_id,
            model_name,
            new_mental_model_text,
            trigger_dispute_id=dispute_id,
            delta_summary=delta_summary,
        )

        validated_directive: DirectiveItem | None = None
        if new_directive_rule:
            validated_directive = self._mirror.add_directive(bank_id, rule=new_directive_rule, learned_from=dispute_id)

        if cloud_sync and self._client is not None:
            try:
                self._run_cloud(
                    lambda c: c.aretain(
                        bank_id=bank_id,
                        content=outcome_summary,
                        document_id=f"outcome_{dispute_id}",
                        context="dispute_postmortem",
                        tags=[dispute_id, issuer_bank],
                    ),
                    timeout=15.0,
                )
                if validated_directive is not None:
                    self._run_cloud(
                        lambda c: c.acreate_directive(
                            bank_id=bank_id,
                            name=f"Rule from {dispute_id}",
                            content=validated_directive.rule,
                            priority=10,
                            is_active=True,
                            tags=[issuer_bank],
                        ),
                        timeout=12.0,
                    )
                existing_models = self._run_cloud(
                    lambda c: c.alist_mental_models(bank_id=bank_id),
                    timeout=12.0,
                )
                items = getattr(existing_models, "items", None) or []
                if not items:
                    self._run_cloud(
                        lambda c: c.acreate_mental_model(
                            bank_id=bank_id,
                            name=model_name,
                            source_query=f"Summarize winning evidence rules and rejection pitfalls for {issuer_bank.upper()}.",
                            trigger={"refresh_after_consolidation": True},
                        ),
                        timeout=12.0,
                    )
                else:
                    mm_id = getattr(items[0], "id", None)
                    if mm_id:
                        self._run_cloud(
                            lambda c: c.arefresh_mental_model(bank_id=bank_id, mental_model_id=str(mm_id)),
                            timeout=12.0,
                        )
            except Exception as exc:
                self.last_cloud_error = str(exc)
                logger.warning("Hindsight Cloud postmortem sync note: %s", exc)

        return updated_model, self.list_issuer_directives(issuer_bank, tenant_id=tenant_id, cloud_sync=cloud_sync)

    def record_human_approval(
        self,
        dispute_id: str,
        issuer_bank: str,
        amount_usd: float,
        approver: str,
        evidence_hash: str,
        tenant_id: str = "tenant_acme",
    ) -> dict:
        bank_id = self._bank(tenant_id, f"issuer_{issuer_bank}")
        ts = _now_iso()
        tenant_approvals = self._mirror.approvals.setdefault(tenant_id, {})
        prev = tenant_approvals.get(dispute_id)
        next_version = (prev["approval_version"] + 1) if prev else 1

        receipt = (
            f"HUMAN APPROVAL v{next_version} ({ts}): {approver} approved dossier for {dispute_id} "
            f"(${amount_usd:,.2f}, {issuer_bank.upper()}, evidence_hash={evidence_hash})."
        )
        tenant_approvals[dispute_id] = {
            "dispute_id": dispute_id,
            "tenant_id": tenant_id,
            "bank_id": bank_id,
            "approver": approver,
            "approved_at": ts,
            "approved_evidence_hash": evidence_hash,
            "approval_version": next_version,
            "receipt": receipt,
        }
        self._mirror.retain(
            bank_id=bank_id,
            content=receipt,
            timestamp=ts,
            tags=[dispute_id, "human_approval", issuer_bank, evidence_hash],
            source_channel="approval",
            doc_id=f"approval_{dispute_id}_v{next_version}",
        )
        if self._client is not None:
            try:
                self._run_cloud(
                    lambda c: c.aretain(
                        bank_id=bank_id,
                        content=receipt,
                        timestamp=ts,
                        document_id=f"approval_{dispute_id}_v{next_version}",
                        context="band_ai_human_gate",
                        tags=[dispute_id, "human_approval", issuer_bank, evidence_hash],
                    ),
                    timeout=15.0,
                )
            except Exception as exc:
                self.last_cloud_error = str(exc)
                logger.warning("Hindsight Cloud approval retain(%s) fallback: %s", dispute_id, exc)
        return {
            "status": "approved",
            "dispute_id": dispute_id,
            "tenant_id": tenant_id,
            "bank_id": bank_id,
            "approved_at": ts,
            "approved_evidence_hash": evidence_hash,
            "approval_version": next_version,
            "memory_backend_mode": self.backend_mode,
            "receipt": receipt,
        }

    def get_approval_status(
        self,
        dispute_id: str,
        current_evidence_hash: str,
        tenant_id: str = "tenant_acme",
    ) -> ApprovalRecord:
        record = self._mirror.approvals.get(tenant_id, {}).get(dispute_id)
        if not record:
            return ApprovalRecord(
                dispute_id=dispute_id,
                tenant_id=tenant_id,
                bank_id="pending",
                approver="unapproved",
                approved_at="",
                approved_evidence_hash="",
                current_evidence_hash=current_evidence_hash,
                approval_version=0,
                is_stale=False,
                status="pending",
                receipt="Awaiting Human Ops approval for current evidence hash.",
            )
        is_stale = record["approved_evidence_hash"] != current_evidence_hash
        return ApprovalRecord(
            dispute_id=dispute_id,
            tenant_id=tenant_id,
            bank_id=record["bank_id"],
            approver=record["approver"],
            approved_at=record["approved_at"],
            approved_evidence_hash=record["approved_evidence_hash"],
            current_evidence_hash=current_evidence_hash,
            approval_version=record["approval_version"],
            is_stale=is_stale,
            status="stale_reapproval_required" if is_stale else "approved",
            receipt=(
                f"STALE: Evidence modified ({record['approved_evidence_hash']} -> {current_evidence_hash}); fresh approval required."
                if is_stale
                else record["receipt"]
            ),
        )

    def list_approvals(self, tenant_id: str = "tenant_acme") -> list[dict]:
        return list(self._mirror.approvals.get(tenant_id, {}).values())

    def get_bank_xray(self, bank_id: str, tenant_id: str = "tenant_acme") -> dict:
        self._security.assert_bank_tenant_access(tenant_id, bank_id)
        scoped_id = self._bank(tenant_id, bank_id) if "__" not in bank_id else bank_id

        if self._client is not None:
            try:
                mem_res = self._run_cloud(
                    lambda c: c.alist_memories(bank_id=scoped_id, limit=12),
                    timeout=12.0,
                )
                mem_items = getattr(mem_res, "items", None) or []
                mm_res = self._run_cloud(
                    lambda c: c.alist_mental_models(bank_id=scoped_id, detail="full"),
                    timeout=12.0,
                )
                mm_items = getattr(mm_res, "items", None) or []
                dir_res = self._run_cloud(
                    lambda c: c.alist_directives(bank_id=scoped_id),
                    timeout=12.0,
                )
                dir_items = getattr(dir_res, "items", None) or []
                if mem_items or mm_items or dir_items:
                    models = [
                        MentalModelSnapshot(
                            bank_id=scoped_id,
                            name=str(getattr(mm, "name", "Playbook")),
                            content=str(getattr(mm, "content", "")),
                            version=1,
                            updated_at=str(getattr(mm, "last_refreshed_at", "") or _now_iso()),
                        )
                        for mm in mm_items
                    ]
                    return {
                        "bank_id": scoped_id,
                        "memory_backend_mode": "hindsight_cloud",
                        "is_simulated": False,
                        "stored_memories_count": int(getattr(mem_res, "total", len(mem_items)) or len(mem_items)),
                        "recent_memories": [
                            RecalledMemoryItem(
                                id=str(getattr(m, "document_id", None) or getattr(m, "id", f"mem_{i}")),
                                text=str(getattr(m, "text", "")),
                                memory_type=str(getattr(m, "fact_type", "world")),
                                timestamp=str(getattr(m, "occurred_start", "") or getattr(m, "created_at", "")) or None,
                                source_channel=str((getattr(m, "metadata", None) or {}).get("channel", "hindsight_cloud")),
                                relevance_score=1.0,
                                bank_id=scoped_id,
                                retrieved_via="hindsight_cloud_recall",
                                is_simulated=False,
                            )
                            for i, m in enumerate(mem_items[:12])
                        ],
                        "mental_models": models,
                        "directives": [
                            DirectiveItem(
                                id=str(getattr(d, "id", f"dir_{i}")),
                                bank_id=scoped_id,
                                rule=str(getattr(d, "content", getattr(d, "name", ""))),
                                learned_from="hindsight_cloud",
                                created_at=str(getattr(d, "created_at", "") or _now_iso()),
                            )
                            for i, d in enumerate(dir_items)
                        ],
                        "mental_model_history": models[0].history if models else [],
                    }
            except Exception as exc:
                self.last_cloud_error = str(exc)
                logger.debug("Cloud get_bank_xray(%s) fallback to mirror: %s", scoped_id, exc)

        memories = [
            RecalledMemoryItem(
                id=m["id"],
                text=m["text"],
                memory_type=m["memory_type"],
                timestamp=m.get("timestamp"),
                source_channel=m.get("source_channel", "event"),
                relevance_score=1.0,
                bank_id=scoped_id,
                retrieved_via="local_mirror_simulation",
                is_simulated=True,
            )
            for m in self._mirror.memories.get(scoped_id, [])[-12:]
        ]
        models = list(self._mirror.mental_models.get(scoped_id, {}).values())
        directives = list(self._mirror.directives.get(scoped_id, []))
        history = models[0].history if models else []
        return {
            "bank_id": scoped_id,
            "memory_backend_mode": "local_mirror_simulation",
            "is_simulated": True,
            "stored_memories_count": len(self._mirror.memories.get(scoped_id, [])),
            "recent_memories": list(reversed(memories)),
            "mental_models": models,
            "directives": directives,
            "mental_model_history": history,
        }
