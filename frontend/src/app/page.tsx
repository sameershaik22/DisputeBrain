"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  Bot,
  Brain,
  Database,
  DatabaseZap,
  GitCompare,
  Loader2,
  Play,
  Shield,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  api,
  DisputeCase,
  DisputeComparisonResponse,
  IntegrationsHealth,
  SimulationResponse,
  UserRole,
} from "@/lib/api";
import { SplitComparison } from "@/components/SplitComparison";
import { MemoryXRay } from "@/components/MemoryXRay";
import { LearningCurve } from "@/components/LearningCurve";
import { BandWarRoom } from "@/components/BandWarRoom";
import { LiveMemoryLab } from "@/components/LiveMemoryLab";

type ActiveTab = "compare" | "xray" | "band" | "curve" | "lab";

export default function HomePage() {
  const [tab, setTab] = useState<ActiveTab>("compare");
  const [userRole, setUserRole] = useState<UserRole>("ops_lead");
  const [disputes, setDisputes] = useState<DisputeCase[]>([]);
  const [selectedId, setSelectedId] = useState<string>("DSP-2026-030");
  const [comparison, setComparison] = useState<DisputeComparisonResponse | null>(null);
  const [simulation, setSimulation] = useState<SimulationResponse | null>(null);
  const [health, setHealth] = useState<{
    memory_backend_mode: string;
    is_simulated_memory: boolean;
    groq_live: boolean;
    llm_provider?: string;
  } | null>(null);
  const [integHealth, setIntegHealth] = useState<IntegrationsHealth | null>(null);
  const [showHealthDrawer, setShowHealthDrawer] = useState(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  async function bootstrapDemo() {
    setLoading(true);
    setError(null);
    try {
      const [h, ih, list, hero, sim] = await Promise.all([
        api.health(),
        api.integrationsHealth(false),
        api.listDisputes(),
        api.runHeroCase(true, { role: "ops_lead" }),
        api.simulateCurve(false, { role: "ops_lead" }),
      ]);
      setHealth(h);
      setIntegHealth(ih);
      setDisputes(list);
      setComparison(hero);
      setSimulation(sim);
      setSelectedId(hero.dispute.dispute_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect to DisputeBrain API on port 8000.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void bootstrapDemo();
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
      setTab("curve");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run 30-day simulation.");
    } finally {
      setLoading(false);
    }
  }

  async function handleProbeIntegrations() {
    setShowHealthDrawer((v) => !v);
    try {
      const ih = await api.integrationsHealth(true);
      setIntegHealth(ih);
    } catch {
      // keep snapshot
    }
  }

  const tabs: { id: ActiveTab; label: string; step: string; icon: React.ReactNode }[] = [
    { id: "compare", label: "Before vs. After", step: "01", icon: <GitCompare className="h-3.5 w-3.5" /> },
    { id: "xray", label: "Hindsight Graph & X-Ray", step: "02", icon: <Brain className="h-3.5 w-3.5" /> },
    { id: "band", label: "Band AI War-Room & Approvals", step: "03", icon: <Bot className="h-3.5 w-3.5" /> },
    { id: "curve", label: "30-Day Benchmark", step: "04", icon: <TrendingUp className="h-3.5 w-3.5" /> },
    { id: "lab", label: "Live Retain Lab", step: "05", icon: <DatabaseZap className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#111827]">
      {/* Clean Institutional Header */}
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#111827] text-white shadow-xs">
              <Brain className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-[#111827]">DisputeBrain</h1>
                <span className="rounded-md bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-medium text-[#4B5563] border border-[#E5E7EB]">
                  Hindsight · Band AI · LLM
                </span>
              </div>
              <p className="text-xs text-[#6B7280]">
                Closed-loop chargeback forensics, independent verification &amp; approval governance
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {health && (
              <button
                type="button"
                onClick={() => void handleProbeIntegrations()}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-[11px] text-[#374151] font-mono hover:bg-[#F3F4F6] transition cursor-pointer"
              >
                <Database className={`h-3.5 w-3.5 ${health.is_simulated_memory ? "text-[#B45309]" : "text-[#047857]"}`} />
                <span>
                  {health.memory_backend_mode === "hindsight_cloud" ? "Hindsight Cloud" : "Local Mirror (Sim)"}
                </span>
                <span className="text-[#D1D5DB]">|</span>
                <Activity className={`h-3.5 w-3.5 ${health.groq_live ? "text-[#047857]" : "text-[#B45309]"}`} />
                <span>{health.groq_live ? (health.llm_provider || "LLM Live") : "Fallback Synth"}</span>
              </button>
            )}

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs">
              <Shield className="h-3.5 w-3.5 text-[#374151]" />
              <label htmlFor="rbac-role" className="text-[#6B7280] text-[11px]">
                Role:
              </label>
              <select
                id="rbac-role"
                value={userRole}
                onChange={(e) => setUserRole(e.target.value as UserRole)}
                className="bg-transparent text-xs font-mono font-medium text-[#111827] focus:outline-none"
              >
                <option value="ops_lead">ops_lead</option>
                <option value="analyst">analyst</option>
                <option value="viewer">viewer</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setTab("compare");
                void handleSelectDispute("DSP-2026-030");
              }}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#111827] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F2937] transition disabled:opacity-50 cursor-pointer shadow-xs"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Run Hero Demo ($2,400)
            </button>

            <button
              type="button"
              onClick={() => void handleRunCurve()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F9FAFB] transition disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 text-[#047857]" />
              30-Day Benchmark
            </button>
          </div>
        </div>

        {/* Integration Health Drawer */}
        {showHealthDrawer && integHealth && (
          <div className="border-t border-[#E5E7EB] bg-[#F9FAFB]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 grid grid-cols-1 md:grid-cols-4 gap-3 text-[11px] font-mono">
              <div className="rounded-lg border border-[#E5E7EB] bg-white p-3">
                <div className="text-[#111827] font-semibold">Hindsight Memory</div>
                <div className="text-[#4B5563] mt-0.5">Mode: {integHealth.hindsight.mode}</div>
                <div className="text-[#6B7280]">Verified: {String(integHealth.hindsight.live_verified)}</div>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-white p-3">
                <div className="text-[#111827] font-semibold">LLM Inference</div>
                <div className="text-[#4B5563] mt-0.5">{health?.llm_provider || integHealth.groq.reasoning_model}</div>
                <div className="text-[#6B7280]">Live: {String(integHealth.groq.live_verified)}</div>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-white p-3">
                <div className="text-[#111827] font-semibold">Band AI MCP + Adjudicator</div>
                <div className="text-[#4B5563] mt-0.5">MCP: {integHealth.band_mcp.entrypoint}</div>
                <div className="text-[#B45309]">Adjudicator: SIMULATED</div>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-white p-3">
                <div className="text-[#111827] font-semibold">Security Guardrails</div>
                <div className="text-[#4B5563] mt-0.5">RBAC · Tenant Isolation · PII Mask</div>
                <div className="text-[#6B7280]">Injection Shield · SHA-256 Hash</div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Tabs + Case Selector */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] p-1 gap-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  tab === t.id
                    ? "bg-white text-[#111827] shadow-xs border border-[#E5E7EB]"
                    : "text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                <span className="font-mono text-[10px] text-[#9CA3AF]">{t.step}</span>
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {disputes.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="case-select" className="text-xs text-[#6B7280]">
                Case:
              </label>
              <select
                id="case-select"
                value={selectedId}
                onChange={(e) => {
                  setTab("compare");
                  void handleSelectDispute(e.target.value);
                }}
                className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs text-[#111827] font-mono focus:border-[#111827] focus:outline-none"
              >
                {disputes.map((d) => (
                  <option key={d.dispute_id} value={d.dispute_id}>
                    {d.is_hero_case ? "★ HERO: " : ""}
                    {d.dispute_id} · {d.issuer_bank.toUpperCase()} {d.reason_code} · ${d.amount_usd} ({d.customer_name})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </header>

      {/* Clean Executive Summary Strip */}
      {simulation && comparison && (
        <div className="border-b border-[#E5E7EB] bg-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-6">
              <span>
                <span className="text-[#6B7280]">Simulated Win Lift:</span>{" "}
                <strong className="text-[#B91C1C] font-mono">{simulation.stateless_win_rate}%</strong>{" "}
                <span className="text-[#9CA3AF]">→</span>{" "}
                <strong className="text-[#374151] font-mono">{simulation.retrieval_only_win_rate}%</strong>{" "}
                <span className="text-[#9CA3AF]">→</span>{" "}
                <strong className="text-[#047857] font-mono">{simulation.memory_win_rate}%</strong>
              </span>
              <span>
                <span className="text-[#6B7280]">Simulated Recovery:</span>{" "}
                <strong className="text-[#111827] font-mono">
                  ${simulation.memory_recovered_usd.toLocaleString("en-US")}
                </strong>
              </span>
              <span>
                <span className="text-[#6B7280]">Critic:</span>{" "}
                <strong className="text-[#111827] font-mono">{comparison.critic_assessment.verdict}</strong>
              </span>
            </div>
            <div className="text-[#6B7280] hidden sm:block font-mono text-[11px]">
              Hero ({comparison.dispute.order_id}):{" "}
              <span className="text-[#B91C1C] font-semibold">{comparison.stateless_verdict.status}</span> vs{" "}
              <span className="text-[#047857] font-semibold">{comparison.memory_verdict.status}</span> (Simulated)
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-6">
        {error && (
          <div className="mb-6 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
            <strong>Request Error:</strong> {error}
          </div>
        )}

        {loading && !comparison ? (
          <div className="flex flex-col items-center justify-center py-24 text-[#6B7280] gap-3">
            <Loader2 className="h-7 w-7 animate-spin text-[#111827]" />
            <p className="text-sm">Loading Hindsight memory banks and 30-day dispute benchmark...</p>
          </div>
        ) : (
          <>
            {tab === "compare" && comparison && <SplitComparison data={comparison} />}
            {tab === "xray" && comparison && <MemoryXRay data={comparison} userRole={userRole} />}
            {tab === "band" && comparison && (
              <BandWarRoom
                data={comparison}
                userRole={userRole}
                onApproved={() => void handleSelectDispute(comparison.dispute.dispute_id)}
              />
            )}
            {tab === "curve" && simulation && <LearningCurve sim={simulation} />}
            {tab === "lab" && (
              <LiveMemoryLab
                userRole={userRole}
                onSolved={(res) => {
                  setComparison(res);
                  setTab("compare");
                }}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
