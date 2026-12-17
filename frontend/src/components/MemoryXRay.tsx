"use client";

import React, { useState } from "react";
import { ArrowRight, BrainCircuit, Clock, Database, GitBranch, History, Loader2, Network, Shield, Sparkles } from "lucide-react";
import { api, DisputeComparisonResponse, EntityGraphNode, MemoryXRayResponse, UserRole } from "@/lib/api";

interface Props {
  data: DisputeComparisonResponse;
  userRole: UserRole;
}

const CHANNEL_STYLE: Record<string, string> = {
  order: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
  carrier_pod: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
  support_chat: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  telemetry: "bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE]",
  approval: "bg-[#F3F4F6] text-[#111827] border-[#D1D5DB]",
};

const NODE_FILL: Record<EntityGraphNode["kind"], { stroke: string; fill: string; text: string; tag: string }> = {
  buyer: { stroke: "#DC2626", fill: "#FEF2F2", text: "#7F1D1D", tag: "#B91C1C" },
  device: { stroke: "#1D4ED8", fill: "#EFF6FF", text: "#1E3A8A", tag: "#1D4ED8" },
  alt_account: { stroke: "#D97706", fill: "#FFFBEB", text: "#78350F", tag: "#B45309" },
  pod: { stroke: "#059669", fill: "#ECFDF5", text: "#064E3B", tag: "#047857" },
  ticket: { stroke: "#B45309", fill: "#FFFBEB", text: "#78350F", tag: "#92400E" },
  telemetry: { stroke: "#4338CA", fill: "#EEF2FF", text: "#312E81", tag: "#4338CA" },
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

  const svgW = 1040;
  const svgH = 290;
  const nodeW = 184;
  const nodeH = 54;
  const colX = [145, 520, 895];
  const rowY = [74, 216];

  const preferredSlot: Record<EntityGraphNode["kind"], [number, number]> = {
    buyer: [0, 0],
    device: [0, 1],
    pod: [1, 0],
    alt_account: [1, 1],
    ticket: [2, 0],
    telemetry: [2, 1],
  };

  const occupied = new Set<string>();
  const positioned = graph_nodes.map((node, idx) => {
    const [prefC, prefR] = preferredSlot[node.kind] || [Math.min(2, Math.floor(idx / 2)), idx % 2];
    let c = prefC;
    let r = prefR;
    if (occupied.has(`${c}-${r}`)) {
      outer: for (let ci = 0; ci < 3; ci++) {
        for (let ri = 0; ri < 2; ri++) {
          if (!occupied.has(`${ci}-${ri}`)) {
            c = ci;
            r = ri;
            break outer;
          }
        }
      }
    }
    occupied.add(`${c}-${r}`);
    return { ...node, x: colX[c] ?? 520, y: rowY[r] ?? 145 };
  });
  const posById = Object.fromEntries(positioned.map((n) => [n.id, n]));

  return (
    <div className="space-y-6">
      {/* Interactive SVG Entity-Link Graph */}
      {graph_nodes.length > 0 && (
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                <Network className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#111827]">
                  Forensic Entity Graph — 2-Hop Cross-Account Discovery
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Click any node to highlight matching recalled memories &amp; provenance below
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {highlightToken && (
                <button
                  type="button"
                  onClick={() => setHighlightToken(null)}
                  className="rounded-md border border-[#D1D5DB] bg-white px-2.5 py-0.5 text-[11px] text-[#374151] hover:bg-[#F9FAFB] cursor-pointer"
                >
                  Clear filter
                </button>
              )}
              <span className="rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1 text-[11px] font-mono text-[#374151]">
                {graph_nodes.length} nodes · {graph_edges.length} edges
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-2">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[660px] h-auto">
              <defs>
                <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,1 L7,4 L0,7 Z" fill="#6B7280" />
                </marker>
              </defs>

              {graph_edges.map((edge, idx) => {
                const s = posById[edge.source];
                const t = posById[edge.target];
                if (!s || !t) return null;

                const sameCol = Math.abs(s.x - t.x) < 10;
                const sameRow = Math.abs(s.y - t.y) < 10;
                let x1 = s.x;
                let y1 = s.y;
                let x2 = t.x;
                let y2 = t.y;
                let d = "";
                let lx = (s.x + t.x) / 2;
                let ly = (s.y + t.y) / 2;

                if (sameCol) {
                  const goingDown = t.y > s.y;
                  y1 = s.y + (goingDown ? nodeH / 2 + 2 : -(nodeH / 2 + 2));
                  y2 = t.y + (goingDown ? -(nodeH / 2 + 6) : nodeH / 2 + 6);
                  d = `M ${x1} ${y1} L ${x2} ${y2}`;
                  lx = x1;
                  ly = (y1 + y2) / 2;
                } else {
                  const goingRight = t.x > s.x;
                  x1 = s.x + (goingRight ? nodeW / 2 + 2 : -(nodeW / 2 + 2));
                  x2 = t.x + (goingRight ? -(nodeW / 2 + 6) : nodeW / 2 + 6);
                  const c1x = x1 + (x2 - x1) * 0.45;
                  const c2x = x1 + (x2 - x1) * 0.55;
                  d = `M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`;
                  lx = (x1 + x2) / 2;
                  ly = sameRow ? y1 - 14 : (y1 + y2) / 2;
                }

                const labelW = Math.max(88, Math.min(138, edge.relation.length * 6.2 + 22));
                return (
                  <g key={idx}>
                    <path d={d} fill="none" stroke="#94A3B8" strokeWidth="1.5" markerEnd="url(#arrow)" />
                    <rect
                      x={lx - labelW / 2}
                      y={ly - 10}
                      width={labelW}
                      height="20"
                      rx="6"
                      fill="#FFFFFF"
                      stroke="#CBD5E1"
                    />
                    <text x={lx} y={ly + 3.5} textAnchor="middle" className="fill-[#334155] text-[9.5px] font-mono">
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
                      x={node.x - nodeW / 2}
                      y={node.y - nodeH / 2}
                      width={nodeW}
                      height={nodeH}
                      rx="10"
                      fill={style.fill}
                      stroke={active ? "#0A2540" : style.stroke}
                      strokeWidth={active ? "2.2" : "1.2"}
                    />
                    <text x={node.x} y={node.y - 7} textAnchor="middle" fill={style.tag} className="text-[9.5px] font-bold uppercase tracking-wide">
                      {node.kind.replace("_", " ")}
                    </text>
                    <text x={node.x} y={node.y + 12} textAnchor="middle" fill={style.text} className="text-[11px] font-mono font-semibold">
                      {node.label.length > 24 ? `${node.label.slice(0, 22)}..` : node.label}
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
        <div className="lg:col-span-7 rounded-xl border border-[#E5E7EB] bg-white p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                <GitBranch className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#111827]">
                  Hindsight <code className="text-[#1D4ED8]">recall()</code> — Memory Provenance Trail
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Mode: <code>{data.memory_backend_mode}</code> · Query scoped to {dispute.order_id}
                </p>
              </div>
            </div>
            <span className="rounded-md bg-[#F3F4F6] px-2.5 py-1 text-xs font-semibold text-[#111827] border border-[#E5E7EB] tabular-nums">
              {recalled_memories.length} Clues
            </span>
          </div>

          <div className="relative space-y-3 pl-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-px before:bg-[#E5E7EB]">
            {recalled_memories.map((mem) => {
              const badgeClass =
                CHANNEL_STYLE[mem.source_channel] || "bg-[#F3F4F6] text-[#374151] border-[#E5E7EB]";
              const isHighlighted =
                highlightToken !== null &&
                mem.text.toLowerCase().includes(highlightToken.toLowerCase().split(" ")[0]);
              return (
                <div
                  key={mem.id}
                  className={`relative rounded-lg border p-3.5 transition ${isHighlighted
                    ? "border-[#111827] bg-[#F9FAFB] shadow-xs"
                    : "border-[#E5E7EB] bg-white hover:border-[#D1D5DB]"
                    }`}
                >
                  <span className="absolute -left-[15px] top-4 h-2.5 w-2.5 rounded-full bg-[#111827] ring-4 ring-white" />
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold uppercase ${badgeClass}`}>
                        {mem.source_channel}
                      </span>
                      <span className="text-[11px] text-[#374151] font-mono">{mem.id}</span>
                      <span className="rounded bg-[#F9FAFB] px-1.5 py-0.5 text-[10px] font-mono text-[#6B7280] border border-[#E5E7EB]">
                        {mem.bank_id} · {mem.retrieved_via}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-[#6B7280] font-mono tabular-nums">
                      <Clock className="h-3 w-3" />
                      <span>{mem.timestamp || "timestamped"}</span>
                      <span className="text-[#111827] font-semibold">score {mem.relevance_score}</span>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-[#374151]">{mem.text}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Column 2: Mental Model Evolution + History + Validated Directives */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 space-y-4 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4338CA] border border-[#C7D2FE]">
                <BrainCircuit className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#111827]">
                  Mental Model &amp; History (<code className="text-[#4338CA]">{mental_model_after.bank_id}</code>)
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Pre-computed issuer belief state injected into <code>reflect()</code>
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3">
                <div className="flex items-center justify-between text-[11px] text-[#6B7280] mb-1">
                  <span className="font-semibold uppercase">Before Case ({mental_model_before.name})</span>
                  <span className="rounded bg-white border border-[#E5E7EB] px-1.5 py-0.5 font-mono text-[#111827]">
                    v{mental_model_before.version}
                  </span>
                </div>
                <p className="text-xs text-[#4B5563] leading-relaxed">{mental_model_before.content}</p>
              </div>

              <div className="flex justify-center">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 text-[11px] font-semibold text-[#3730A3] border border-[#C7D2FE]">
                  <Sparkles className="h-3 w-3" /> Post-Mortem Consolidation <ArrowRight className="h-3 w-3" /> v
                  {mental_model_after.version}
                </div>
              </div>

              <div className="rounded-lg border border-[#C7D2FE] bg-[#EEF2FF]/60 p-3.5">
                <div className="flex items-center justify-between text-[11px] text-[#3730A3] mb-1">
                  <span className="font-semibold uppercase">After Case (Updated Playbook)</span>
                  <span className="rounded bg-white border border-[#C7D2FE] px-1.5 py-0.5 font-mono">
                    v{mental_model_after.version}
                  </span>
                </div>
                <p className="text-xs text-[#1E1B4B] leading-relaxed">{mental_model_after.content}</p>
              </div>
            </div>

            {mental_model_after.history && mental_model_after.history.length > 0 && (
              <div className="pt-2 border-t border-[#F3F4F6] space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7280] uppercase">
                  <History className="h-3 w-3" /> Recent Mental Model Revisions
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                  {[...mental_model_after.history].reverse().slice(0, 5).map((h) => (
                    <div key={h.version} className="text-[11px] text-[#374151] flex items-start justify-between gap-2 bg-[#F9FAFB] border border-[#E5E7EB] px-2.5 py-1.5 rounded-md">
                      <span>
                        <strong className="font-mono text-[#4338CA]">v{h.version}</strong> · {h.delta_summary}
                      </span>
                      <span className="font-mono text-[10px] text-[#6B7280] shrink-0">{h.trigger_dispute_id}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#047857]" />
                <h3 className="text-sm font-semibold text-[#111827]">
                  Validated Directives ({active_directives.length})
                </h3>
              </div>
              <span className="text-[11px] text-[#6B7280]">Enforced on reflect()</span>
            </div>

            {active_directives.length === 0 ? (
              <p className="text-xs text-[#6B7280]">
                No directives promoted yet for {dispute.issuer_bank.toUpperCase()}. Run the 30-day learning benchmark to
                watch early losses promote validated bank directives.
              </p>
            ) : (
              <ul className="space-y-2">
                {active_directives.map((d) => (
                  <li
                    key={d.id}
                    className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs text-[#065F46]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#047857] mb-1">
                      <span className="font-mono font-semibold">{d.id}</span>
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
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-[#374151]" />
            <h3 className="text-sm font-semibold text-[#111827]">
              Live Isolated <code className="text-[#1D4ED8]">bank_id</code> Explorer
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {BANKS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => void inspectBank(b)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-mono transition cursor-pointer ${selectedBank === b
                  ? "border-[#111827] bg-[#111827] text-white"
                  : "border-[#E5E7EB] bg-[#F9FAFB] text-[#374151] hover:bg-[#F3F4F6]"
                  }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        {loadingBank && (
          <div className="flex items-center gap-2 text-xs text-[#6B7280]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#111827]" /> Querying Hindsight bank...
          </div>
        )}

        {bankXRay && !loadingBank && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#F3F4F6] text-xs">
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
              <div className="text-[#6B7280] mb-1.5">
                Stored Memories ({bankXRay.stored_memories_count}) ·{" "}
                <span className="text-[#111827] font-mono font-medium">{bankXRay.memory_backend_mode}</span>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {bankXRay.recent_memories.slice(0, 4).map((m) => (
                  <div key={m.id} className="text-[#374151] border-b border-[#E5E7EB] pb-1">
                    <span className="font-mono text-[10px] text-[#1D4ED8]">{m.id}: </span>
                    {m.text}
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
              <div className="text-[#6B7280] mb-1.5">Mental Models ({bankXRay.mental_models.length})</div>
              {bankXRay.mental_models.map((mm, i) => (
                <p key={i} className="text-[#374151] leading-relaxed">
                  <strong className="text-[#111827]">{mm.name} (v{mm.version}):</strong> {mm.content}
                </p>
              ))}
            </div>
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
              <div className="text-[#6B7280] mb-1.5">Directives ({bankXRay.directives.length})</div>
              {bankXRay.directives.length === 0 ? (
                <p className="text-[#9CA3AF]">No directives stored in this bank.</p>
              ) : (
                bankXRay.directives.map((d) => (
                  <p key={d.id} className="text-[#065F46] mb-1.5">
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
