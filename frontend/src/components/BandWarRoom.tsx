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
      <div className="rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.07]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/30">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-white">
                  Band AI War-Room: <code className="text-amber-300">#disputebrain-war-room</code>
                </h3>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                  Real Agent Execution Trace
                </span>
              </div>
              <p className="text-xs text-slate-400">
                5-Agent collaboration (Investigator → Strategist → Independent Critic → Dispute Director → Post-Mortem)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
            <span>MCP Bridge:</span>
            <code className="rounded bg-slate-900 px-2 py-1 text-cyan-300 border border-white/[0.08]">
              backend/band_mcp_server.py
            </code>
          </div>
        </div>

        <div className="mt-5 space-y-3.5">
          {data.band_room_messages.map((msg, idx) => (
            <div
              key={idx}
              className={`rounded-xl border p-4 transition ${
                msg.requires_human_gate
                  ? "border-amber-500/35 bg-amber-950/15"
                  : "border-white/[0.07] bg-slate-950/70"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-cyan-300">{msg.agent}</span>
                  <span className="rounded-md bg-slate-800/90 px-2 py-0.5 text-[11px] text-slate-300">
                    {msg.role}
                  </span>
                  {msg.mentions.map((m) => (
                    <span
                      key={m}
                      className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-mono text-indigo-300"
                    >
                      → {m}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                  <Clock className="h-3 w-3" />
                  <span>{msg.timestamp}</span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-200">{msg.message}</p>

              {msg.requires_human_gate && (
                <div className="mt-3 pt-3 border-t border-amber-500/20 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-amber-200">
                      <UserCheck className="h-4 w-4 text-amber-400" />
                      <span>
                        Approval Gate for <code>{data.dispute.dispute_id}</code> · Hash{" "}
                        <code className="text-cyan-300">{data.evidence_hash}</code> · Role:{" "}
                        <code className="text-white">{userRole}</code>
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={submitting || isApprovedAndCurrent}
                      onClick={() => void handleApprove()}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer disabled:opacity-80 ${
                        isApprovedAndCurrent
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          : "bg-amber-400 text-slate-950 hover:bg-amber-300"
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
                    <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                      {errorMsg}
                    </div>
                  )}

                  {currentApproval && currentApproval.status !== "pending" && (
                    <div
                      className={`rounded-lg border px-3 py-2 text-[11px] font-mono ${
                        currentApproval.is_stale
                          ? "border-amber-500/40 bg-amber-950/30 text-amber-200"
                          : "border-emerald-500/30 bg-emerald-950/30 text-emerald-200"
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
        <div className="rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
              <ShieldCheck className="h-4 w-4" /> Approval Center &amp; Case History ({history.length})
            </div>
            <span className="text-[11px] font-mono text-slate-400">Active approvals: {approvals.length}</span>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">No investigations executed in this session yet.</p>
            ) : (
              history.map((h, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-white/[0.06] bg-slate-950/75 px-3 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-semibold text-white">{h.dispute_id}</span>{" "}
                    <span className="text-slate-400">({h.order_id} · ${h.amount_usd})</span>
                    <div className="text-[10px] font-mono text-slate-500">
                      hash {h.evidence_hash} · Critic: {h.critic_verdict}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-mono font-semibold border ${
                      h.approval_status === "approved"
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                        : h.approval_status === "stale_reapproval_required"
                        ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                        : "bg-slate-800 text-slate-300 border-white/[0.08]"
                    }`}
                  >
                    {h.approval_status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Lock className="h-4 w-4" /> SHA-256 Chained Audit Log (PII Masked)
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400">
              <History className="h-3 w-3" /> {auditEntries.length} entries
            </span>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-2 pr-1 font-mono text-[11px]">
            {auditEntries.map((e) => (
              <div key={e.seq} className="rounded-lg border border-white/[0.06] bg-slate-950/75 px-3 py-2 space-y-0.5">
                <div className="flex items-center justify-between text-cyan-300">
                  <span>
                    #{e.seq} {e.action} ({e.actor_role})
                  </span>
                  <span className="text-slate-500">{e.entry_hash}</span>
                </div>
                <div className="text-slate-300 break-all">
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
