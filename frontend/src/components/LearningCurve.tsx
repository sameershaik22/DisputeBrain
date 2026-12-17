"use client";

import React, { useState } from "react";
import { Award, DollarSign, Info, ShieldCheck, TrendingUp } from "lucide-react";
import { SimulationPoint, SimulationResponse } from "@/lib/api";

interface Props {
  sim: SimulationResponse;
}

export function LearningCurve({ sim }: Props) {
  const [hovered, setHovered] = useState<SimulationPoint | null>(sim.points[sim.points.length - 1] ?? null);

  const width = 820;
  const height = 270;
  const padX = 46;
  const padY = 26;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const toX = (idx: number) =>
    padX + (sim.points.length <= 1 ? 0 : (idx / (sim.points.length - 1)) * plotW);
  const toY = (pct: number) => padY + plotH - (pct / 100) * plotH;

  const memoryPath = sim.points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(p.cumulative_memory_win_rate).toFixed(1)}`)
    .join(" ");

  const retrievalPath = sim.points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(p.cumulative_retrieval_only_win_rate).toFixed(1)}`)
    .join(" ");

  const statelessPath = sim.points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(p.cumulative_stateless_win_rate).toFixed(1)}`)
    .join(" ");

  const netGain = sim.memory_recovered_usd - sim.stateless_recovered_usd;

  return (
    <div className="space-y-6">
      {/* Honest Simulated Benchmark Disclaimer */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 flex items-center gap-3 text-xs text-amber-200">
        <Info className="h-4 w-4 text-amber-400 shrink-0" />
        <span>
          <strong>SIMULATED BENCHMARK:</strong> {sim.simulation_disclaimer}
        </span>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4">
          <div className="flex items-center justify-between text-xs text-emerald-300 font-medium">
            <span>Full Hindsight Win Rate (Sim)</span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-bold text-white font-mono">{sim.memory_win_rate}%</div>
          <div className="text-xs text-emerald-300/80 mt-1">
            Retrieval-Only: {sim.retrieval_only_win_rate}% · Stateless: {sim.stateless_win_rate}%
          </div>
        </div>

        <div className="rounded-2xl border border-cyan-500/30 bg-cyan-950/20 p-4">
          <div className="flex items-center justify-between text-xs text-cyan-300 font-medium">
            <span>Simulated Recovery (30 Cases)</span>
            <DollarSign className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-bold text-white font-mono">
            ${sim.memory_recovered_usd.toLocaleString("en-US")}
          </div>
          <div className="text-xs text-cyan-300/80 mt-1">
            +${netGain.toLocaleString("en-US")} simulated delta over stateless
          </div>
        </div>

        <div className="rounded-2xl border border-purple-500/30 bg-purple-950/20 p-4">
          <div className="flex items-center justify-between text-xs text-purple-300 font-medium">
            <span>Unseen Holdout ({sim.unseen_holdout_count} Cases)</span>
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-bold text-white font-mono">{sim.unseen_memory_win_rate}%</div>
          <div className="text-xs text-purple-300/80 mt-1">
            vs {sim.unseen_stateless_win_rate}% stateless on unseen disputes
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-4">
          <div className="flex items-center justify-between text-xs text-slate-300 font-medium">
            <span>Validated Directives</span>
            <Award className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-3xl font-bold text-white font-mono">{sim.final_directives.length}</div>
          <div className="text-xs text-slate-400 mt-1">Across {sim.final_mental_models.length} isolated issuer banks</div>
        </div>
      </div>

      {/* Interactive 3-Way SVG Learning Curve */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-semibold text-white">
              3-Way Ablation Curve: Stateless vs. Retrieval-Only vs. Full Hindsight (Day 1 → Day 30)
            </h3>
            <p className="text-xs text-slate-400">
              Proves that Mental Models + Directives drive the jump beyond simple recall; hover any point to inspect.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Full Hindsight
            </span>
            <span className="inline-flex items-center gap-1.5 text-cyan-300">
              <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" /> Retrieval Only
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" /> Stateless
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Directive Learned
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[600px] h-auto">
            {[0, 25, 50, 75, 100].map((pct) => {
              const y = toY(pct);
              return (
                <g key={pct}>
                  <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#1e293b" strokeDasharray="4 4" />
                  <text x={padX - 10} y={y + 4} textAnchor="end" className="fill-slate-500 text-[10px]">
                    {pct}%
                  </text>
                </g>
              );
            })}

            <path d={statelessPath} fill="none" stroke="#fb7185" strokeWidth="2.2" strokeDasharray="6 4" />
            <path d={retrievalPath} fill="none" stroke="#22d3ee" strokeWidth="2.4" strokeDasharray="3 3" />
            <path d={memoryPath} fill="none" stroke="#34d399" strokeWidth="3.5" />

            {sim.points.map((p, i) => {
              const cx = toX(i);
              const cy = toY(p.cumulative_memory_win_rate);
              const isSelected = hovered?.dispute_id === p.dispute_id;
              return (
                <g key={p.dispute_id} className="cursor-pointer" onMouseEnter={() => setHovered(p)}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={p.learned_rule ? 6 : isSelected ? 5.5 : 3.5}
                    className={
                      p.learned_rule
                        ? "fill-amber-400 stroke-slate-950 stroke-2"
                        : "fill-emerald-400 stroke-slate-950 stroke-1"
                    }
                  />
                  {(i === 0 || i === 9 || i === 19 || i === sim.points.length - 1) && (
                    <text x={cx} y={height - 6} textAnchor="middle" className="fill-slate-400 text-[10px]">
                      #{p.dispute_number}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {hovered && (
          <div className="mt-4 rounded-xl border border-white/[0.07] bg-slate-950/75 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">
                  Case #{hovered.dispute_number} ({hovered.dispute_id})
                </span>
                <span className="uppercase text-cyan-300 font-semibold">
                  {hovered.issuer_bank} {hovered.reason_code}
                </span>
                <span className="text-slate-400 font-mono">${hovered.amount_usd.toLocaleString()}</span>
              </div>
              {hovered.learned_rule ? (
                <div className="text-amber-300 font-medium">New Directive Promoted: {hovered.learned_rule}</div>
              ) : (
                <div className="text-slate-400">
                  Full Hindsight: <strong className={hovered.memory_won ? "text-emerald-300" : "text-rose-300"}>{hovered.memory_won ? "WON" : "LOST"}</strong>{" "}
                  | Retrieval-Only: <strong className={hovered.retrieval_only_won ? "text-cyan-300" : "text-rose-300"}>{hovered.retrieval_only_won ? "WON" : "LOST"}</strong>{" "}
                  | Stateless: <strong className={hovered.stateless_won ? "text-emerald-300" : "text-rose-300"}>{hovered.stateless_won ? "WON" : "LOST"}</strong>
                </div>
              )}
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="text-emerald-300 font-semibold">
                Full: {hovered.cumulative_memory_win_rate}% (${hovered.cumulative_memory_recovered_usd.toLocaleString()})
              </div>
              <div className="text-cyan-300">
                Retrieval Only: {hovered.cumulative_retrieval_only_win_rate}% | Stateless: {hovered.cumulative_stateless_win_rate}%
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Reproducible Ablation Evaluation Table */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0b101b]/90 p-6 overflow-x-auto">
        <h3 className="text-sm font-semibold text-white mb-4">
          Reproducible Benchmark Metrics (Simulated 30-Case Suite)
        </h3>
        <table className="w-full text-left text-xs tabular-nums">
          <thead>
            <tr className="border-b border-white/[0.08] text-slate-400 uppercase text-[11px]">
              <th className="py-2 pr-4">Track</th>
              <th className="py-2 pr-4">Sim Win Rate</th>
              <th className="py-2 pr-4">Precision</th>
              <th className="py-2 pr-4">Recall</th>
              <th className="py-2 pr-4">Entity Link Acc</th>
              <th className="py-2 pr-4">Unsupported Claims</th>
              <th className="py-2 pr-4">Completeness</th>
              <th className="py-2">Retrieval Rel</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] font-mono">
            {sim.ablation_tracks.map((tr) => (
              <tr key={tr.track_name} className="text-slate-200">
                <td className="py-2.5 pr-4 font-sans font-semibold text-white">{tr.track_name}</td>
                <td className="py-2.5 pr-4 text-emerald-300 font-bold">{tr.simulated_win_rate}%</td>
                <td className="py-2.5 pr-4">{tr.evidence_precision}%</td>
                <td className="py-2.5 pr-4">{tr.evidence_recall}%</td>
                <td className="py-2.5 pr-4">{tr.entity_link_accuracy}%</td>
                <td className="py-2.5 pr-4 text-amber-300">{tr.unsupported_claim_rate}%</td>
                <td className="py-2.5 pr-4">{tr.investigation_completeness}%</td>
                <td className="py-2.5">{tr.retrieval_relevance}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
