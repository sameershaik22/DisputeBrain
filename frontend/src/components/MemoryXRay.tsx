"use client";

import React, { useState } from "react";
import { ArrowRight, BrainCircuit, Clock, Database, GitBranch, History, Loader2, Network, Shield, Sparkles } from "lucide-react";
import { api, DisputeComparisonResponse, EntityGraphNode, MemoryXRayResponse, UserRole } from "@/lib/api";

interface Props {
  data: DisputeComparisonResponse;
  userRole: UserRole;
}

const CHANNEL_STYLE: Record<string, string> = {
  order: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  carrier_pod: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  support_chat: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  telemetry: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  approval: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
};

const NODE_FILL: Record<EntityGraphNode["kind"], { stroke: string; fill: string; text: string }> = {
  buyer: { stroke: "#fb7185", fill: "#2a0e18", text: "#fecdd3" },
  device: { stroke: "#22d3ee", fill: "#0a222c", text: "#cffafe" },
  alt_account: { stroke: "#fbbf24", fill: "#291d07", text: "#fef3c7" },
  pod: { stroke: "#34d399", fill: "#09261d", text: "#d1fae5" },
  ticket: { stroke: "#f59e0b", fill: "#271a06", text: "#fde68a" },
  telemetry: { stroke: "#c084fc", fill: "#1e1033", text: "#f3e8ff" },
};

const BANKS = ["merchant_acme_events", "issuer_chase", "issuer_amex", "issuer_stripe"] as const;

