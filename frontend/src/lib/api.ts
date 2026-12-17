export type IssuerBank = "chase" | "amex" | "stripe";
export type UserRole = "viewer" | "analyst" | "ops_lead" | "admin";

export interface MerchantEvent {
  event_id: string;
  timestamp: string;
  channel: "order" | "carrier_pod" | "support_chat" | "telemetry";
  customer_email: string;
  entity_tags: string[];
  summary: string;
}

export interface DisputeCase {
  dispute_id: string;
  day_index: number;
  order_id: string;
  customer_name: string;
  customer_email: string;
  amount_usd: number;
  issuer_bank: IssuerBank;
  reason_code: string;
  reason_label: string;
  claim_text: string;
  dispute_date: string;
  is_hero_case: boolean;
  is_unseen_holdout?: boolean;
}

export interface RecalledMemoryItem {
  id: string;
  text: string;
  memory_type: string;
  timestamp: string | null;
  source_channel: string;
  relevance_score: number;
  bank_id: string;
  retrieved_via: "hindsight_cloud_recall" | "local_mirror_simulation";
  is_simulated: boolean;
}

export interface EntityGraphNode {
  id: string;
  label: string;
  kind: "buyer" | "alt_account" | "device" | "pod" | "ticket" | "telemetry";
}

export interface EntityGraphEdge {
  source: string;
  target: string;
  relation: string;
}

export interface EntityLinkAssessment {
  primary_entity: string;
  linked_entity: string;
  link_signals: string[];
  relationship_confidence: number;
  corroboration_status: "corroborated" | "circumstantial_only";
  alternative_explanations: string[];
  source_refs: string[];
}

export interface ContradictionFinding {
  claim: string;
  contradicting_evidence: string;
  severity: "high" | "medium" | "low";
  source_refs: string[];
}

export interface EvidenceQualityAssessment {
  overall_quality: "high" | "medium" | "low";
  quality_score: number;
  strengths: string[];
  weaknesses: string[];
}

export interface ForensicInvestigation {
  entity_links: EntityLinkAssessment[];
  timeline: {
    event_id: string;
    timestamp: string;
    channel: string;
    delta_days_from_order: number | null;
    summary: string;
    forensic_significance: string;
    provenance: string;
  }[];
  contradictions: ContradictionFinding[];
  missing_evidence: string[];
  evidence_quality: EvidenceQualityAssessment;
  recommendations: string[];
}

export interface CriticAssessment {
  verdict: "APPROVED" | "REVISE_REQUIRED" | "ESCALATE_HUMAN";
  unsupported_claims: string[];
  overclaimed_identity_links: string[];
  alternative_explanations: string[];
  critic_summary: string;
  execution_mode: string;
}

export interface BandRoomMessage {
  agent: string;
  role: string;
  mentions: string[];
  message: string;
  timestamp: string;
  requires_human_gate: boolean;
  execution_mode: "real_execution" | "simulated_orchestration";
}

export interface TraceStep {
  step: string;
  target: string;
  operation: string;
  duration_ms: number;
  backend: string;
  summary: string;
}

export interface ApprovalRecord {
  dispute_id: string;
  tenant_id: string;
  bank_id: string;
  approver: string;
  approved_at: string;
  approved_evidence_hash: string;
  current_evidence_hash: string;
  approval_version: number;
  is_stale: boolean;
  status: "approved" | "stale_reapproval_required" | "pending";
  receipt: string;
}

export interface ApprovalResponse {
  status: "approved";
  dispute_id: string;
  tenant_id: string;
  bank_id: string;
  approved_at: string;
  approved_evidence_hash: string;
  approval_version: number;
  memory_backend_mode: "hindsight_cloud" | "local_mirror_simulation";
  receipt: string;
}

export interface MentalModelHistoryEntry {
  version: number;
  updated_at: string;
  trigger_dispute_id: string;
  delta_summary: string;
  content: string;
}

export interface MentalModelSnapshot {
  bank_id: string;
  name: string;
  content: string;
  version: number;
  updated_at: string;
  history: MentalModelHistoryEntry[];
}

