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
      <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 flex items-center gap-3 text-xs text-[#92400E]">
        <Info className="h-4 w-4 text-[#B45309] shrink-0" />
        <span>
          <strong>SIMULATED BENCHMARK:</strong> {sim.simulation_disclaimer}
        </span>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#6B7280] font-medium">
            <span>Full Hindsight Win Rate (Sim)</span>
            <TrendingUp className="h-4 w-4 text-[#047857]" />
          </div>
          <div className="mt-2 text-3xl font-semibold text-[#111827] font-mono">{sim.memory_win_rate}%</div>
          <div className="text-xs text-[#6B7280] mt-1">
            Retrieval-Only: {sim.retrieval_only_win_rate}% · Stateless: {sim.stateless_win_rate}%
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#6B7280] font-medium">
            <span>Simulated Recovery (30 Cases)</span>
            <DollarSign className="h-4 w-4 text-[#111827]" />
          </div>
          <div className="mt-2 text-3xl font-semibold text-[#111827] font-mono">
            ${sim.memory_recovered_usd.toLocaleString("en-US")}
          </div>
          <div className="text-xs text-[#047857] mt-1">
            +${netGain.toLocaleString("en-US")} simulated delta over stateless
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#6B7280] font-medium">
            <span>Unseen Holdout ({sim.unseen_holdout_count} Cases)</span>
            <ShieldCheck className="h-4 w-4 text-[#4338CA]" />
          </div>
          <div className="mt-2 text-3xl font-semibold text-[#111827] font-mono">{sim.unseen_memory_win_rate}%</div>
          <div className="text-xs text-[#6B7280] mt-1">
            vs {sim.unseen_stateless_win_rate}% stateless on unseen disputes
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#6B7280] font-medium">
            <span>Validated Directives</span>
            <Award className="h-4 w-4 text-[#B45309]" />
          </div>
          <div className="mt-2 text-3xl font-semibold text-[#111827] font-mono">{sim.final_directives.length}</div>
          <div className="text-xs text-[#6B7280] mt-1">Across {sim.final_mental_models.length} isolated issuer banks</div>
        </div>
      </div>

      {/* Interactive 3-Way SVG Learning Curve */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-semibold text-[#111827]">
              3-Way Ablation Curve: Stateless vs. Retrieval-Only vs. Full Hindsight (Day 1 → Day 30)
            </h3>
            <p className="text-xs text-[#6B7280]">
              Proves that Mental Models + Directives drive the jump beyond simple recall; hover any point to inspect.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#374151]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#047857]" /> Full Hindsight
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1D4ED8]" /> Retrieval Only
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> Stateless
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" /> Directive Learned
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[600px] h-auto">
            {[0, 25, 50, 75, 100].map((pct) => {
              const y = toY(pct);
              return (
                <g key={pct}>
                  <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#E5E7EB" strokeDasharray="4 4" />
                  <text x={padX - 10} y={y + 4} textAnchor="end" className="fill-[#6B7280] text-[10px]">
                    {pct}%
                  </text>
                </g>
              );
            })}

            <path d={statelessPath} fill="none" stroke="#DC2626" strokeWidth="2" strokeDasharray="6 4" />
            <path d={retrievalPath} fill="none" stroke="#1D4ED8" strokeWidth="2.2" strokeDasharray="3 3" />
            <path d={memoryPath} fill="none" stroke="#047857" strokeWidth="3" />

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
                        ? "fill-[#D97706] stroke-white stroke-2"
                        : "fill-[#047857] stroke-white stroke-1"
                    }
                  />
                  {(i === 0 || i === 9 || i === 19 || i === sim.points.length - 1) && (
                    <text x={cx} y={height - 6} textAnchor="middle" className="fill-[#6B7280] text-[10px]">
                      #{p.dispute_number}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {hovered && (
          <div className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#111827]">
                  Case #{hovered.dispute_number} ({hovered.dispute_id})
                </span>
                <span className="uppercase text-[#1D4ED8] font-semibold">
                  {hovered.issuer_bank} {hovered.reason_code}
                </span>
                <span className="text-[#6B7280] font-mono">${hovered.amount_usd.toLocaleString()}</span>
              </div>
              {hovered.learned_rule ? (
                <div className="text-[#B45309] font-medium">New Directive Promoted: {hovered.learned_rule}</div>
              ) : (
                <div className="text-[#4B5563]">
                  Full Hindsight: <strong className={hovered.memory_won ? "text-[#047857]" : "text-[#B91C1C]"}>{hovered.memory_won ? "WON" : "LOST"}</strong>{" "}
                  | Retrieval-Only: <strong className={hovered.retrieval_only_won ? "text-[#1D4ED8]" : "text-[#B91C1C]"}>{hovered.retrieval_only_won ? "WON" : "LOST"}</strong>{" "}
                  | Stateless: <strong className={hovered.stateless_won ? "text-[#047857]" : "text-[#B91C1C]"}>{hovered.stateless_won ? "WON" : "LOST"}</strong>
                </div>
              )}
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="text-[#047857] font-semibold">
                Full: {hovered.cumulative_memory_win_rate}% (${hovered.cumulative_memory_recovered_usd.toLocaleString()})
              </div>
              <div className="text-[#4B5563]">
                Retrieval Only: {hovered.cumulative_retrieval_only_win_rate}% | Stateless: {hovered.cumulative_stateless_win_rate}%
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Reproducible Ablation Evaluation Table */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 overflow-x-auto shadow-xs">
        <h3 className="text-sm font-semibold text-[#111827] mb-4">
          Reproducible Benchmark Metrics (Simulated 30-Case Suite)
        </h3>
        <table className="w-full text-left text-xs tabular-nums">
          <thead>
            <tr className="border-b border-[#E5E7EB] text-[#6B7280] uppercase text-[11px]">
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
          <tbody className="divide-y divide-[#F3F4F6] font-mono">
            {sim.ablation_tracks.map((tr) => (
              <tr key={tr.track_name} className="text-[#374151]">
                <td className="py-2.5 pr-4 font-sans font-semibold text-[#111827]">{tr.track_name}</td>
                <td className="py-2.5 pr-4 text-[#047857] font-bold">{tr.simulated_win_rate}%</td>
                <td className="py-2.5 pr-4">{tr.evidence_precision}%</td>
                <td className="py-2.5 pr-4">{tr.evidence_recall}%</td>
                <td className="py-2.5 pr-4">{tr.entity_link_accuracy}%</td>
                <td className="py-2.5 pr-4 text-[#B45309]">{tr.unsupported_claim_rate}%</td>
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