export function MemoryXRay({ data, userRole }: Props) {
  const {
    recalled_memories,
    graph_nodes,
    graph_edges,
    mental_model_before,
    mental_model_after,
    active_directives,
    dispute,
  } = data;

  const [selectedBank, setSelectedBank] = useState<string | null>(null);
  const [bankXRay, setBankXRay] = useState<MemoryXRayResponse | null>(null);
  const [loadingBank, setLoadingBank] = useState(false);
  const [highlightToken, setHighlightToken] = useState<string | null>(null);

  async function inspectBank(bankId: string) {
    setSelectedBank(bankId);
    setLoadingBank(true);
    try {
      const res = await api.getBankXRay(bankId, { role: userRole });
      setBankXRay(res);
    } finally {
      setLoadingBank(false);
    }
  }

  const svgW = 860;
  const svgH = 230;
  const positioned = graph_nodes.map((node, i) => {
    const col = Math.min(3, Math.floor(i / 2));
    const row = i % 2;
    const x = 110 + col * 215;
    const y = graph_nodes.length <= 3 ? 115 : row === 0 ? 64 : 166;
    return { ...node, x, y };
  });
  const posById = Object.fromEntries(positioned.map((n) => [n.id, n]));

  return (
    <div className="space-y-6">
      {/* Interactive SVG Entity-Link Graph */}
      {graph_nodes.length > 0 && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                <Network className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Forensic Entity Graph — 2-Hop Cross-Account Discovery
                </h3>
                <p className="text-xs text-slate-400">
                  Click any node to highlight matching recalled memories &amp; provenance below
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {highlightToken && (
                <button
                  type="button"
                  onClick={() => setHighlightToken(null)}
                  className="rounded-full border border-white/[0.1] px-2.5 py-0.5 text-[11px] text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Clear filter
                </button>
              )}
              <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-mono text-cyan-300">
                {graph_nodes.length} nodes · {graph_edges.length} edges
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/[0.06] bg-slate-950/80 p-2">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[660px] h-auto">
              <defs>
                <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,1 L7,4 L0,7 Z" fill="#38bdf8" opacity="0.7" />
                </marker>
              </defs>

              {graph_edges.map((edge, idx) => {
                const s = posById[edge.source];
                const t = posById[edge.target];
                if (!s || !t) return null;
                const mx = (s.x + t.x) / 2;
                const my = (s.y + t.y) / 2 - 14;
                const d = `M ${s.x} ${s.y} Q ${mx} ${my} ${t.x} ${t.y}`;
                return (
                  <g key={idx}>
                    <path d={d} fill="none" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1.75" markerEnd="url(#arrow)" />
                    <rect x={mx - 48} y={my - 9} width="96" height="17" rx="6" fill="#0f172a" stroke="#1e293b" />
                    <text x={mx} y={my + 3} textAnchor="middle" className="fill-cyan-300 text-[9px] font-mono">
                      {edge.relation}
                    </text>
                  </g>
                );
              })}

              {positioned.map((node) => {
                const style = NODE_FILL[node.kind];
                const active = highlightToken === node.label;
                return (
                  <g
                    key={node.id}
                    className="cursor-pointer"
                    onClick={() => setHighlightToken(active ? null : node.label)}
                  >
                    <rect
                      x={node.x - 86}
                      y={node.y - 24}
                      width="172"
                      height="48"
                      rx="11"
                      fill={style.fill}
                      stroke={active ? "#ffffff" : style.stroke}
                      strokeWidth={active ? "2.4" : "1.4"}
                    />
                    <text x={node.x} y={node.y - 6} textAnchor="middle" fill={style.stroke} className="text-[9px] font-bold uppercase">
                      {node.kind.replace("_", " ")}
                    </text>
                    <text x={node.x} y={node.y + 11} textAnchor="middle" fill={style.text} className="text-[11px] font-mono font-semibold">
                      {node.label.length > 22 ? `${node.label.slice(0, 20)}..` : node.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Column 1: Chronological Recall Timeline with Provenance */}
        <div className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                <GitBranch className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Hindsight <code className="text-cyan-300">recall()</code> — Memory Provenance Trail
                </h3>
                <p className="text-xs text-slate-400">
                  Mode: <code>{data.memory_backend_mode}</code> · Query scoped to {dispute.order_id}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-cyan-500/15 px-2.5 py-1 text-xs font-semibold text-cyan-300 border border-cyan-500/30 tabular-nums">
              {recalled_memories.length} Clues
            </span>
          </div>

          <div className="relative space-y-3 pl-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-px before:bg-slate-700">
            {recalled_memories.map((mem) => {
              const badgeClass =
                CHANNEL_STYLE[mem.source_channel] || "bg-slate-800 text-slate-300 border-slate-700";
              const isHighlighted =
                highlightToken !== null &&
                mem.text.toLowerCase().includes(highlightToken.toLowerCase().split(" ")[0]);
              return (
                <div
                  key={mem.id}
                  className={`relative rounded-xl border p-3.5 transition ${
                    isHighlighted
                      ? "border-cyan-400 bg-cyan-950/30 shadow-md shadow-cyan-500/10"
                      : "border-white/[0.07] bg-slate-950/75 hover:border-cyan-500/40"
                  }`}
                >
                  <span className="absolute -left-[15px] top-4 h-2.5 w-2.5 rounded-full bg-cyan-400 ring-4 ring-[#0b101b]" />
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase ${badgeClass}`}>
                        {mem.source_channel}
                      </span>
                      <span className="text-[11px] text-slate-300 font-mono">{mem.id}</span>
                      <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 border border-white/[0.05]">
                        {mem.bank_id} · {mem.retrieved_via}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
                      <Clock className="h-3 w-3" />
                      <span>{mem.timestamp || "timestamped"}</span>
                      <span className="text-cyan-400 font-semibold">score {mem.relevance_score}</span>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-200">{mem.text}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Column 2: Mental Model Evolution + History + Validated Directives */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/15 text-purple-400 border border-purple-500/30">
                <BrainCircuit className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Mental Model &amp; Version History (<code className="text-purple-300">{mental_model_after.bank_id}</code>)
                </h3>
                <p className="text-xs text-slate-400">
                  Pre-computed issuer belief state injected into <code>reflect()</code>
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-xl border border-white/[0.07] bg-slate-950/60 p-3">
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                  <span className="font-semibold uppercase">Before Case ({mental_model_before.name})</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono">v{mental_model_before.version}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{mental_model_before.content}</p>
              </div>

              <div className="flex justify-center">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-purple-500/15 px-3 py-1 text-[11px] font-semibold text-purple-300 border border-purple-500/30">
                  <Sparkles className="h-3 w-3" /> Post-Mortem Consolidation <ArrowRight className="h-3 w-3" /> v
                  {mental_model_after.version}
                </div>
              </div>

              <div className="rounded-xl border border-purple-500/35 bg-purple-950/20 p-3.5">
                <div className="flex items-center justify-between text-[11px] text-purple-300 mb-1">
                  <span className="font-semibold uppercase">After Case (Updated Playbook)</span>
                  <span className="rounded bg-purple-500/20 px-1.5 py-0.5 font-mono">v{mental_model_after.version}</span>
                </div>
                <p className="text-xs text-purple-100 leading-relaxed">{mental_model_after.content}</p>
              </div>
            </div>

            {mental_model_after.history && mental_model_after.history.length > 0 && (
              <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase">
                  <History className="h-3 w-3" /> Recent Mental Model Revisions
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                  {[...mental_model_after.history].reverse().slice(0, 5).map((h) => (
                    <div key={h.version} className="text-[11px] text-slate-300 flex items-start justify-between gap-2 bg-slate-950/60 px-2.5 py-1.5 rounded-lg">
                      <span>
                        <strong className="font-mono text-purple-300">v{h.version}</strong> · {h.delta_summary}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 shrink-0">{h.trigger_dispute_id}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-white">
                  Validated Directives ({active_directives.length})
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">Enforced on reflect()</span>
            </div>

            {active_directives.length === 0 ? (
              <p className="text-xs text-slate-400">
                No directives promoted yet for {dispute.issuer_bank.toUpperCase()}. Run the 30-day learning simulation to
                watch early losses promote validated bank directives.
              </p>
            ) : (
              <ul className="space-y-2">
                {active_directives.map((d) => (
                  <li
                    key={d.id}
                    className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3 text-xs text-emerald-100"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-emerald-300/80 mb-1">
                      <span className="font-mono">{d.id}</span>
                      <span>
                        From {d.learned_from} · Applied {d.times_applied}x · {d.validated ? "Validated" : "Unvalidated"}
                      </span>
                    </div>
                    <p className="leading-relaxed">{d.rule}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Live Isolated Bank Explorer */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">
              Live Isolated <code className="text-cyan-300">bank_id</code> Explorer
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {BANKS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => void inspectBank(b)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-mono transition cursor-pointer ${
                  selectedBank === b
                    ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                    : "border-white/[0.08] bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        {loadingBank && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" /> Querying Hindsight bank...
          </div>
        )}

        {bankXRay && !loadingBank && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-white/[0.06] text-xs">
            <div className="rounded-xl border border-white/[0.06] bg-slate-950/70 p-3.5">
              <div className="text-slate-400 mb-1">
                Stored Memories ({bankXRay.stored_memories_count}) ·{" "}
                <span className="text-cyan-300 font-mono">{bankXRay.memory_backend_mode}</span>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {bankXRay.recent_memories.slice(0, 4).map((m) => (
                  <div key={m.id} className="text-slate-300 border-b border-white/[0.04] pb-1">
                    <span className="font-mono text-[10px] text-cyan-300">{m.id}: </span>
                    {m.text}
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-slate-950/70 p-3.5">
              <div className="text-slate-400 mb-1">Mental Models ({bankXRay.mental_models.length})</div>
              {bankXRay.mental_models.map((mm, i) => (
                <p key={i} className="text-purple-200 leading-relaxed">
                  <strong>{mm.name} (v{mm.version}):</strong> {mm.content}
                </p>
              ))}
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-slate-950/70 p-3.5">
              <div className="text-slate-400 mb-1">Directives ({bankXRay.directives.length})</div>
              {bankXRay.directives.length === 0 ? (
                <p className="text-slate-500">No directives stored in this bank.</p>
              ) : (
                bankXRay.directives.map((d) => (
                  <p key={d.id} className="text-emerald-200 mb-1.5">
                    • {d.rule}
                  </p>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
