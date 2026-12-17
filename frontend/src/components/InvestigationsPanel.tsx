"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, DatabaseZap, Filter, Loader2, Search } from "lucide-react";
import { ApprovalRecord, DisputeCase, DisputeComparisonResponse, UserRole } from "@/lib/api";
import { SplitComparison } from "@/components/SplitComparison";
import { LiveMemoryLab } from "@/components/LiveMemoryLab";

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
  selectedId: string;
  comparison: DisputeComparisonResponse | null;
  history: CaseHistoryRow[];
  approvals: ApprovalRecord[];
  loading: boolean;
  userRole: UserRole;
  onSelectDispute: (disputeId: string) => void;
  onSolvedCustom: (res: DisputeComparisonResponse) => void;
}

export function InvestigationsPanel({
  disputes,
  selectedId,
  comparison,
  history,
  approvals,
  loading,
  userRole,
  onSelectDispute,
  onSolvedCustom,
}: Props) {
  const [search, setSearch] = useState("");
  const [issuerFilter, setIssuerFilter] = useState<"all" | "chase" | "amex" | "stripe">("all");
  const [reasonFilter, setReasonFilter] = useState<"all" | "13.1" | "C08" | "10.4">("all");
  const [minAmount, setMinAmount] = useState<"all" | "1000" | "1500">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "investigated" | "pending" | "approved">("all");
  const [showLiveLab, setShowLiveLab] = useState(false);
  const [showTable, setShowTable] = useState(true);

  const investigatedIds = useMemo(() => new Set(history.map((h) => h.dispute_id)), [history]);
  const approvedIds = useMemo(() => new Set(approvals.filter((a) => !a.is_stale).map((a) => a.dispute_id)), [approvals]);
  const latestByDispute = useMemo(() => {
    const map = new Map<string, CaseHistoryRow>();
    for (const row of history) {
      if (!map.has(row.dispute_id)) map.set(row.dispute_id, row);
    }
    return map;
  }, [history]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return disputes.filter((d) => {
      if (issuerFilter !== "all" && d.issuer_bank !== issuerFilter) return false;
      if (reasonFilter !== "all" && d.reason_code !== reasonFilter) return false;
      if (minAmount !== "all" && d.amount_usd < Number(minAmount)) return false;
      if (statusFilter === "investigated" && !investigatedIds.has(d.dispute_id)) return false;
      if (statusFilter === "pending" && investigatedIds.has(d.dispute_id)) return false;
      if (statusFilter === "approved" && !approvedIds.has(d.dispute_id)) return false;
      if (q) {
        const hay = `${d.dispute_id} ${d.order_id} ${d.customer_name} ${d.customer_email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [disputes, issuerFilter, reasonFilter, minAmount, statusFilter, search, investigatedIds, approvedIds]);

  return (
    <div className="space-y-6">
      {/* Searchable Case Table Card */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white shadow-xs">
        <div className="px-5 py-4 border-b border-[#F1F5F9] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0A2540]">Dispute Cases ({filtered.length} of {disputes.length})</h2>
            <p className="text-xs text-[#64748B]">Search and filter chargebacks, then click any row to inspect forensic evidence.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLiveLab((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0A2540] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <DatabaseZap className="h-3.5 w-3.5 text-[#2563EB]" />
              {showLiveLab ? "Hide Live Retain Lab" : "Live Retain & Custom Case"}
            </button>
            <button
              type="button"
              onClick={() => setShowTable((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#475563] hover:bg-[#F1F5F9] cursor-pointer"
            >
              {showTable ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {showTable ? "Collapse Table" : "Expand Table"}
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        {showTable && (
          <>
            <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="h-3.5 w-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search dispute ID, order, customer or email..."
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-8 pr-3 py-1.5 text-xs text-[#0A2540] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Filter className="h-3.5 w-3.5 text-[#64748B]" />
                <select
                  aria-label="Filter issuer"
                  value={issuerFilter}
                  onChange={(e) => setIssuerFilter(e.target.value as typeof issuerFilter)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0A2540]"
                >
                  <option value="all">All Issuers</option>
                  <option value="chase">Chase</option>
                  <option value="amex">Amex</option>
                  <option value="stripe">Stripe</option>
                </select>

                <select
                  aria-label="Filter reason code"
                  value={reasonFilter}
                  onChange={(e) => setReasonFilter(e.target.value as typeof reasonFilter)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0A2540]"
                >
                  <option value="all">All Codes</option>
                  <option value="13.1">13.1 (Not Received)</option>
                  <option value="C08">C08 (Cancelled / NR)</option>
                  <option value="10.4">10.4 (Card Absent)</option>
                </select>

                <select
                  aria-label="Filter minimum amount"
                  value={minAmount}
                  onChange={(e) => setMinAmount(e.target.value as typeof minAmount)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0A2540]"
                >
                  <option value="all">Any Amount</option>
                  <option value="1000">≥ $1,000</option>
                  <option value="1500">≥ $1,500 (Gate)</option>
                </select>

                <select
                  aria-label="Filter status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0A2540]"
                >
                  <option value="all">All Statuses</option>
                  <option value="investigated">Investigated</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                </select>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#64748B]">
                No disputes match your active filters.
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="sticky top-0 bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] uppercase text-[#64748B]">
                    <tr>
                      <th className="py-2.5 px-4">Dispute</th>
                      <th className="py-2.5 px-4">Customer</th>
                      <th className="py-2.5 px-4">Issuer · Code</th>
                      <th className="py-2.5 px-4">Amount</th>
                      <th className="py-2.5 px-4">Filed</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filtered.map((d) => {
                      const active = d.dispute_id === selectedId;
                      const hist = latestByDispute.get(d.dispute_id);
                      const isApproved = approvedIds.has(d.dispute_id);
                      return (
                        <tr
                          key={d.dispute_id}
                          onClick={() => onSelectDispute(d.dispute_id)}
                          className={`cursor-pointer transition ${
                            active ? "bg-[#EFF6FF]" : "hover:bg-[#F8FAFC]"
                          }`}
                        >
                          <td className="py-2.5 px-4 font-mono font-semibold text-[#0A2540]">
                            {d.dispute_id}
                            {d.is_hero_case && (
                              <span className="ml-1.5 rounded bg-[#DBEAFE] px-1.5 py-0.5 text-[10px] text-[#1D4ED8]">
                                HERO
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-medium text-[#0A2540]">{d.customer_name}</div>
                            <div className="text-[11px] text-[#64748B] font-mono">{d.customer_email}</div>
                          </td>
                          <td className="py-2.5 px-4 font-mono uppercase text-[#475563]">
                            {d.issuer_bank} · {d.reason_code}
                          </td>
                          <td className="py-2.5 px-4 font-mono font-semibold text-[#0A2540]">
                            ${d.amount_usd.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[#64748B]">{d.dispute_date}</td>
                          <td className="py-2.5 px-4">
                            {isApproved ? (
                              <span className="rounded bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#047857] border border-[#A7F3D0]">
                                Approved
                              </span>
                            ) : hist ? (
                              <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8] border border-[#BFDBFE]">
                                Investigated ({hist.sim_status})
                              </span>
                            ) : (
                              <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-medium text-[#64748B]">
                                Unreviewed
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <span className="text-xs font-medium text-[#2563EB]">
                              {active ? "Inspecting" : "Open"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {/* Collapsible Live Retain Lab */}
      {showLiveLab && (
        <LiveMemoryLab
          userRole={userRole}
          onSolved={(res) => {
            setShowLiveLab(false);
            onSolvedCustom(res);
          }}
        />
      )}

      {/* Detailed Investigation Workspace */}
      {loading && !comparison ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-12 flex items-center justify-center gap-3 text-xs text-[#64748B]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" /> Running investigation...
        </div>
      ) : comparison ? (
        <SplitComparison data={comparison} />
      ) : null}
    </div>
  );
}
