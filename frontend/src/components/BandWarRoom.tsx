"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Bot, CheckCircle2, Clock, Loader2, Scale, ShieldCheck, UserCheck } from "lucide-react";
import { api, ApprovalRecord, DisputeComparisonResponse, IntegrationsHealth, UserRole } from "@/lib/api";

interface Props {
  data: DisputeComparisonResponse;
  userRole: UserRole;
  integHealth: IntegrationsHealth | null;
  onApproved: () => void;
}

export function BandWarRoom({ data, userRole, integHealth, onApproved }: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);

  async function refreshApprovals() {
    try {
      const appList = await api.listApprovals(data.tenant_id);
      setApprovals(appList);
    } catch {
      // ignore transient error
    }
  }

  useEffect(() => {
    void refreshApprovals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.dispute.dispute_id, data.evidence_hash]);

  const currentApproval = data.approval_status;
  const isApprovedAndCurrent = currentApproval?.status === "approved" && !currentApproval.is_stale;
  const { critic_assessment } = data;

  async function handleApprove() {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await api.approveDispute(
        data.dispute.dispute_id,
        data.dispute.issuer_bank,
        data.dispute.amount_usd,
        data.evidence_hash,
        { tenantId: data.tenant_id, role: userRole }
      );
      await refreshApprovals();
      onApproved();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Actual Band AI Integration Status Banner */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-[#0A2540]">
                Band AI MCP Integration &amp; Agent War-Room
              </h2>
              <span className="rounded bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#047857] border border-[#A7F3D0]">
                {integHealth?.band_mcp.configured ? "MCP Bridge Present" : "MCP Bridge Missing"}
              </span>
            </div>
            <p className="text-xs text-[#64748B]">
              In-app orchestration log reflects actual backend agent execution; desktop room connects via{" "}
              <code className="text-[#0A2540]">{integHealth?.band_mcp.entrypoint || "backend/band_mcp_server.py"}</code>.
            </p>
          </div>
        </div>
        <div className="text-right font-mono text-[11px] text-[#475569]">
          <div>Config: {integHealth?.band_mcp.config_file || "band.config.json"}</div>
          <div>Case: {data.dispute.dispute_id}</div>
        </div>
      </div>

      {/* Real Agent Execution Handoffs */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
          <h3 className="text-sm font-semibold text-[#0A2540]">Investigation Tasks &amp; Agent Handoffs</h3>
          <span className="text-[11px] font-mono text-[#64748B]">5 executed agents</span>
        </div>

        <div className="space-y-3">
          {data.band_room_messages.map((msg, idx) => (
            <div
              key={idx}
              className={`rounded-lg border p-4 ${
                msg.requires_human_gate ? "border-[#FDE68A] bg-[#FFFBEB]/60" : "border-[#E2E8F0] bg-[#F8FAFC]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#0A2540]">{msg.agent}</span>
                  <span className="rounded bg-white border border-[#E2E8F0] px-2 py-0.5 text-[11px] text-[#475563]">
                    {msg.role}
                  </span>
                  {msg.mentions.map((m) => (
                    <span
                      key={m}
                      className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-mono text-[#1D4ED8]"
                    >
                      → {m}
                    </span>
                  ))}
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B] font-mono">
                  <Clock className="h-3 w-3" /> {msg.timestamp}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#334155]">{msg.message}</p>

              {msg.requires_human_gate && (
                <div className="mt-3 pt-3 border-t border-[#FDE68A] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-[#92400E]">
                      <UserCheck className="h-4 w-4 text-[#B45309]" />
                      <span>
                        Human Approval Gate · Hash <code className="font-semibold text-[#0A2540]">{data.evidence_hash}</code> · Role{" "}
                        <code className="font-semibold text-[#0A2540]">{userRole}</code>
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={submitting || isApprovedAndCurrent}
                      onClick={() => void handleApprove()}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-80 ${
                        isApprovedAndCurrent
                          ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]"
                          : "bg-[#0A2540] text-white hover:bg-[#1E3A8A]"
                      }`}
                    >
                      {submitting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isApprovedAndCurrent ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approved v{currentApproval?.approval_version}
                        </>
                      ) : currentApproval?.is_stale ? (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5" /> Evidence Changed — Re-Approve v
                          {(currentApproval?.approval_version || 0) + 1}
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" /> Approve &amp; Retain Hash
                        </>
                      )}
                    </button>
                  </div>

                  {errorMsg && (
                    <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                      {errorMsg}
                    </div>
                  )}

                  {currentApproval && currentApproval.status !== "pending" && (
                    <div
                      className={`rounded-lg border px-3 py-2 text-[11px] font-mono ${
                        currentApproval.is_stale
                          ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                          : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                      }`}
                    >
                      {currentApproval.receipt}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Two-Column: Critic Disagreements + Human Approval Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0A2540]">
              <Scale className="h-4 w-4 text-[#2563EB]" /> Independent Critic Review &amp; Challenges
            </div>
            <span
              className={`rounded px-2 py-0.5 text-[11px] font-mono font-semibold border ${
                critic_assessment.verdict === "APPROVED"
                  ? "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]"
                  : critic_assessment.verdict === "ESCALATE_HUMAN"
                  ? "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]"
                  : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
              }`}
            >
              {critic_assessment.verdict}
            </span>
          </div>

          <p className="text-xs text-[#334155] leading-relaxed">{critic_assessment.critic_summary}</p>

          {critic_assessment.unsupported_claims.length > 0 && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B] space-y-1">
              <div className="font-semibold">Unsupported Claims Flagged</div>
              {critic_assessment.unsupported_claims.map((u, i) => (
                <div key={i}>• {u}</div>
              ))}
            </div>
          )}

          {critic_assessment.overclaimed_identity_links.length > 0 && (
            <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E] space-y-1">
              <div className="font-semibold">Circumstantial Identity Link Warnings</div>
              {critic_assessment.overclaimed_identity_links.map((o, i) => (
                <div key={i}>• {o}</div>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase text-[#64748B]">
              Alternative Benign Explanations Considered
            </div>
            {critic_assessment.alternative_explanations.map((alt, i) => (
              <div key={i} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#475569]">
                • {alt}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0A2540]">
              <ShieldCheck className="h-4 w-4 text-[#047857]" /> Human Approval Queue ({approvals.length})
            </div>
            <span className="text-[11px] font-mono text-[#64748B]">SHA-256 bound</span>
          </div>

          {approvals.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B]">
              No approvals persisted in this tenant yet. High-value cases (≥ $1,500) require approval above.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {approvals.map((app) => (
                <div
                  key={`${app.dispute_id}-${app.approval_version}`}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#0A2540]">
                      {app.dispute_id} · v{app.approval_version}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-mono font-semibold border ${
                        app.is_stale
                          ? "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]"
                          : "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]"
                      }`}
                    >
                      {app.status}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#64748B]">
                    Approver: {app.approver} · Hash: {app.approved_evidence_hash}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