export interface DirectiveItem {
  id: string;
  bank_id: string;
  rule: string;
  learned_from: string;
  created_at: string;
  validated: boolean;
  validation_reason: string;
  times_applied: number;
}

export interface EvidenceDossier {
  mode: "stateless" | "hindsight_memory";
  executive_summary: string;
  evidence_sections: { title: string; content: string }[];
  cited_clues: string[];
  applied_directives: string[];
  confidence_score: number;
  llm_provider_used: string;
  evidence_hash: string;
  fallback_triggered: boolean;
}

export interface BankVerdict {
  won: boolean;
  status: "WON" | "LOST";
  amount_recovered_usd: number;
  score: number;
  passed_checks: string[];
  rejection_reasons: string[];
  is_simulated: boolean;
  simulation_note: string;
}

export interface DisputeComparisonResponse {
  dispute: DisputeCase;
  tenant_id: string;
  evidence_hash: string;
  approval_status: ApprovalRecord | null;
  stateless_dossier: EvidenceDossier;
  stateless_verdict: BankVerdict;
  memory_dossier: EvidenceDossier;
  memory_verdict: BankVerdict;
  forensic_investigation: ForensicInvestigation;
  critic_assessment: CriticAssessment;
  recalled_memories: RecalledMemoryItem[];
  graph_nodes: EntityGraphNode[];
  graph_edges: EntityGraphEdge[];
  band_room_messages: BandRoomMessage[];
  execution_trace: TraceStep[];
  mental_model_before: MentalModelSnapshot;
  mental_model_after: MentalModelSnapshot;
  active_directives: DirectiveItem[];
  postmortem_note: string;
  memory_backend_mode: "hindsight_cloud" | "local_mirror_simulation";
  is_simulated_adjudication: boolean;
  injection_flagged: boolean;
}

export interface SimulationPoint {
  dispute_number: number;
  dispute_id: string;
  issuer_bank: IssuerBank;
  reason_code: string;
  amount_usd: number;
  stateless_won: boolean;
  retrieval_only_won: boolean;
  memory_won: boolean;
  cumulative_stateless_win_rate: number;
  cumulative_retrieval_only_win_rate: number;
  cumulative_memory_win_rate: number;
  cumulative_stateless_recovered_usd: number;
  cumulative_retrieval_only_recovered_usd: number;
  cumulative_memory_recovered_usd: number;
  learned_rule: string | null;
}

export interface AblationTrackMetrics {
  track_name: "Stateless LLM" | "Hindsight Retrieval Only" | "Full Hindsight Loop";
  simulated_win_rate: number;
  simulated_recovered_usd: number;
  evidence_precision: number;
  evidence_recall: number;
  entity_link_accuracy: number;
  unsupported_claim_rate: number;
  investigation_completeness: number;
  retrieval_relevance: number;
}

export interface SimulationResponse {
  total_disputes: number;
  unseen_holdout_count: number;
  stateless_win_rate: number;
  retrieval_only_win_rate: number;
  memory_win_rate: number;
  unseen_stateless_win_rate: number;
  unseen_retrieval_only_win_rate: number;
  unseen_memory_win_rate: number;
  stateless_recovered_usd: number;
  retrieval_only_recovered_usd: number;
  memory_recovered_usd: number;
  ablation_tracks: AblationTrackMetrics[];
  points: SimulationPoint[];
  final_mental_models: MentalModelSnapshot[];
  final_directives: DirectiveItem[];
  memory_backend_mode: "hindsight_cloud" | "local_mirror_simulation";
  is_simulated_benchmark: boolean;
  simulation_disclaimer: string;
}

export interface MemoryXRayResponse {
  bank_id: string;
  memory_backend_mode: "hindsight_cloud" | "local_mirror_simulation";
  is_simulated: boolean;
  stored_memories_count: number;
  recent_memories: RecalledMemoryItem[];
  mental_models: MentalModelSnapshot[];
  directives: DirectiveItem[];
  mental_model_history: MentalModelHistoryEntry[];
}

