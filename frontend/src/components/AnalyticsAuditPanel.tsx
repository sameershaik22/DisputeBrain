"use client";

import React, { useEffect, useState } from "react";
import { History, Lock, ShieldCheck } from "lucide-react";
import { api, ApprovalRecord, AuditEntry, SimulationResponse } from "@/lib/api";
import { LearningCurve } from "@/components/LearningCurve";

interface CaseHistoryRow {
  dispute_id: string;
  order_id: string;
  amount_usd: number;
  issuer_bank: string;
  critic_verdict: string;
  sim_status: string;
  evidence_hash: string;
  approval_status: string;
  timestamp: string;
}

interface Props {
  sim: SimulationResponse;
  tenantId: string;
  refreshTrigger: string;
}

export function AnalyticsAuditPanel({ sim, tenantId, refreshTrigger }: Props) {
  const [history, setHistory] = useState<CaseHistoryRow[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        const [hist, apps, aud] = await Promise.all([
          api.getCaseHistory(tenantId),
          api.listApprovals(tenantId),
          api.getAuditLog(tenantId),
        ]);
        setHistory(hist);
        setApprovals(apps);
        setAuditEntries(aud.entries);
      } catch {
        // ignore transient fetch errors
      }
    })();
  }, [tenantId, refreshTrigger]);

  return (
    <div className="space-y-6">
      {/* Simulated 3-Way Ablation Benchmark + Evidence Quality Metrics */}
      <LearningCurve sim={sim} />

      {/* Investigation Outcome History & Approval History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-3 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0A2540]">
              <History className="h-4 w-4 text-[#2563EB]" /> Investigation Outcome History ({history.length})
            </div>
            <span className="text-[11px] text-[#B45309] font-medium">Simulated verdicts</span>
          </div>

          {history.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">No investigations executed in this session.</div>
          ) : (
            <div className="max-h-64 overflow-y-auto overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="border-b border-[#E2E8F0] text-[10px] uppercase text-[#64748B]">
                  <tr>
                    <th className="py-2 pr-3">Case</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">Critic</th>
                    <th className="py-2 pr-3">Sim</th>
                    <th className="py-2">Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] font-mono text-[11px]">
                  {history.map((h, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-3 font-semibold text-[#0A2540]">{h.dispute_id}</td>
                      <td className="py-2 pr-3">${h.amount_usd.toLocaleString()}</td>
                      <td className="py-2 pr-3">{h.critic_verdict}</td>
                      <td className={`py-2 pr-3 font-semibold ${h.sim_status === "WON" ? "text-[#047857]" : "text-[#B91C1C]"}`}>
                        {h.sim_status}
                      </td>
                      <td className="py-2 text-[#64748B]">{h.evidence_hash.slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-3 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0A2540]">
              <ShieldCheck className="h-4 w-4 text-[#047857]" /> Approval History ({approvals.length})
            </div>
            <span className="text-[11px] font-mono text-[#64748B]">Versioned hashes</span>
          </div>

          {approvals.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">No human approvals recorded yet.</div>
          ) : (
            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {approvals.map((a) => (
                <div key={`${a.dispute_id}-${a.approval_version}`} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#0A2540]">
                      {a.dispute_id} · v{a.approval_version}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-mono font-semibold border ${
                        a.is_stale
                          ? "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]"
                          : "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]"
                      }`}
                    >
                      {a.status}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#64748B] truncate">{a.receipt}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SHA-256 Tamper-Evident Audit Trail */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-3 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0A2540]">
            <Lock className="h-4 w-4 text-[#475569]" /> Tamper-Evident Audit Trail (PII Masked)
          </div>
          <span className="text-[11px] font-mono text-[#64748B]">{auditEntries.length} chained entries</span>
        </div>

        {auditEntries.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#64748B]">No audit entries recorded yet.</div>
        ) : (
          <div className="max-h-64 overflow-y-auto overflow-x-auto">
            <table className="w-full text-left text-[11px] font-mono">
              <thead className="border-b border-[#E2E8F0] text-[10px] uppercase text-[#64748B]">
                <tr>
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Resource</th>
                  <th className="py-2 pr-3">Details</th>
                  <th className="py-2">Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {auditEntries.map((e) => (
                  <tr key={e.seq} className="text-[#334155]">
                    <td className="py-2 pr-3 text-[#64748B]">{e.seq}</td>
                    <td className="py-2 pr-3 text-[#64748B] whitespace-nowrap">{e.timestamp}</td>
                    <td className="py-2 pr-3 font-semibold text-[#1D4ED8]">{e.action}</td>
                    <td className="py-2 pr-3">{e.actor_role}</td>
                    <td className="py-2 pr-3">{e.resource_id}</td>
                    <td className="py-2 pr-3 max-w-xs truncate">{e.details}</td>
                    <td className="py-2 text-[#64748B]">{e.entry_hash}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
