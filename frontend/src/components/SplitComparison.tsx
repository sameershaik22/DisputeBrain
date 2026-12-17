"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  FileWarning,
  Fingerprint,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { DisputeComparisonResponse } from "@/lib/api";

interface Props {
  data: DisputeComparisonResponse;
}

export function SplitComparison({ data }: Props) {
  const [showFullDossier, setShowFullDossier] = useState(true);
  const [copied, setCopied] = useState(false);
  const {
    dispute,
    stateless_dossier,
    stateless_verdict,
    memory_dossier,
    memory_verdict,
    forensic_investigation,
    critic_assessment,
    execution_trace,
    approval_status,
  } = data;

  async function handleCopyDossier() {
    const markdown = [
      `# Chargeback Rebuttal Dossier: ${dispute.dispute_id}`,
      `**Order:** ${dispute.order_id} | **Amount:** $${dispute.amount_usd.toFixed(2)} | **Issuer:** ${dispute.issuer_bank.toUpperCase()} (${dispute.reason_code}) | **Evidence Hash:** ${data.evidence_hash}`,
      "",
      "## Executive Lead",
      memory_dossier.executive_summary,
      "",
      ...memory_dossier.evidence_sections.flatMap((s) => [`## ${s.title}`, s.content, ""]),
    ].join("\n");
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Active Dispute Target Banner */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-5 backdrop-blur">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-xs font-mono font-semibold text-cyan-300 border border-cyan-500/30">
                {dispute.dispute_id}
              </span>
              <span className="rounded-full bg-slate-800/90 px-2.5 py-0.5 text-xs font-mono text-slate-300 border border-white/[0.06]">
                {dispute.order_id}
              </span>
              <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold text-indigo-300 border border-indigo-500/30 uppercase">
                {dispute.issuer_bank} · Code {dispute.reason_code}
              </span>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-mono text-slate-300 border border-white/[0.07]">
                SHA-256: {data.evidence_hash}
              </span>
              {approval_status?.is_stale && (
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 border border-amber-400/40">
                  STALE APPROVAL — RE-APPROVAL REQUIRED
                </span>
              )}
              {data.injection_flagged && (
                <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200 border border-rose-400/40">
                  Prompt Injection Sanitized
                </span>
              )}
              {dispute.is_hero_case && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300 border border-amber-500/30">
                  <Sparkles className="h-3 w-3" /> Hero Demo Case
                </span>
              )}
            </div>
            <h2 className="text-lg font-semibold text-white">
              {dispute.customer_name}{" "}
              <span className="text-sm font-mono font-normal text-slate-400">({dispute.customer_email})</span>
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl">
              <span className="font-medium text-slate-400">Cardholder Claim:</span> &ldquo;{dispute.claim_text}&rdquo;
            </p>
          </div>

          <div className="text-right tabular-nums">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Disputed Exposure</div>
            <div className="text-3xl font-bold tracking-tight text-white font-mono">
              ${dispute.amount_usd.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
            <div className="text-xs text-slate-400 mt-0.5 font-mono">
              Filed {dispute.dispute_date} · <span className="text-amber-300">Simulated Adjudication</span>
            </div>
          </div>
        </div>
      </div>

      {/* Side-by-Side Before vs. After */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT: STATELESS BASELINE */}
        <div className="flex flex-col rounded-2xl border border-rose-500/30 bg-gradient-to-b from-rose-950/20 to-[#0b101b]/95 p-6">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-rose-500/20">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                  Memory OFF · Stateless LLM
                </div>
                <div className="text-xs text-slate-400">Sees only current invoice &amp; claim</div>
              </div>
            </div>

            <div className="text-right tabular-nums">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold font-mono ${
                  stateless_verdict.won
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                }`}
              >
                {stateless_verdict.won ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                SIMULATED {stateless_verdict.status}
              </span>
              <div className="text-[11px] text-slate-400 mt-1 font-mono">
                Score {stateless_verdict.score}/100 · Conf {stateless_dossier.confidence_score}%
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-4 flex-1">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Generated Generic Rebuttal
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-slate-950/70 p-3.5 text-sm leading-relaxed text-slate-300">
                {stateless_dossier.executive_summary}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-rose-300 mb-2">
                Simulated Bank Rules ({stateless_verdict.passed_checks.length}/3 Passed)
              </div>
              <ul className="space-y-2">
                {stateless_verdict.rejection_reasons.map((reason, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 rounded-lg border border-rose-500/20 bg-rose-950/30 px-3 py-2 text-xs text-rose-200"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                    <span>{reason}</span>
                  </li>
                ))}
                {stateless_verdict.passed_checks.map((ok, i) => (
                  <li
                    key={`ok-${i}`}
                    className="flex items-start gap-2 rounded-lg border border-white/[0.06] bg-slate-900/60 px-3 py-2 text-xs text-slate-300"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                    <span>{ok}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-slate-500">
            <span>Clues cited: {stateless_dossier.cited_clues.length}</span>
            <span>{stateless_dossier.llm_provider_used}</span>
          </div>
        </div>

        {/* RIGHT: HINDSIGHT MEMORY POWERED */}
        <div className="flex flex-col rounded-2xl border border-emerald-500/40 bg-gradient-to-b from-emerald-950/20 via-[#0b101b]/90 to-[#0b101b]/95 p-6 shadow-lg shadow-emerald-950/20">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-emerald-500/20">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  Hindsight Memory ON · {data.memory_backend_mode === "hindsight_cloud" ? "Cloud Live" : "Local Simulation"}
                </div>
                <div className="text-xs text-slate-300">
                  Recall + Reflect + Critic + {data.active_directives.length} Directives
                </div>
              </div>
            </div>

            <div className="text-right tabular-nums">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold font-mono ${
                  memory_verdict.won
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                }`}
              >
                {memory_verdict.won ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                SIMULATED {memory_verdict.status}
              </span>
              <div className="text-[11px] text-emerald-300/80 mt-1 font-mono">
                Score {memory_verdict.score}/100 · Conf {memory_dossier.confidence_score}%
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-4 flex-1">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <Brain className="h-3.5 w-3.5" /> Forensic Executive Lead
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyDossier()}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/[0.09] bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 transition cursor-pointer"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copied Dossier" : "Copy Markdown"}
                </button>
              </div>
              <div className="rounded-xl border border-emerald-500/25 bg-slate-950/75 p-3.5 text-sm leading-relaxed text-slate-100">
                {memory_dossier.executive_summary}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Simulated Bank Rules ({memory_verdict.passed_checks.length}/3 Passed)
              </div>
              <ul className="space-y-2">
                {memory_verdict.passed_checks.map((ok, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-950/25 px-3 py-2 text-xs text-emerald-100"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                    <span>{ok}</span>
                  </li>
                ))}
                {memory_verdict.rejection_reasons.map((err, i) => (
                  <li
                    key={`err-${i}`}
                    className="flex items-start gap-2 rounded-lg border border-rose-500/25 bg-rose-950/25 px-3 py-2 text-xs text-rose-200"
                  >
                    <XCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                    <span>{err}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-slate-950/50">
              <button
                type="button"
                onClick={() => setShowFullDossier((v) => !v)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wider text-cyan-300 hover:bg-slate-800/40 rounded-xl transition cursor-pointer"
              >
                <span>Bank Evidence Dossier ({memory_dossier.evidence_sections.length} sections)</span>
                {showFullDossier ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showFullDossier && (
                <div className="px-3.5 pb-3.5 space-y-3 border-t border-white/[0.06] pt-3">
                  {memory_dossier.evidence_sections.map((sec, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="text-xs font-semibold text-slate-200">{sec.title}</div>
                      <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-300 bg-slate-900/70 rounded-lg p-2.5 border border-white/[0.06]">
                        {sec.content}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>Recalled clues: {data.recalled_memories.length}</span>
            <span>{memory_dossier.llm_provider_used}</span>
          </div>
        </div>
      </div>

      {/* Advanced Forensic Intelligence & Independent Critic Assessment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Fingerprint className="h-4 w-4" /> Forensic Investigation &amp; Entity Confidence
            </div>
            <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-mono text-cyan-200">
              Quality {forensic_investigation.evidence_quality.quality_score}/100 ({forensic_investigation.evidence_quality.overall_quality.toUpperCase()})
            </span>
          </div>

          {forensic_investigation.contradictions.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400 uppercase">Detected Contradictions</div>
              {forensic_investigation.contradictions.map((c, i) => (
                <div key={i} className="rounded-lg border border-emerald-500/20 bg-emerald-950/20 px-3 py-2 text-xs text-emerald-100">
                  <span className="font-mono text-[10px] text-emerald-300 mr-2">[{c.source_refs.join(", ")}]</span>
                  {c.contradicting_evidence}
                </div>
              ))}
            </div>
          )}

          {forensic_investigation.entity_links.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-slate-400 uppercase">
                Entity Resolution (Shared IP/Device Alone Never Treated as Fraud Proof)
              </div>
              {forensic_investigation.entity_links.map((el, i) => (
                <div key={i} className="rounded-xl border border-white/[0.07] bg-slate-950/70 p-3 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-slate-200">
                      {el.primary_entity} ↔ <span className="text-amber-300">{el.linked_entity}</span>
                    </span>
                    <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] text-cyan-200">
                      conf {(el.relationship_confidence * 100).toFixed(0)}% · {el.corroboration_status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    <strong>Benign Alternative:</strong> {el.alternative_explanations[0]}
                  </div>
                </div>
              ))}
            </div>
          )}

          {forensic_investigation.missing_evidence.length > 0 && (
            <div className="rounded-xl border border-amber-500/25 bg-amber-950/15 p-3 text-xs text-amber-200 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <FileWarning className="h-3.5 w-3.5" /> Missing Evidence Gaps
              </div>
              {forensic_investigation.missing_evidence.map((m, i) => (
                <div key={i}>• {m}</div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
              <Scale className="h-4 w-4" /> Independent Critic Agent
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-mono font-bold border ${
                critic_assessment.verdict === "APPROVED"
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  : critic_assessment.verdict === "ESCALATE_HUMAN"
                  ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                  : "bg-rose-500/15 text-rose-300 border-rose-500/30"
              }`}
            >
              {critic_assessment.verdict}
            </span>
          </div>

          <p className="text-xs text-slate-200 leading-relaxed">{critic_assessment.critic_summary}</p>

          <div className="space-y-1.5 text-xs">
            <div className="text-[11px] font-semibold text-slate-400 uppercase">Explainable Recommendations</div>
            {forensic_investigation.recommendations.map((rec, i) => (
              <div key={i} className="rounded-lg border border-white/[0.06] bg-slate-950/70 px-3 py-2 text-slate-300">
                • {rec}
              </div>
            ))}
          </div>

          <div className="text-[11px] font-mono text-slate-500 pt-1">
            Critic mode: {critic_assessment.execution_mode} · Unsupported claims: {critic_assessment.unsupported_claims.length}
          </div>
        </div>
      </div>

      {/* Live Execution Telemetry Trace */}
      {execution_trace && execution_trace.length > 0 && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Cpu className="h-4 w-4" /> Live Pipeline Execution Telemetry
            </div>
            <span className="text-[11px] font-mono text-slate-400">Post-Mortem: {data.postmortem_note}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
            {execution_trace.map((t, idx) => (
              <div key={idx} className="rounded-xl border border-white/[0.07] bg-slate-950/75 p-3 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-cyan-300 font-semibold">{t.step}</span>
                  <span className="text-emerald-300 tabular-nums">{t.duration_ms}ms</span>
                </div>
                <div className="text-[11px] font-mono text-slate-200 truncate" title={t.operation}>
                  {t.operation}
                </div>
                <div className="text-[11px] text-slate-400 leading-snug">{t.summary}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
