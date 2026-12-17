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
      // keep existing health snapshot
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
    <div className="min-h-screen flex flex-col">
      {/* Top Executive Command Bar */}
      <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#06080d]/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-400 text-slate-950 font-bold shadow-lg shadow-cyan-500/20">
              <Brain className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">DisputeBrain</h1>
                <span className="rounded-full bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300 border border-cyan-500/25">
                  Hindsight + Band AI + Groq
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Forensic Chargeback War-Room · Independent Critic, Provenance &amp; Approval Integrity
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {health && (
              <button
                type="button"
                onClick={() => void handleProbeIntegrations()}
                className="inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-slate-900/90 px-3 py-1.5 text-[11px] text-slate-300 font-mono hover:bg-slate-800 cursor-pointer"
              >
                <Database className={`h-3.5 w-3.5 ${health.is_simulated_memory ? "text-amber-400" : "text-cyan-400"}`} />
                <span>
                  {health.memory_backend_mode === "hindsight_cloud"
                    ? "Hindsight Cloud LIVE"
                    : "Hindsight Mirror (Sim)"}
                </span>
                <span className="text-slate-600">·</span>
                <Activity className={`h-3.5 w-3.5 ${health.groq_live ? "text-emerald-400" : "text-amber-400"}`} />
                <span>{health.groq_live ? (health.llm_provider || "LLM Live") : "Fallback Synth"}</span>
              </button>
            )}

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-slate-900/90 px-2.5 py-1.5 text-xs">
              <Shield className="h-3.5 w-3.5 text-emerald-400" />
              <label htmlFor="rbac-role" className="text-slate-400 text-[11px]">
                Role:
              </label>
              <select
                id="rbac-role"
                value={userRole}
                onChange={(e) => setUserRole(e.target.value as UserRole)}
                className="bg-transparent text-xs font-mono text-white focus:outline-none"
              >
                <option value="ops_lead" className="bg-slate-900">ops_lead</option>
                <option value="analyst" className="bg-slate-900">analyst</option>
                <option value="viewer" className="bg-slate-900">viewer</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setTab("compare");
                void handleSelectDispute("DSP-2026-030");
              }}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 hover:opacity-95 transition disabled:opacity-50 cursor-pointer shadow-md shadow-cyan-500/15"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Run Hero Demo ($2,400)
            </button>

            <button
              type="button"
              onClick={() => void handleRunCurve()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-slate-900/90 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 text-emerald-400" />
              30-Day Benchmark
            </button>
          </div>
        </div>

        {/* Integration Health Drawer */}
        {showHealthDrawer && integHealth && (
          <div className="border-t border-white/[0.06] bg-slate-950/90">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 grid grid-cols-1 md:grid-cols-4 gap-3 text-[11px] font-mono">
              <div className="rounded-lg border border-white/[0.07] bg-slate-900/80 p-2.5">
                <div className="text-cyan-300 font-bold">Hindsight Memory</div>
                <div className="text-slate-300">Mode: {integHealth.hindsight.mode}</div>
                <div className="text-slate-400">Verified: {String(integHealth.hindsight.live_verified)}</div>
              </div>
              <div className="rounded-lg border border-white/[0.07] bg-slate-900/80 p-2.5">
                <div className="text-emerald-300 font-bold">Groq Inference</div>
                <div className="text-slate-300">{integHealth.groq.reasoning_model}</div>
                <div className="text-slate-400">Live: {String(integHealth.groq.live_verified)}</div>
              </div>
              <div className="rounded-lg border border-white/[0.07] bg-slate-900/80 p-2.5">
                <div className="text-amber-300 font-bold">Band AI MCP + Sim Adjudicator</div>
                <div className="text-slate-300">MCP: {integHealth.band_mcp.entrypoint}</div>
                <div className="text-slate-400">Adjudicator: SIMULATED</div>
              </div>
              <div className="rounded-lg border border-white/[0.07] bg-slate-900/80 p-2.5">
                <div className="text-purple-300 font-bold">Security Guardrails</div>
                <div className="text-slate-300">RBAC · Tenant Isolation · PII Mask</div>
                <div className="text-slate-400">Injection Shield · SHA-256 Approval</div>
              </div>
            </div>
          </div>
        )}

        {/* Stepper Tabs + Case Picker */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-xl border border-white/[0.08] bg-slate-900/75 p-1 gap-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  tab === t.id
                    ? "bg-white/[0.09] text-white shadow-sm border border-white/[0.08]"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <span className="font-mono text-[10px] text-cyan-400">{t.step}</span>
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {disputes.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="case-select" className="text-xs text-slate-400">
                Case:
              </label>
              <select
                id="case-select"
                value={selectedId}
                onChange={(e) => {
                  setTab("compare");
                  void handleSelectDispute(e.target.value);
                }}
                className="rounded-lg border border-white/[0.1] bg-slate-900 px-3 py-1.5 text-xs text-slate-200 font-mono focus:border-cyan-500 focus:outline-none"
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

      {/* Live Executive Summary Strip */}
      {simulation && comparison && (
        <div className="border-b border-white/[0.06] bg-slate-950/60">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-5">
              <span>
                <span className="text-slate-400">Sim Win Rate (3-Way):</span>{" "}
                <strong className="text-rose-400">{simulation.stateless_win_rate}%</strong>{" "}
                <span className="text-slate-500">→</span>{" "}
                <strong className="text-cyan-300">{simulation.retrieval_only_win_rate}%</strong>{" "}
                <span className="text-slate-500">→</span>{" "}
                <strong className="text-emerald-400">{simulation.memory_win_rate}%</strong>
              </span>
              <span>
                <span className="text-slate-400">Sim Recovered:</span>{" "}
                <strong className="text-white font-mono">
                  ${simulation.memory_recovered_usd.toLocaleString("en-US")}
                </strong>
              </span>
              <span>
                <span className="text-slate-400">Critic:</span>{" "}
                <strong className="text-amber-300 font-mono">{comparison.critic_assessment.verdict}</strong>
              </span>
            </div>
            <div className="text-slate-400 hidden sm:block font-mono text-[11px]">
              Hero ({comparison.dispute.order_id}):{" "}
              <span className="text-rose-400">{comparison.stateless_verdict.status}</span> vs{" "}
              <span className="text-emerald-400">{comparison.memory_verdict.status}</span> (Simulated)
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-6">
        {error && (
          <div className="mb-6 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
            <strong>Request Error:</strong> {error}
          </div>
        )}

        {loading && !comparison ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-400 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
            <p className="text-sm">Bootstrapping Hindsight memory banks and 30-day dispute benchmark...</p>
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
