"use client";

import React from "react";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock,
  Database,
  DollarSign,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  ApprovalRecord,
  DisputeCase,
  DisputeComparisonResponse,
  IntegrationsHealth,
  SimulationResponse,
} from "@/lib/api";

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
  disputes: DisputeCase[];
  comparison: DisputeComparisonResponse | null;
  simulation: SimulationResponse | null;
  integHealth: IntegrationsHealth | null;
  probedLive: boolean;
  probing: boolean;
  approvals: ApprovalRecord[];
  history: CaseHistoryRow[];
  onProbeLive: () => void;
  onOpenDispute: (disputeId: string) => void;
  onNavigate: (tab: "overview" | "investigations" | "memory" | "warroom" | "analytics") => void;
}

export function OverviewPanel({
  disputes,
  comparison,
  simulation,
  integHealth,
  probedLive,
  probing,
  approvals,
  history,
  onProbeLive,
  onOpenDispute,
  onNavigate,
}: Props) {
  const totalExposure = disputes.reduce((sum, d) => sum + d.amount_usd, 0);
  const highValueCount = disputes.filter((d) => d.amount_usd >= 1500).length;
  const approvedIds = new Set(approvals.filter((a) => !a.is_stale).map((a) => a.dispute_id));
  const pendingApprovalCount = Math.max(0, highValueCount - approvedIds.size);

  const hindsightVerified = probedLive && Boolean(integHealth?.hindsight.live_verified);
  const llmVerified = probedLive && Boolean(integHealth?.groq.live_verified);
  const isChecking = probing || !integHealth;
  const llmModelName =
    integHealth?.groq.model || integHealth?.groq.reasoning_model || integHealth?.groq.fast_model || "Configured";
  const llmProviderName = integHealth?.groq.provider ? `${integHealth.groq.provider} · ` : "";

  return (
    <div className="space-y-6">
      {/* Top Executive Metrics Row (Backed 100% by Real API Data) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Active Dispute Exposure</span>
            <DollarSign className="h-4 w-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-[#0A2540] font-mono">
            ${totalExposure.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Across {disputes.length} loaded cases ({highValueCount} high-value ≥ $1,500)
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Investigations Completed</span>
            <Activity className="h-4 w-4 text-[#047857]" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-[#0A2540] font-mono">{history.length}</div>
          <div className="mt-1 text-xs text-[#64748B]">
            {comparison ? `Latest: ${comparison.dispute.dispute_id} (${comparison.critic_assessment.verdict})` : "No cases run yet"}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Approval Queue</span>
            <ShieldCheck className="h-4 w-4 text-[#B45309]" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-[#0A2540] font-mono">{pendingApprovalCount}</div>
          <div className="mt-1 text-xs text-[#64748B]">
            {approvedIds.size} verified approval(s) · {approvals.filter((a) => a.is_stale).length} stale
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Simulated Benchmark Lift</span>
            <Sparkles className="h-4 w-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-[#0A2540] font-mono">
            {simulation ? `${simulation.stateless_win_rate}% → ${simulation.memory_win_rate}%` : "—"}
          </div>
          <div className="mt-1 text-xs text-[#B45309]">Simulated bank-rules benchmark</div>
        </div>
      </div>

      {/* Closed-Loop FinTech Workflow Strip */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white px-5 py-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">Workflow</span>
          <button
            type="button"
            onClick={() => onNavigate("memory")}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 text-[#0A2540] hover:border-[#93C5FD] hover:bg-[#EFF6FF] transition cursor-pointer"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#2563EB] text-[10px] font-bold text-white">1</span>
            <span>Cross-Account Graph &amp; Memory Recall</span>
          </button>
          <span className="text-[#CBD5E1]">→</span>
          <button
            type="button"
            onClick={() => onNavigate("investigations")}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 text-[#0A2540] hover:border-[#93C5FD] hover:bg-[#EFF6FF] transition cursor-pointer"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0A2540] text-[10px] font-bold text-white">2</span>
            <span>Stateless vs. Memory Dossier</span>
          </button>
          <span className="text-[#CBD5E1]">→</span>
          <button
            type="button"
            onClick={() => onNavigate("warroom")}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 text-[#0A2540] hover:border-[#93C5FD] hover:bg-[#EFF6FF] transition cursor-pointer"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#047857] text-[10px] font-bold text-white">3</span>
            <span>Independent Critic &amp; Human Gate</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("memory")}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
        >
          Open Memory Graph <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Integration & Governance Telemetry (Probed Automatically on Load) */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#F1F5F9]">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-[#0A2540]">Infrastructure &amp; Memory Telemetry</h2>
            <span className="text-[11px] text-[#64748B]">
              · Verified handshake against live Hindsight Cloud &amp; inference APIs
            </span>
          </div>
          <button
            type="button"
            onClick={onProbeLive}
            disabled={probing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0A2540] hover:bg-[#F8FAFC] transition disabled:opacity-50 cursor-pointer"
          >
            {probing ? <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" /> : <RefreshCw className="h-3.5 w-3.5 text-[#2563EB]" />}
            {probing ? "Verifying..." : "Refresh Health"}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-3.5 text-xs">
          {/* Hindsight */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A2540]">
                <Database className="h-3.5 w-3.5 text-[#2563EB]" /> Hindsight Cloud
              </span>
              {isChecking ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-medium text-[#475569] border border-[#E2E8F0]">
                  Checking
                </span>
              ) : hindsightVerified ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#047857] border border-[#A7F3D0]">
                  <CheckCircle2 className="h-3 w-3" /> Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-semibold text-[#B45309] border border-[#FDE68A]">
                  <AlertCircle className="h-3 w-3" /> Mirror Sim
                </span>
              )}
            </div>
            <div className="text-[#475569] font-mono text-[11px] truncate">
              {hindsightVerified
                ? `Hindsight API v${integHealth?.hindsight.version || "1.3.0"}`
                : integHealth?.hindsight.reason || "Verifying endpoint..."}
            </div>
          </div>

          {/* LLM */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A2540]">
                <Activity className="h-3.5 w-3.5 text-[#2563EB]" /> LLM Engine
              </span>
              {isChecking ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-medium text-[#475569] border border-[#E2E8F0]">
                  Checking
                </span>
              ) : llmVerified ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#047857] border border-[#A7F3D0]">
                  <CheckCircle2 className="h-3 w-3" /> Online
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-semibold text-[#B45309] border border-[#FDE68A]">
                  <AlertCircle className="h-3 w-3" /> Fallback
                </span>
              )}
            </div>
            <div className="text-[#475569] font-mono text-[11px] truncate">
              {`${llmProviderName}${llmModelName}`}
            </div>
          </div>

          {/* Band AI MCP */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A2540]">
                <Bot className="h-3.5 w-3.5 text-[#2563EB]" /> Band AI MCP
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8] border border-[#BFDBFE]">
                {integHealth?.band_mcp.configured ? "Bridge Ready" : "Missing"}
              </span>
            </div>
            <div className="text-[#475569] font-mono text-[11px] truncate">
              {integHealth?.band_mcp.entrypoint || "backend/band_mcp_server.py"}
            </div>
          </div>

          {/* Bank Rules Adjudicator */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A2540]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#475569]" /> Adjudicator
              </span>
              <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#475569] border border-[#E2E8F0]">
                Rules Sandbox
              </span>
            </div>
            <div className="text-[#475569] text-[11px]">
              Deterministic Chase / Amex / Stripe scoring simulator.
            </div>
          </div>
        </div>
      </div>

      {/* Two-Column Operational View: Recent Investigations + Priority Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
            <h2 className="text-sm font-semibold text-[#0A2540]">Recent Investigation Activity</h2>
            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
            >
              Audit Trail <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {history.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B]">
              No investigations recorded in this session yet. Select a dispute in Investigations or run the Hero Case.
            </div>
          ) : (
            <div className="mt-3 divide-y divide-[#F1F5F9]">
              {history.slice(0, 6).map((row, idx) => (
                <div
                  key={`${row.dispute_id}-${idx}`}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDispute(row.dispute_id)}
                        className="font-mono font-semibold text-[#2563EB] hover:underline cursor-pointer"
                      >
                        {row.dispute_id}
                      </button>
                      <span className="text-[#64748B] font-mono">{row.order_id}</span>
                      <span className="uppercase text-[10px] font-semibold text-[#475563] bg-[#F1F5F9] px-1.5 py-0.5 rounded">
                        {row.issuer_bank}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-[#64748B] font-mono">
                      <Clock className="h-3 w-3" />
                      <span>{row.timestamp}</span>
                      <span>· hash {row.evidence_hash}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 tabular-nums font-mono">
                    <span className="font-semibold text-[#0A2540]">${row.amount_usd.toLocaleString()}</span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold border ${
                        row.sim_status === "WON"
                          ? "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]"
                          : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                      }`}
                    >
                      SIM {row.sim_status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
            <h2 className="text-sm font-semibold text-[#0A2540]">High-Value Disputes Queue (≥ $1,500)</h2>
            <button
              type="button"
              onClick={() => onNavigate("investigations")}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
            >
              All Cases <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3 space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {disputes
              .filter((d) => d.amount_usd >= 1500)
              .slice(0, 6)
              .map((d) => {
                const isApproved = approvedIds.has(d.dispute_id);
                return (
                  <div
                    key={d.dispute_id}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-[#0A2540]">{d.dispute_id}</span>
                        <span className="text-[10px] uppercase font-semibold text-[#475563]">
                          {d.issuer_bank} {d.reason_code}
                        </span>
                      </div>
                      <div className="text-[#64748B] truncate mt-0.5">
                        {d.customer_name} · ${d.amount_usd.toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDispute(d.dispute_id)}
                      className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium border transition cursor-pointer ${
                        isApproved
                          ? "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]"
                          : "bg-white text-[#2563EB] border-[#CBD5E1] hover:bg-[#EFF6FF]"
                      }`}
                    >
                      {isApproved ? "Approved" : "Investigate"}
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}
