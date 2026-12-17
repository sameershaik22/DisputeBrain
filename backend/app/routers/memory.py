from fastapi import APIRouter, Header

from app.models.schemas import MemoryXRayResponse, MerchantEvent
from app.services.container import memory_service, security_service, solver_agent

router = APIRouter(prefix="/api/memory", tags=["memory"])


@router.post("/seed")
def seed_demo_events(
    x_tenant_id: str | None = Header(default="tenant_acme"),
    x_user_role: str | None = Header(default="ops_lead"),
) -> dict:
    """Seed the 45-day realistic merchant telemetry into Hindsight."""
    tenant = security_service.normalize_tenant(x_tenant_id)
    role = security_service.enforce_rbac(x_user_role, "retain", tenant, "seed_events")
    count = solver_agent.ensure_seeded(tenant_id=tenant)
    security_service.record_audit("seed_events", role, tenant, "merchant_acme_events", f"count={count}")
    return {
        "status": "seeded",
        "tenant_id": tenant,
        "events_retained": count,
        "memory_backend_mode": memory_service.backend_mode,
        "is_simulated": memory_service.backend_mode != "hindsight_cloud",
    }


@router.post("/retain-event")
def retain_custom_event(
    event: MerchantEvent,
    x_tenant_id: str | None = Header(default="tenant_acme"),
    x_user_role: str | None = Header(default="ops_lead"),
) -> dict:
    """Retain a live incoming merchant event with prompt-injection screening & audit logging."""
    tenant = security_service.normalize_tenant(x_tenant_id)
    role = security_service.enforce_rbac(x_user_role, "retain", tenant, event.event_id)
    sanitized_summary, flagged = security_service.sanitize_prompt_injection(event.summary)
    clean_event = event.model_copy(update={"summary": sanitized_summary})
    count = memory_service.seed_merchant_events([clean_event], tenant_id=tenant)
    security_service.record_audit(
        action="retain_event",
        actor_role=role,
        tenant_id=tenant,
        resource_id=event.event_id,
        details=f"channel={event.channel} injection_flagged={flagged}",
    )
    return {
        "status": "retained",
        "tenant_id": tenant,
        "events_retained": count,
        "event_id": event.event_id,
        "injection_flagged": flagged,
        "memory_backend_mode": memory_service.backend_mode,
        "is_simulated": memory_service.backend_mode != "hindsight_cloud",
    }


@router.get("/xray/{bank_id}", response_model=MemoryXRayResponse)
def get_bank_xray(
    bank_id: str,
    x_tenant_id: str | None = Header(default="tenant_acme"),
    x_user_role: str | None = Header(default="ops_lead"),
) -> MemoryXRayResponse:
    """Inspect stored memories, Mental Models, History, and Directives for a tenant-scoped Hindsight bank."""
    tenant = security_service.normalize_tenant(x_tenant_id)
    security_service.enforce_rbac(x_user_role, "read", tenant, bank_id)
    solver_agent.ensure_seeded(tenant_id=tenant)
    data = memory_service.get_bank_xray(bank_id, tenant_id=tenant)
    return MemoryXRayResponse(**data)
