"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Bot,
  Brain,
  ChevronRight,
  Database,
  FileSearch,
  LayoutDashboard,
  Loader2,
  Play,
  Shield,
  Sparkles,
} from "lucide-react";
import {
  api,
  ApprovalRecord,
  DisputeCase,
  DisputeComparisonResponse,
  IntegrationsHealth,
  SimulationResponse,
  UserRole,
} from "@/lib/api";
import { OverviewPanel } from "@/components/OverviewPanel";
import { InvestigationsPanel } from "@/components/InvestigationsPanel";
import { MemoryXRay } from "@/components/MemoryXRay";
import { BandWarRoom } from "@/components/BandWarRoom";
import { AnalyticsAuditPanel } from "@/components/AnalyticsAuditPanel";

type ActiveTab = "overview" | "investigations" | "memory" | "warroom" | "analytics";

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

export default function HomePage() {
  const [tab, setTab] = useState<ActiveTab>("overview");
  const [userRole, setUserRole] = useState<UserRole>("ops_lead");
  const [disputes, setDisputes] = useState<DisputeCase[]>([]);
  const [selectedId, setSelectedId] = useState<string>("DSP-2026-030");
  const [comparison, setComparison] = useState<DisputeComparisonResponse | null>(null);
  const [simulation, setSimulation] = useState<SimulationResponse | null>(null);
  const [history, setHistory] = useState<CaseHistoryRow[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [health, setHealth] = useState<{
    memory_backend_mode: string;
    is_simulated_memory: boolean;
    groq_live: boolean;
    llm_provider?: string;
  } | null>(null);
  const [integHealth, setIntegHealth] = useState<IntegrationsHealth | null>(null);
  const [probedLive, setProbedLive] = useState(false);
  const [probing, setProbing] = useState(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  async function refreshHistoryAndApprovals() {
    try {
      const [hist, apps] = await Promise.all([api.getCaseHistory("tenant_acme"), api.listApprovals("tenant_acme")]);
      setHistory(hist);
      setApprovals(apps);
    } catch {
      // ignore transient errors
    }
  }

  async function bootstrapDemo() {
    setInitialLoading(true);
    setError(null);
    try {
      const [h, list, sim] = await Promise.all([
        api.health(),
        api.listDisputes(),
        api.simulateCurve(false, { role: "ops_lead" }),
      ]);
      setHealth(h);
      setDisputes(list);
      setSimulation(sim);
      await refreshHistoryAndApprovals();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect to DisputeBrain API on port 8000.");
    } finally {
      setInitialLoading(false);
    }

    // Hydrate live integration telemetry and Hero Case in the background so Overview opens instantly
    void handleProbeLive();
    setLoading(true);
    try {
      const hero = await api.runHeroCase(true, { role: "ops_lead" });
      setComparison(hero);
      setSelectedId(hero.dispute.dispute_id);
      await refreshHistoryAndApprovals();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run Hero Case investigation.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void bootstrapDemo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSelectDispute(id: string) {
    setSelectedId(id);
    setLoading(true);
    setError(null);
    try {
      const res =
        id === "DSP-2026-030"
          ? await api.runHeroCase(true, { role: userRole })
          : await api.solveDispute(id, { role: userRole });
      setComparison(res);
      await refreshHistoryAndApprovals();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to solve dispute.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRunCurve() {
    setLoading(true);
    setError(null);
    try {
      const sim = await api.simulateCurve(true, { role: userRole });
      setSimulation(sim);
      setTab("analytics");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run 30-day benchmark.");
    } finally {
      setLoading(false);
    }
  }

  async function handleProbeLive() {
    setProbing(true);
    try {
      const ih = await api.integrationsHealth(true);
      setIntegHealth(ih);
      setProbedLive(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to probe live integrations.");
    } finally {
      setProbing(false);
    }
  }

  const navItems: { id: ActiveTab; label: string; sub: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview", sub: "Exposure & Health", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "investigations", label: "Investigations", sub: "Case Table & Dossier", icon: <FileSearch className="h-4 w-4" /> },
    { id: "memory", label: "Memory Intelligence", sub: "Graph & Directives", icon: <Brain className="h-4 w-4" /> },
    { id: "warroom", label: "Agent War-Room", sub: "Critic & Approvals", icon: <Bot className="h-4 w-4" /> },
    { id: "analytics", label: "Analytics & Audit", sub: "Benchmarks & Trail", icon: <BarChart3 className="h-4 w-4" /> },
  ];

  const activeNav = navItems.find((n) => n.id === tab) ?? navItems[0];

  return (
    <div className="min-h-screen flex fintech-workspace-bg text-[#0A2540]">
      {/* Left Enterprise Workspace Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[#E2E8F0] bg-white">
        <div className="h-14 px-5 flex items-center gap-2.5 border-b border-[#F1F5F9]">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0A2540] text-white">
            <Shield className="h-4 w-4" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-semibold tracking-tight text-[#0A2540]">DisputeBrain</span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-[#64748B]">Risk OS</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Risk Operations
            </div>
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${active
                    ? "bg-[#EFF6FF] text-[#1D4ED8]"
                    : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0A2540]"
                    }`}
                >
                  <span className={active ? "text-[#2563EB]" : "text-[#94A3B8]"}>{item.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className={`text-xs ${active ? "font-semibold" : "font-medium"} truncate`}>{item.label}</div>
                    <div className="text-[10px] text-[#64748B] truncate">{item.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {comparison && (
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                Active Case Context
              </div>
              <div className="font-mono text-xs font-semibold text-[#0A2540]">{comparison.dispute.dispute_id}</div>
              <div className="text-[11px] text-[#475569] truncate">{comparison.dispute.customer_name}</div>
              <div className="flex items-center justify-between pt-1 border-t border-[#E2E8F0] text-[11px] font-mono">
                <span className="text-[#64748B]">${comparison.dispute.amount_usd.toLocaleString()}</span>
                <span className={comparison.memory_verdict.won ? "text-[#047857] font-semibold" : "text-[#B91C1C] font-semibold"}>
                  SIM {comparison.memory_verdict.status}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Footer: Role & Honest Verification Status */}
        <div className="border-t border-[#F1F5F9] p-3 space-y-2.5">
          <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#64748B] text-[11px]">
              <Shield className="h-3.5 w-3.5 text-[#475569]" /> Role
            </span>
            <select
              aria-label="RBAC Role"
              value={userRole}
              onChange={(e) => setUserRole(e.target.value as UserRole)}
              className="bg-transparent text-xs font-mono font-medium text-[#0A2540] focus:outline-none cursor-pointer"
            >
              <option value="ops_lead">ops_lead</option>
              <option value="analyst">analyst</option>
              <option value="viewer">viewer</option>
            </select>
          </div>

          {health && (
            <button
              type="button"
              onClick={() => void handleProbeLive()}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 text-left text-[11px] hover:bg-[#F8FAFC] transition cursor-pointer space-y-1 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[#0A2540] font-medium">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${probing || !probedLive
                      ? "bg-[#94A3B8]"
                      : integHealth?.hindsight.live_verified
                        ? "bg-[#10B981]"
                        : "bg-[#D97706]"
                      }`}
                  />
                  {probing || !probedLive
                    ? "Verifying Hindsight..."
                    : integHealth?.hindsight.live_verified
                      ? "Hindsight Cloud Live"
                      : health.memory_backend_mode === "hindsight_cloud"
                        ? "Hindsight Fallback"
                        : "Local Sim Mirror"}
                </span>
                <Database className="h-3 w-3 text-[#94A3B8]" />
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[#64748B] font-mono text-[10px] truncate">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${probing || !probedLive
                      ? "bg-[#94A3B8]"
                      : integHealth?.groq.live_verified
                        ? "bg-[#10B981]"
                        : "bg-[#D97706]"
                      }`}
                  />
                  {integHealth?.groq.model || integHealth?.groq.reasoning_model || health.llm_provider || "Deterministic Synth"}
                </span>
                <Activity className="h-3 w-3 text-[#94A3B8] shrink-0" />
              </div>
            </button>
          )}
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-14 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <span className="text-[#94A3B8] hidden sm:inline">DisputeBrain</span>
            <ChevronRight className="h-3.5 w-3.5 text-[#CBD5E1] hidden sm:inline" />
            <span className="font-semibold text-[#0A2540] truncate">{activeNav.label}</span>
            {comparison && (
              <>
                <span className="text-[#CBD5E1]">/</span>
                <span className="font-mono text-[#475569] truncate">{comparison.dispute.dispute_id}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleRunCurve()}
              disabled={loading}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0A2540] hover:bg-[#F8FAFC] transition disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-3 w-3 text-[#2563EB]" />
              Run Benchmark
            </button>

            <button
              type="button"
              onClick={() => {
                setTab("investigations");
                void handleSelectDispute("DSP-2026-030");
              }}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A2540] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A8A] transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Run Hero Case ($2,400)
            </button>
          </div>
        </header>

        {/* Mobile / Tablet Navigation Strip */}
        <div className="lg:hidden border-b border-[#E2E8F0] bg-white px-4 py-2 flex overflow-x-auto gap-1.5">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium ${tab === item.id ? "bg-[#0A2540] text-white" : "text-[#475569] bg-[#F1F5F9]"
                }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="flex-1 px-4 sm:px-6 py-6">
          <div className="mx-auto max-w-6xl">
            {error && (
              <div className="mb-6 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
                <strong>Request Error:</strong> {error}
              </div>
            )}

            {initialLoading ? (
              <div className="flex flex-col items-center justify-center py-24 text-[#64748B] gap-3">
                <Loader2 className="h-6 w-6 animate-spin text-[#0A2540]" />
                <p className="text-xs">Connecting to DisputeBrain Risk OS...</p>
              </div>
            ) : (
              <>
                {tab === "overview" && (
                  <OverviewPanel
                    disputes={disputes}
                    comparison={comparison}
                    simulation={simulation}
                    integHealth={integHealth}
                    probedLive={probedLive}
                    probing={probing}
                    approvals={approvals}
                    history={history}
                    onProbeLive={() => void handleProbeLive()}
                    onOpenDispute={(did) => {
                      setTab("investigations");
                      void handleSelectDispute(did);
                    }}
                    onNavigate={(nextTab) => setTab(nextTab)}
                  />
                )}

                {tab === "investigations" && (
                  <InvestigationsPanel
                    disputes={disputes}
                    selectedId={selectedId}
                    comparison={comparison}
                    history={history}
                    approvals={approvals}
                    loading={loading}
                    userRole={userRole}
                    onSelectDispute={(did) => void handleSelectDispute(did)}
                    onSolvedCustom={(res) => {
                      setComparison(res);
                      setSelectedId(res.dispute.dispute_id);
                      void refreshHistoryAndApprovals();
                    }}
                  />
                )}

                {tab === "memory" && (
                  comparison ? (
                    <MemoryXRay data={comparison} userRole={userRole} />
                  ) : (
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-12 flex flex-col items-center justify-center gap-3 text-xs text-[#64748B]">
                      <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
                      <span>Recalling Hindsight entity graph &amp; bank provenance for Hero Case...</span>
                    </div>
                  )
                )}

                {tab === "warroom" && (
                  comparison ? (
                    <BandWarRoom
                      data={comparison}
                      userRole={userRole}
                      integHealth={integHealth}
                      onApproved={() => void handleSelectDispute(comparison.dispute.dispute_id)}
                    />
                  ) : (
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-12 flex flex-col items-center justify-center gap-3 text-xs text-[#64748B]">
                      <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
                      <span>Hydrating Critic &amp; Human Approval Gate for Hero Case...</span>
                    </div>
                  )
                )}

                {tab === "analytics" && simulation && (
                  <AnalyticsAuditPanel
                    sim={simulation}
                    tenantId={comparison?.tenant_id || "tenant_acme"}
                    refreshTrigger={`${comparison?.evidence_hash || ""}-${approvals.length}`}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
