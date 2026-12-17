"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Bot, CheckCircle2, Clock, History, Lock, Loader2, ShieldCheck, UserCheck } from "lucide-react";
import { api, ApprovalRecord, AuditEntry, DisputeComparisonResponse, UserRole } from "@/lib/api";

interface Props {
  data: DisputeComparisonResponse;
  userRole: UserRole;
  onApproved: () => void;
}

export function BandWarRoom({ data, userRole, onApproved }: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [history, setHistory] = useState<
    Array<{
      dispute_id: string;
      order_id: string;
      amount_usd: number;
      issuer_bank: string;
      critic_verdict: string;
      sim_status: string;
      evidence_hash: string;
      approval_status: string;
      timestamp: string;
    }>
  >([]);

  async function refreshGovernance() {
    const [appList, histList, auditRes] = await Promise.all([
      api.listApprovals(data.tenant_id),
      api.getCaseHistory(data.tenant_id),
      api.getAuditLog(data.tenant_id),
    ]);
    setApprovals(appList);
    setHistory(histList);
    setAuditEntries(auditRes.entries);
  }

  useEffect(() => {
    void refreshGovernance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.dispute.dispute_id, data.evidence_hash]);

  const currentApproval = data.approval_status;
  const isApprovedAndCurrent = currentApproval?.status === "approved" && !currentApproval.is_stale;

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
      await refreshGovernance();
      onApproved();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Multi-Agent Execution Room */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#F3F4F6]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-[#111827]">
                  Band AI War-Room: <code className="text-[#3730A3]">#disputebrain-war-room</code>
                </h3>
                <span className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#047857]">
                  Real Agent Execution Trace
                </span>
              </div>
              <p className="text-xs text-[#6B7280]">
                5-Agent collaboration (Investigator → Strategist → Independent Critic → Dispute Director → Post-Mortem)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#6B7280] font-mono">
            <span>MCP Bridge:</span>
            <code className="rounded-md bg-[#F9FAFB] px-2 py-1 text-[#111827] border border-[#E5E7EB]">
              backend/band_mcp_server.py
            </code>
          </div>
        </div>

        <div className="mt-5 space-y-3.5">
          {data.band_room_messages.map((msg, idx) => (
            <div
              key={idx}
              className={`rounded-lg border p-4 transition ${
                msg.requires_human_gate
                  ? "border-[#FDE68A] bg-[#FFFBEB]/60"
                  : "border-[#E5E7EB] bg-[#F9FAFB]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#111827]">{msg.agent}</span>
                  <span className="rounded bg-white border border-[#E5E7EB] px-2 py-0.5 text-[11px] text-[#4B5563]">
                    {msg.role}
                  </span>
                  {msg.mentions.map((m) => (
                    <span
                      key={m}
                      className="rounded border border-[#C7D2FE] bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-mono text-[#3730A3]"
                    >
                      → {m}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[#6B7280] font-mono">
                  <Clock className="h-3 w-3" />
                  <span>{msg.timestamp}</span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#374151]">{msg.message}</p>

              {msg.requires_human_gate && (
                <div className="mt-3 pt-3 border-t border-[#FDE68A] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-[#92400E]">
                      <UserCheck className="h-4 w-4 text-[#B45309]" />
                      <span>
                        Approval Gate for <code>{data.dispute.dispute_id}</code> · Hash{" "}
                        <code className="text-[#111827] font-semibold">{data.evidence_hash}</code> · Role:{" "}
                        <code className="text-[#111827] font-semibold">{userRole}</code>
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={submitting || isApprovedAndCurrent}
                      onClick={() => void handleApprove()}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-80 ${
                        isApprovedAndCurrent
                          ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]"
                          : "bg-[#111827] text-white hover:bg-[#1F2937]"
                      }`}
                    >
                      {submitting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isApprovedAndCurrent ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approved v{currentApproval?.approval_version} (Hash Verified)
                        </>
                      ) : currentApproval?.is_stale ? (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5" /> Evidence Changed — Re-Approve v
                          {(currentApproval?.approval_version || 0) + 1}
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" /> Approve &amp; Retain Hash to Hindsight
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

      {/* Approval Center, Case History & Tamper-Evident Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#111827]">
              <ShieldCheck className="h-4 w-4 text-[#047857]" /> Approval Center &amp; Case History ({history.length})
            </div>
            <span className="text-[11px] font-mono text-[#6B7280]">Active approvals: {approvals.length}</span>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
            {history.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">No investigations executed in this session yet.</p>
            ) : (
              history.map((h, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-semibold text-[#111827]">{h.dispute_id}</span>{" "}
                    <span className="text-[#6B7280]">({h.order_id} · ${h.amount_usd})</span>
                    <div className="text-[10px] font-mono text-[#6B7280]">
                      hash {h.evidence_hash} · Critic: {h.critic_verdict}
                    </div>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-mono font-semibold border ${
                      h.approval_status === "approved"
                        ? "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]"
                        : h.approval_status === "stale_reapproval_required"
                        ? "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]"
                        : "bg-white text-[#4B5563] border-[#E5E7EB]"
                    }`}
                  >
                    {h.approval_status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#111827]">
              <Lock className="h-4 w-4 text-[#374151]" /> SHA-256 Chained Audit Log (PII Masked)
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#6B7280]">
              <History className="h-3 w-3" /> {auditEntries.length} entries
            </span>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-2 pr-1 font-mono text-[11px]">
            {auditEntries.map((e) => (
              <div key={e.seq} className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 space-y-0.5">
                <div className="flex items-center justify-between text-[#1D4ED8] font-semibold">
                  <span>
                    #{e.seq} {e.action} ({e.actor_role})
                  </span>
                  <span className="text-[#6B7280] font-normal">{e.entry_hash}</span>
                </div>
                <div className="text-[#374151] break-all">
                  {e.resource_id}: {e.details}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
