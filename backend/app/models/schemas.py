from typing import Literal
from pydantic import BaseModel, Field


IssuerBank = Literal["chase", "amex", "stripe"]


class MerchantEvent(BaseModel):
    """A single raw event in the merchant's multi-channel history."""

    event_id: str
    timestamp: str
    channel: Literal["order", "carrier_pod", "support_chat", "telemetry"]
    customer_email: str
    entity_tags: list[str] = Field(default_factory=list)
    summary: str


class DisputeCase(BaseModel):
    """Chargeback or payment dispute submitted for defense."""

    dispute_id: str
    day_index: int
    order_id: str
    customer_name: str
    customer_email: str
    amount_usd: float
    issuer_bank: IssuerBank
    reason_code: str
    reason_label: str
    claim_text: str
    dispute_date: str
    is_hero_case: bool = False
    is_unseen_holdout: bool = False


class RecalledMemoryItem(BaseModel):
    """A memory fragment retrieved by Hindsight recall() with full provenance."""

    id: str
    text: str
    memory_type: str
    timestamp: str | None = None
    source_channel: str = "event"
    relevance_score: float = 0.0
    bank_id: str = "merchant_acme_events"
    retrieved_via: Literal["hindsight_cloud_recall", "local_mirror_simulation"] = "local_mirror_simulation"
    is_simulated: bool = True


class EntityGraphNode(BaseModel):
    """Node in the visual forensic entity-link graph."""

    id: str
    label: str
    kind: Literal["buyer", "alt_account", "device", "pod", "ticket", "telemetry"]


class EntityGraphEdge(BaseModel):
    """Relationship edge connecting recalled cross-channel evidence."""

    source: str
    target: str
    relation: str


class EntityLinkAssessment(BaseModel):
    """Cross-account entity link with confidence and benign alternative explanations."""

    primary_entity: str
    linked_entity: str
    link_signals: list[str] = Field(default_factory=list)
    relationship_confidence: float
    corroboration_status: Literal["corroborated", "circumstantial_only"]
    alternative_explanations: list[str] = Field(default_factory=list)
    source_refs: list[str] = Field(default_factory=list)


class TimelineEntry(BaseModel):
    """Chronological forensic timeline entry."""

    event_id: str
    timestamp: str
    channel: str
    delta_days_from_order: int | None = None
    summary: str
    forensic_significance: str
    provenance: str


class ContradictionFinding(BaseModel):
    """Explicit claim vs. evidence contradiction."""

    claim: str
    contradicting_evidence: str
    severity: Literal["high", "medium", "low"]
    source_refs: list[str] = Field(default_factory=list)


class EvidenceQualityAssessment(BaseModel):
    """Overall quality assessment of available dispute evidence."""

    overall_quality: Literal["high", "medium", "low"]
    quality_score: int
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)


class ForensicInvestigation(BaseModel):
    """Structured investigation intelligence for a dispute."""

    entity_links: list[EntityLinkAssessment] = Field(default_factory=list)
    timeline: list[TimelineEntry] = Field(default_factory=list)
    contradictions: list[ContradictionFinding] = Field(default_factory=list)
    missing_evidence: list[str] = Field(default_factory=list)
    evidence_quality: EvidenceQualityAssessment
    recommendations: list[str] = Field(default_factory=list)


class CriticAssessment(BaseModel):
    """Output of the Independent Critic Agent challenging unsupported claims."""

    verdict: Literal["APPROVED", "REVISE_REQUIRED", "ESCALATE_HUMAN"]
    unsupported_claims: list[str] = Field(default_factory=list)
    overclaimed_identity_links: list[str] = Field(default_factory=list)
    alternative_explanations: list[str] = Field(default_factory=list)
    critic_summary: str
    execution_mode: str


class BandRoomMessage(BaseModel):
    """Runtime multi-agent collaboration message reflecting actual agent execution."""

    agent: str
    role: str
    mentions: list[str] = Field(default_factory=list)
    message: str
    timestamp: str
    requires_human_gate: bool = False
    execution_mode: Literal["real_execution", "simulated_orchestration"] = "real_execution"


class TraceStep(BaseModel):
    """Real execution telemetry for Hindsight, Groq, Critic, and Adjudicator calls."""

    step: str
    target: str
    operation: str
    duration_ms: float
    backend: str
    summary: str


class ApprovalRequest(BaseModel):
    """Payload for persisting a Band AI Human-in-the-Loop approval into Hindsight."""

    dispute_id: str
    issuer_bank: IssuerBank
    amount_usd: float
    evidence_hash: str
    approver: str = "Human Ops Lead"


class ApprovalRecord(BaseModel):
    """Tracked approval state including version & hash integrity."""

    dispute_id: str
    tenant_id: str
    bank_id: str
    approver: str
    approved_at: str
    approved_evidence_hash: str
    current_evidence_hash: str
    approval_version: int
    is_stale: bool
    status: Literal["approved", "stale_reapproval_required", "pending"]
    receipt: str


class ApprovalResponse(BaseModel):
    """Persisted approval receipt from Hindsight memory."""

    status: Literal["approved"]
    dispute_id: str
    tenant_id: str
    bank_id: str
    approved_at: str
    approved_evidence_hash: str
    approval_version: int
    memory_backend_mode: Literal["hindsight_cloud", "local_mirror_simulation"]
    receipt: str


