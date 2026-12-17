from fastapi import APIRouter, Header, HTTPException

from app.data.dispute_scenarios import HERO_DISPUTE, PROGRESSIVE_DISPUTES
from app.models.schemas import (
    ApprovalRequest,
    ApprovalResponse,
    DisputeCase,
    DisputeComparisonResponse,
    SimulationResponse,
)
from app.services.container import memory_service, security_service, solver_agent

router = APIRouter(prefix="/api/disputes", tags=["disputes"])


@router.get("", response_model=list[DisputeCase])
def list_disputes() -> list[DisputeCase]:
    """List all 30 synthetic chargeback scenarios (including the Hero Case)."""
    return PROGRESSIVE_DISPUTES


@router.get("/history")
def get_case_history(
    x_tenant_id: str | None = Header(default="tenant_acme"),
) -> list[dict]:
    """Return recent investigation execution history scoped to the current tenant."""
    tenant = security_service.normalize_tenant(x_tenant_id)
    return [c for c in reversed(solver_agent.case_history) if c.get("tenant_id") == tenant]


@router.get("/approvals")
def list_tenant_approvals(
    x_tenant_id: str | None = Header(default="tenant_acme"),
) -> list[dict]:
    """Return persisted approvals with evidence-hash staleness checks."""
    tenant = security_service.normalize_tenant(x_tenant_id)
    records = memory_service.list_approvals(tenant_id=tenant)
    latest_hashes = {c["dispute_id"]: c["evidence_hash"] for c in solver_agent.case_history if c.get("tenant_id") == tenant}
    enriched = []
    for rec in records:
        cur_hash = latest_hashes.get(rec["dispute_id"], rec["approved_evidence_hash"])
        enriched.append(
            {
                **rec,
                "current_evidence_hash": cur_hash,
                "is_stale": cur_hash != rec["approved_evidence_hash"],
                "status": "stale_reapproval_required" if cur_hash != rec["approved_evidence_hash"] else "approved",
            }
        )
    return list(reversed(enriched))


@router.post("/hero", response_model=DisputeComparisonResponse)
def solve_hero_case(
    bootstrap_history: bool = True,
    x_tenant_id: str | None = Header(default="tenant_acme"),
    x_user_role: str | None = Header(default="ops_lead"),
) -> DisputeComparisonResponse:
    """
    One-click demo endpoint: warms up the 29 prior cases and compares
    Stateless (Memory OFF) vs. Hindsight Memory ON on the $2,400 Hero Case.
    """
    tenant = security_service.normalize_tenant(x_tenant_id)
    role = security_service.enforce_rbac(x_user_role, "investigate", tenant, HERO_DISPUTE.dispute_id)
    if bootstrap_history:
        solver_agent.run_learning_curve_simulation(reset_first=True, tenant_id=tenant)
    return solver_agent.solve_comparison(HERO_DISPUTE, run_learning=True, tenant_id=tenant, actor_role=role)


@router.post("/solve/{dispute_id}", response_model=DisputeComparisonResponse)
def solve_specific_dispute(
    dispute_id: str,
    x_tenant_id: str | None = Header(default="tenant_acme"),
    x_user_role: str | None = Header(default="ops_lead"),
) -> DisputeComparisonResponse:
    """Run Before/After comparison for any dispute ID in the scenario list."""
    tenant = security_service.normalize_tenant(x_tenant_id)
    role = security_service.enforce_rbac(x_user_role, "investigate", tenant, dispute_id)
    match = next((d for d in PROGRESSIVE_DISPUTES if d.dispute_id == dispute_id), None)
    if match is None:
        raise HTTPException(status_code=404, detail=f"Dispute {dispute_id} not found")
    return solver_agent.solve_comparison(match, run_learning=True, tenant_id=tenant, actor_role=role)


@router.post("/solve-custom", response_model=DisputeComparisonResponse)
def solve_custom_dispute(
    dispute: DisputeCase,
    x_tenant_id: str | None = Header(default="tenant_acme"),
    x_user_role: str | None = Header(default="ops_lead"),
) -> DisputeComparisonResponse:
    """Evaluate a custom user-submitted dispute against Hindsight memory."""
    tenant = security_service.normalize_tenant(x_tenant_id)
    role = security_service.enforce_rbac(x_user_role, "investigate", tenant, dispute.dispute_id)
    return solver_agent.solve_comparison(dispute, run_learning=True, tenant_id=tenant, actor_role=role)


@router.post("/simulate-curve", response_model=SimulationResponse)
def simulate_learning_curve(
    reset_first: bool = True,
    x_tenant_id: str | None = Header(default="tenant_acme"),
    x_user_role: str | None = Header(default="ops_lead"),
) -> SimulationResponse:
    """Execute the 30-dispute + 6 unseen holdout 3-way ablation benchmark."""
    tenant = security_service.normalize_tenant(x_tenant_id)
    security_service.enforce_rbac(x_user_role, "read", tenant, "benchmark_30")
    return solver_agent.run_learning_curve_simulation(reset_first=reset_first, tenant_id=tenant)


@router.post("/approve", response_model=ApprovalResponse)
def approve_dispute_submission(
    payload: ApprovalRequest,
    x_tenant_id: str | None = Header(default="tenant_acme"),
    x_user_role: str | None = Header(default="ops_lead"),
) -> ApprovalResponse:
    """Persist a Band AI Human-in-the-Loop approval bound to evidence_hash (requires ops_lead/admin)."""
    tenant = security_service.normalize_tenant(x_tenant_id)
    role = security_service.enforce_rbac(x_user_role, "approve", tenant, payload.dispute_id)
    res = memory_service.record_human_approval(
        dispute_id=payload.dispute_id,
        issuer_bank=payload.issuer_bank,
        amount_usd=payload.amount_usd,
        approver=f"{payload.approver} ({role})",
        evidence_hash=payload.evidence_hash,
        tenant_id=tenant,
    )
    security_service.record_audit(
        action="human_approval",
        actor_role=role,
        tenant_id=tenant,
        resource_id=payload.dispute_id,
        details=f"bank={payload.issuer_bank} hash={payload.evidence_hash} version={res['approval_version']}",
    )
    return ApprovalResponse(**res)
