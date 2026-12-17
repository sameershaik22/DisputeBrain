"""
Stdio JSON-RPC MCP Bridge for Band AI Desktop (band.ai).
Allows Band AI agents inside a room to call DisputeBrain tools directly:
  - disputebrain_investigate_dispute
  - disputebrain_retain_event
  - disputebrain_bank_xray
  - disputebrain_run_benchmark
  - disputebrain_approve_dispute
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

# Ensure `backend/` is importable even when Band AI Desktop launches from repo root
_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.data.dispute_scenarios import PROGRESSIVE_DISPUTES  # noqa: E402
from app.models.schemas import MerchantEvent  # noqa: E402
from app.services.container import memory_service, security_service, solver_agent  # noqa: E402

TOOLS = [
    {
        "name": "disputebrain_investigate_dispute",
        "description": "Investigate a chargeback ID (e.g. DSP-2026-030) using Hindsight recall+reflect, Forensics, and Independent Critic.",
        "inputSchema": {
            "type": "object",
            "properties": {"dispute_id": {"type": "string"}, "tenant_id": {"type": "string"}},
            "required": ["dispute_id"],
        },
    },
    {
        "name": "disputebrain_retain_event",
        "description": "Retain a new merchant event (order, carrier_pod, support_chat, telemetry) into Hindsight with prompt-injection screening.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "event_id": {"type": "string"},
                "channel": {"type": "string"},
                "customer_email": {"type": "string"},
                "summary": {"type": "string"},
                "entity_tags": {"type": "array", "items": {"type": "string"}},
                "tenant_id": {"type": "string"},
            },
            "required": ["event_id", "channel", "customer_email", "summary"],
        },
    },
    {
        "name": "disputebrain_bank_xray",
        "description": "Inspect Hindsight Mental Models, History, and Directives for a bank (issuer_chase, issuer_amex, issuer_stripe).",
        "inputSchema": {
            "type": "object",
            "properties": {"bank_id": {"type": "string"}, "tenant_id": {"type": "string"}},
            "required": ["bank_id"],
        },
    },
    {
        "name": "disputebrain_run_benchmark",
        "description": "Run the 3-way ablation benchmark (Stateless vs Retrieval-Only vs Full Hindsight) across 30 + unseen cases.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "disputebrain_approve_dispute",
        "description": "Persist a Band AI Human-in-the-Loop approval bound to the current evidence SHA-256 hash.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "dispute_id": {"type": "string"},
                "issuer_bank": {"type": "string"},
                "amount_usd": {"type": "number"},
                "evidence_hash": {"type": "string"},
                "approver": {"type": "string"},
            },
            "required": ["dispute_id", "issuer_bank", "amount_usd", "evidence_hash"],
        },
    },
]


def _handle_call(name: str, args: dict) -> dict:
    tenant_id = args.get("tenant_id", "tenant_acme")
    if name == "disputebrain_investigate_dispute":
        did = args.get("dispute_id", "DSP-2026-030")
        case = next((d for d in PROGRESSIVE_DISPUTES if d.dispute_id == did), PROGRESSIVE_DISPUTES[-1])
        return solver_agent.solve_comparison(case, run_learning=True, tenant_id=tenant_id).model_dump()
    if name == "disputebrain_retain_event":
        sanitized, flagged = security_service.sanitize_prompt_injection(args["summary"])
        ev = MerchantEvent(
            event_id=args["event_id"],
            timestamp="2026-12-17T12:00:00Z",
            channel=args["channel"],
            customer_email=args["customer_email"],
            entity_tags=args.get("entity_tags", []),
            summary=sanitized,
        )
        count = memory_service.seed_merchant_events([ev], tenant_id=tenant_id)
        security_service.record_audit(
            action="mcp_retain_event",
            actor_role="ops_lead",
            tenant_id=tenant_id,
            resource_id=ev.event_id,
            details=f"channel={ev.channel} injection_flagged={flagged}",
        )
        return {"retained": count, "event_id": ev.event_id, "injection_sanitized": flagged}
    if name == "disputebrain_bank_xray":
        solver_agent.ensure_seeded(tenant_id=tenant_id)
        return memory_service.get_bank_xray(args.get("bank_id", "issuer_chase"), tenant_id=tenant_id)
    if name == "disputebrain_run_benchmark":
        return solver_agent.run_learning_curve_simulation(reset_first=True).model_dump()
    if name == "disputebrain_approve_dispute":
        return memory_service.record_human_approval(
            dispute_id=args["dispute_id"],
            issuer_bank=args["issuer_bank"],
            amount_usd=float(args["amount_usd"]),
            approver=args.get("approver", "Band MCP Ops Lead"),
            evidence_hash=args["evidence_hash"],
            tenant_id=tenant_id,
        )
    raise ValueError(f"Unknown tool: {name}")


def process_rpc_line(raw_line: str) -> str:
    req = json.loads(raw_line)
    req_id = req.get("id")
    method = req.get("method")
    try:
        if method == "initialize":
            res: dict = {
                "protocolVersion": "2024-11-05",
                "capabilities": {"tools": {}},
                "serverInfo": {"name": "disputebrain-mcp", "version": "0.2.0"},
            }
        elif method == "tools/list":
            res = {"tools": TOOLS}
        elif method == "tools/call":
            params = req.get("params", {})
            payload = _handle_call(params["name"], params.get("arguments", {}))
            res = {"content": [{"type": "text", "text": json.dumps(payload)}]}
        else:
            return json.dumps(
                {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Method not found: {method}"}}
            )
        return json.dumps({"jsonrpc": "2.0", "id": req_id, "result": res})
    except Exception as exc:
        return json.dumps({"jsonrpc": "2.0", "id": req_id, "error": {"code": -32603, "message": str(exc)}})


def main() -> None:
    while True:
        raw = sys.stdin.readline()
        if not raw:
            break
        stripped = raw.strip()
        if not stripped:
            continue
        sys.stdout.write(process_rpc_line(stripped) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