export interface IntegrationsHealth {
  hindsight: { configured: boolean; live_verified: boolean; mode: string; reason?: string; version?: string };
  groq: {
    configured: boolean;
    live_verified: boolean;
    provider?: string;
    model?: string;
    reasoning_model?: string;
    fast_model?: string;
    reason?: string;
  };
  band_mcp: { configured: boolean; entrypoint: string; config_file: string };
  adjudicator: { mode: string; is_simulated: boolean; note: string };
  security: {
    rbac_enabled: boolean;
    tenant_isolation: boolean;
    pii_redaction: boolean;
    prompt_injection_shield: boolean;
    approval_hash_integrity: boolean;
  };
}

export interface AuditEntry {
  seq: number;
  timestamp: string;
  tenant_id: string;
  actor_role: string;
  action: string;
  resource_id: string;
  details: string;
  prev_hash: string;
  entry_hash: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function request<T>(
  path: string,
  options?: RequestInit,
  auth?: { tenantId?: string; role?: UserRole }
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Tenant-ID": auth?.tenantId || "tenant_acme",
      "X-User-Role": auth?.role || "ops_lead",
      ...(options?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () =>
    request<{
      status: string;
      memory_backend_mode: string;
      is_simulated_memory: boolean;
      groq_live: boolean;
      llm_provider?: string;
    }>("/health"),
  integrationsHealth: (probeLive = false) =>
    request<IntegrationsHealth>(`/api/integrations/health?probe_live=${probeLive}`),
  listDisputes: () => request<DisputeCase[]>("/api/disputes"),
  getCaseHistory: (tenantId = "tenant_acme") =>
    request<Array<{
      dispute_id: string;
      order_id: string;
      amount_usd: number;
      issuer_bank: string;
      critic_verdict: string;
      sim_status: string;
      evidence_hash: string;
      approval_status: string;
      timestamp: string;
    }>>("/api/disputes/history", undefined, { tenantId }),
  listApprovals: (tenantId = "tenant_acme") =>
    request<ApprovalRecord[]>("/api/disputes/approvals", undefined, { tenantId }),
  getAuditLog: (tenantId = "tenant_acme") =>
    request<{ tenant_id: string; entries: AuditEntry[] }>("/api/security/audit-log", undefined, { tenantId }),
  runHeroCase: (bootstrap = true, auth?: { tenantId?: string; role?: UserRole }) =>
    request<DisputeComparisonResponse>(`/api/disputes/hero?bootstrap_history=${bootstrap}`, { method: "POST" }, auth),
  solveDispute: (disputeId: string, auth?: { tenantId?: string; role?: UserRole }) =>
    request<DisputeComparisonResponse>(`/api/disputes/solve/${encodeURIComponent(disputeId)}`, { method: "POST" }, auth),
  solveCustomDispute: (dispute: DisputeCase, auth?: { tenantId?: string; role?: UserRole }) =>
    request<DisputeComparisonResponse>("/api/disputes/solve-custom", { method: "POST", body: JSON.stringify(dispute) }, auth),
  retainEvent: (event: MerchantEvent, auth?: { tenantId?: string; role?: UserRole }) =>
    request<{ status: string; event_id: string; injection_flagged: boolean }>(
      "/api/memory/retain-event",
      { method: "POST", body: JSON.stringify(event) },
      auth
    ),
  simulateCurve: (resetFirst = true, auth?: { tenantId?: string; role?: UserRole }) =>
    request<SimulationResponse>(`/api/disputes/simulate-curve?reset_first=${resetFirst}`, { method: "POST" }, auth),
  approveDispute: (
    disputeId: string,
    issuerBank: IssuerBank,
    amountUsd: number,
    evidenceHash: string,
    auth?: { tenantId?: string; role?: UserRole }
  ) =>
    request<ApprovalResponse>(
      "/api/disputes/approve",
      {
        method: "POST",
        body: JSON.stringify({
          dispute_id: disputeId,
          issuer_bank: issuerBank,
          amount_usd: amountUsd,
          evidence_hash: evidenceHash,
          approver: "Human Ops Lead",
        }),
      },
      auth
    ),
  getBankXRay: (bankId: string, auth?: { tenantId?: string; role?: UserRole }) =>
    request<MemoryXRayResponse>(`/api/memory/xray/${encodeURIComponent(bankId)}`, undefined, auth),
};
