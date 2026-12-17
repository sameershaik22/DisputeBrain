from pathlib import Path

from fastapi import FastAPI, Header
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import disputes, memory
from app.services.container import groq_service, memory_service, security_service

app = FastAPI(
    title="DisputeBrain API",
    description="Closed-Loop Chargeback & Friendly-Fraud Defense Agent powered by Hindsight Memory",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(disputes.router)
app.include_router(memory.router)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "memory_backend_mode": memory_service.backend_mode,
        "is_simulated_memory": memory_service.backend_mode != "hindsight_cloud",
        "groq_live": groq_service.is_live,
        "llm_provider": groq_service.active_provider_name,
    }


@app.get("/api/integrations/health")
def integrations_health(probe_live: bool = False) -> dict:
    """
    Reports honest integration status for Hindsight Cloud, LLM Providers, Band AI MCP,
    and simulated subsystems. Set probe_live=true to verify remote endpoints.
    """
    hindsight_status = (
        memory_service.verify_connectivity()
        if probe_live
        else {
            "configured": bool(settings.hindsight_api_key),
            "live_verified": False,
            "mode": memory_service.backend_mode,
            "reason": "Ready (set probe_live=true to verify remote handshake)" if settings.hindsight_api_key else "HINDSIGHT_API_KEY missing in .env; running local_mirror_simulation",
        }
    )
    groq_status = (
        groq_service.verify_connectivity()
        if probe_live
        else {
            "configured": groq_service.is_live,
            "live_verified": False,
            "provider": groq_service.active_provider_name,
            "reasoning_model": settings.groq_reasoning_model,
            "fast_model": settings.groq_fast_model,
            "reason": "Ready" if groq_service.is_live else "No LLM API key set in .env; running deterministic fallback",
        }
    )
    mcp_path = Path(__file__).resolve().parents[1] / "band_mcp_server.py"
    return {
        "hindsight": hindsight_status,
        "groq": groq_status,
        "band_mcp": {
            "configured": mcp_path.exists(),
            "entrypoint": "backend/band_mcp_server.py",
            "config_file": "band.config.json",
        },
        "adjudicator": {
            "mode": "simulated_bank_rules",
            "is_simulated": True,
            "note": "Deterministic Chase/Amex/Stripe rules simulator (not live card network).",
        },
        "security": {
            "rbac_enabled": True,
            "tenant_isolation": True,
            "pii_redaction": True,
            "prompt_injection_shield": True,
            "approval_hash_integrity": True,
        },
    }


@app.get("/api/security/audit-log")
def get_audit_log(
    x_tenant_id: str | None = Header(default="tenant_acme"),
    x_user_role: str | None = Header(default="ops_lead"),
) -> dict:
    tenant = security_service.normalize_tenant(x_tenant_id)
    security_service.enforce_rbac(x_user_role, "read", tenant, "audit_log")
    return {
        "tenant_id": tenant,
        "entries": security_service.get_audit_log(tenant_id=tenant),
    }