class MentalModelHistoryEntry(BaseModel):
    """Historical snapshot of a Hindsight Mental Model revision."""

    version: int
    updated_at: str
    trigger_dispute_id: str
    delta_summary: str
    content: str


class MentalModelSnapshot(BaseModel):
    """Pre-computed Hindsight Mental Model state for an issuer bank."""

    bank_id: str
    name: str
    content: str
    version: int = 1
    updated_at: str
    history: list[MentalModelHistoryEntry] = Field(default_factory=list)


class DirectiveItem(BaseModel):
    """Persistent operational rule enforced during Hindsight reflect()."""

    id: str
    bank_id: str
    rule: str
    learned_from: str
    created_at: str
    validated: bool = True
    validation_reason: str = "Actionable formatting/evidence constraint verified"
    times_applied: int = 0


class EvidenceDossier(BaseModel):
    """Generated chargeback rebuttal packet."""

    mode: Literal["stateless", "hindsight_memory"]
    executive_summary: str
    evidence_sections: list[dict[str, str]]
    cited_clues: list[str]
    applied_directives: list[str]
    confidence_score: int
    llm_provider_used: str
    evidence_hash: str = ""
    fallback_triggered: bool = False


class BankVerdict(BaseModel):
    """Adjudication result from the Simulated Bank Rules Engine."""

    won: bool
    status: Literal["WON", "LOST"]
    amount_recovered_usd: float
    score: int
    passed_checks: list[str]
    rejection_reasons: list[str]
    is_simulated: bool = True
    simulation_note: str = "Simulated deterministic issuer rules engine (not a live bank decision)."


class DisputeComparisonResponse(BaseModel):
    """Complete side-by-side comparison + Forensics + Critic + Memory X-Ray + Band AI Room."""

    dispute: DisputeCase
    tenant_id: str = "tenant_acme"
    evidence_hash: str
    approval_status: ApprovalRecord | None = None
    stateless_dossier: EvidenceDossier
    stateless_verdict: BankVerdict
    memory_dossier: EvidenceDossier
    memory_verdict: BankVerdict
    forensic_investigation: ForensicInvestigation
    critic_assessment: CriticAssessment
    recalled_memories: list[RecalledMemoryItem]
    graph_nodes: list[EntityGraphNode] = Field(default_factory=list)
    graph_edges: list[EntityGraphEdge] = Field(default_factory=list)
    band_room_messages: list[BandRoomMessage] = Field(default_factory=list)
    execution_trace: list[TraceStep] = Field(default_factory=list)
    mental_model_before: MentalModelSnapshot
    mental_model_after: MentalModelSnapshot
    active_directives: list[DirectiveItem]
    postmortem_note: str
    memory_backend_mode: Literal["hindsight_cloud", "local_mirror_simulation"]
    is_simulated_adjudication: bool = True
    injection_flagged: bool = False


class SimulationPoint(BaseModel):
    """Single checkpoint along the 30-dispute learning curve + ablation comparison."""

    dispute_number: int
    dispute_id: str
    issuer_bank: IssuerBank
    reason_code: str
    amount_usd: float
    stateless_won: bool
    retrieval_only_won: bool
    memory_won: bool
    cumulative_stateless_win_rate: float
    cumulative_retrieval_only_win_rate: float
    cumulative_memory_win_rate: float
    cumulative_stateless_recovered_usd: float
    cumulative_retrieval_only_recovered_usd: float
    cumulative_memory_recovered_usd: float
    learned_rule: str | None = None


class AblationTrackMetrics(BaseModel):
    """Reproducible evaluation metrics for one ablation configuration."""

    track_name: Literal["Stateless LLM", "Hindsight Retrieval Only", "Full Hindsight Loop"]
    simulated_win_rate: float
    simulated_recovered_usd: float
    evidence_precision: float
    evidence_recall: float
    entity_link_accuracy: float
    unsupported_claim_rate: float
    investigation_completeness: float
    retrieval_relevance: float


class SimulationResponse(BaseModel):
    """Full 30-dispute + unseen holdout ablation benchmark report."""

    total_disputes: int
    unseen_holdout_count: int
    stateless_win_rate: float
    retrieval_only_win_rate: float
    memory_win_rate: float
    unseen_stateless_win_rate: float
    unseen_retrieval_only_win_rate: float
    unseen_memory_win_rate: float
    stateless_recovered_usd: float
    retrieval_only_recovered_usd: float
    memory_recovered_usd: float
    ablation_tracks: list[AblationTrackMetrics]
    points: list[SimulationPoint]
    final_mental_models: list[MentalModelSnapshot]
    final_directives: list[DirectiveItem]
    memory_backend_mode: Literal["hindsight_cloud", "local_mirror_simulation"]
    is_simulated_benchmark: bool = True
    simulation_disclaimer: str = (
        "Simulated benchmark using synthetic merchant events and deterministic issuer rules; "
        "simulated win rates and dollar recovery do not represent live card-network outcomes."
    )


class MemoryXRayResponse(BaseModel):
    """Live inspection payload for a specific Hindsight memory bank."""

    bank_id: str
    memory_backend_mode: Literal["hindsight_cloud", "local_mirror_simulation"]
    is_simulated: bool
    stored_memories_count: int
    recent_memories: list[RecalledMemoryItem]
    mental_models: list[MentalModelSnapshot]
    directives: list[DirectiveItem]
    mental_model_history: list[MentalModelHistoryEntry] = Field(default_factory=list)
