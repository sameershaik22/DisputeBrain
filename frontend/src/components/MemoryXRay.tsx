"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  BrainCircuit,
  Clock,
  Database,
  Filter,
  GitBranch,
  History,
  Loader2,
  Maximize2,
  Network,
  Search,
  Shield,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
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
  approval: "bg-[#F1F5F9] text-[#0A2540] border-[#CBD5E1]",
};

const NODE_PALETTE: Record<
  EntityGraphNode["kind"],
  { ring: string; tint: string; badgeBg: string; tag: string; title: string; roleNote: string }
> = {
  buyer: {
    ring: "#0A2540",
    tint: "#EFF6FF",
    badgeBg: "#2563EB",
    tag: "FOCAL BUYER",
    title: "Disputing Cardholder",
    roleNote: "Primary claimant asserting non-receipt or unauthorized activity.",
  },
  device: {
    ring: "#2563EB",
    tint: "#EFF6FF",
    badgeBg: "#1D4ED8",
    tag: "DEVICE FP",
    title: "Browser / Hardware Fingerprint",
    roleNote: "Binding hardware token recorded during checkout session.",
  },
  alt_account: {
    ring: "#D97706",
    tint: "#FFFBEB",
    badgeBg: "#D97706",
    tag: "2-HOP ACCOUNT",
    title: "Linked Alternate Account",
    roleNote: "Secondary identity linked transitively via shared device or geo-IP.",
  },
  pod: {
    ring: "#059669",
    tint: "#ECFDF5",
    badgeBg: "#059669",
    tag: "CARRIER POD",
    title: "Carrier Proof of Delivery",
    roleNote: "Signed delivery telemetry and GPS drop-pin confirmation.",
  },
  ticket: {
    ring: "#7C3AED",
    tint: "#F5F3FF",
    badgeBg: "#7C3AED",
    tag: "SUPPORT CASE",
    title: "Merchant Support Thread",
    roleNote: "Post-delivery interaction contradicting cardholder non-receipt claim.",
  },
  telemetry: {
    ring: "#0284C7",
    tint: "#F0F9FF",
    badgeBg: "#0284C7",
    tag: "TELEMETRY / IP",
    title: "Session & Usage Telemetry",
    roleNote: "Post-purchase login, IP correlation, and activation events.",
  },
};

const BANKS = ["merchant_acme_events", "issuer_chase", "issuer_amex", "issuer_stripe"] as const;

function NodeSvgGlyph({ kind, stroke }: { kind: EntityGraphNode["kind"]; stroke: string }) {
  switch (kind) {
    case "buyer":
      return (
        <g stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="0" cy="-5" r="5.5" />
          <path d="M -9.5 9.5 C -9.5 4.2, 9.5 4.2, 9.5 9.5" />
        </g>
      );
    case "device":
      return (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <rect x="-7" y="-10" width="14" height="20" rx="2.5" />
          <line x1="-2.5" y1="6.5" x2="2.5" y2="6.5" />
        </g>
      );
    case "alt_account":
      return (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="-2.5" cy="-4.5" r="4.5" />
          <path d="M -9.5 8.5 C -9.5 4, 4.5 4, 4.5 8.5" />
          <path d="M 6 -6 L 10 -6 M 8 -8 L 8 -4" />
        </g>
      );
    case "pod":
      return (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M -9 -3 L 0 -8 L 9 -3 L 9 6 L 0 11 L -9 6 Z" />
          <path d="M -9 -3 L 0 2 L 9 -3 M 0 2 L 0 11" />
        </g>
      );
    case "ticket":
      return (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M -9 -7 H 9 V 4 H -1 L -6 9 V 4 H -9 Z" />
          <line x1="-5" y1="-2.5" x2="5" y2="-2.5" />
          <line x1="-5" y1="1" x2="2" y2="1" />
        </g>
      );
    case "telemetry":
      return (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M -10 -2 C -4 -8, 4 -8, 10 -2" />
          <path d="M -6.5 2 C -2.5 -2, 2.5 -2, 6.5 2" />
          <circle cx="0" cy="6.5" r="1.6" fill={stroke} />
        </g>
      );
  }
}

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
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredEdgeIdx, setHoveredEdgeIdx] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [edgeFilter, setEdgeFilter] = useState<"all" | "binding" | "evidence">("all");
  const [layoutMode, setLayoutMode] = useState<"radial" | "flow">("radial");
  const [zoom, setZoom] = useState(1);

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
  const svgH = 440;

  const positioned = useMemo(() => {
    if (layoutMode === "flow") {
      const colX = [135, 430, 725];
      const rowY = [125, 315];
      const preferredSlot: Record<EntityGraphNode["kind"], [number, number]> = {
        buyer: [0, 0],
        device: [0, 1],
        pod: [1, 0],
        alt_account: [1, 1],
        ticket: [2, 0],
        telemetry: [2, 1],
      };
      const used = new Set<string>();
      return graph_nodes.map((node, idx) => {
        const [pc, pr] = preferredSlot[node.kind] || [Math.min(2, Math.floor(idx / 2)), idx % 2];
        let c = pc;
        let r = pr;
        if (used.has(`${c}-${r}`)) {
          outer: for (let ci = 0; ci < 3; ci++) {
            for (let ri = 0; ri < 2; ri++) {
              if (!used.has(`${ci}-${ri}`)) {
                c = ci;
                r = ri;
                break outer;
              }
            }
          }
        }
        used.add(`${c}-${r}`);
        return { ...node, x: colX[c] ?? 430, y: rowY[r] ?? 220, isFocal: node.kind === "buyer" };
      });
    }

    // Radial Hub-and-Spoke Knowledge Graph centered on focal buyer
    const cx = 430;
    const cy = 215;
    const focalNode = graph_nodes.find((n) => n.kind === "buyer") || graph_nodes[0];
    const satellites = graph_nodes.filter((n) => n.id !== focalNode?.id);

    // Pre-balanced wide elliptical orbit angles (degrees) so labels never collide
    const presetAnglesDeg: Record<number, number[]> = {
      1: [-90],
      2: [-155, -25],
      3: [-145, -35, 90],
      4: [-148, -32, 32, 148],
      5: [-152, -32, 18, 90, 162],
    };
    const angles =
      presetAnglesDeg[satellites.length] ||
      satellites.map((_, i) => -90 + (360 / Math.max(1, satellites.length)) * i);

    let satIdx = 0;
    return graph_nodes.map((node) => {
      if (focalNode && node.id === focalNode.id) {
        return { ...node, x: cx, y: cy, isFocal: true };
      }
      const deg = angles[satIdx % angles.length];
      satIdx += 1;
      const rad = (deg * Math.PI) / 180;
      const rx = 255;
      const ry = 138;
      return {
        ...node,
        x: Math.round(cx + rx * Math.cos(rad)),
        y: Math.round(cy + ry * Math.sin(rad)),
        isFocal: false,
      };
    });
  }, [graph_nodes, layoutMode]);

  const posById = useMemo(() => Object.fromEntries(positioned.map((n) => [n.id, n])), [positioned]);

  const filteredEdges = useMemo(() => {
    return graph_edges.filter((e) => {
      if (edgeFilter === "all") return true;
      const rel = e.relation.toLowerCase();
      const isBinding = rel.includes("device") || rel.includes("checked") || rel.includes("ip") || rel.includes("geo") || rel.includes("session");
      return edgeFilter === "binding" ? isBinding : !isBinding;
    });
  }, [graph_edges, edgeFilter]);

  const activeNode =
    positioned.find((n) => n.id === selectedNodeId) ||
    positioned.find((n) => n.isFocal) ||
    positioned[0] ||
    null;

  const activeNodeEdges = useMemo(() => {
    if (!activeNode) return [];
    return graph_edges.filter((e) => e.source === activeNode.id || e.target === activeNode.id);
  }, [activeNode, graph_edges]);

  const activeNodeMemories = useMemo(() => {
    if (!activeNode) return 0;
    const tok = activeNode.label.toLowerCase().split(" ")[0];
    return recalled_memories.filter((m) => m.text.toLowerCase().includes(tok)).length;
  }, [activeNode, recalled_memories]);

  return (
    <div className="space-y-6">
      {/* Datavisor-Style Interactive Knowledge Graph Studio */}
      {graph_nodes.length > 0 && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white shadow-2xs overflow-hidden">
          {/* Graph Studio Toolbar */}
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0A2540] text-white">
                <Network className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#0A2540]">
                    Hindsight Entity Knowledge Graph
                  </h3>
                  <span className="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 text-[10px] font-mono font-semibold text-[#1D4ED8]">
                    {graph_nodes.length} entities · {filteredEdges.length} links
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B]">
                  2-hop cross-account linkage graph constructed from recalled merchant &amp; issuer memory banks
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Locate entity..."
                  className="w-36 rounded-md border border-[#CBD5E1] bg-white pl-8 pr-2.5 py-1 text-xs text-[#0A2540] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="inline-flex rounded-md border border-[#CBD5E1] bg-white p-0.5 text-[11px]">
                {(
                  [
                    { id: "all", label: "All Links" },
                    { id: "binding", label: "Identity / Device" },
                    { id: "evidence", label: "Fulfillment" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setEdgeFilter(item.id)}
                    className={`rounded px-2 py-0.5 font-medium transition cursor-pointer ${
                      edgeFilter === item.id ? "bg-[#0A2540] text-white" : "text-[#475569] hover:text-[#0A2540]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-md border border-[#CBD5E1] bg-white p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setLayoutMode("radial")}
                  className={`rounded px-2 py-0.5 font-medium cursor-pointer ${
                    layoutMode === "radial" ? "bg-[#2563EB] text-white" : "text-[#475569]"
                  }`}
                >
                  Radial Cluster
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode("flow")}
                  className={`rounded px-2 py-0.5 font-medium cursor-pointer ${
                    layoutMode === "flow" ? "bg-[#2563EB] text-white" : "text-[#475569]"
                  }`}
                >
                  Evidence Flow
                </button>
              </div>

              <div className="inline-flex items-center rounded-md border border-[#CBD5E1] bg-white px-1 py-0.5 text-[11px]">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(2))))}
                  className="p-1 text-[#475569] hover:text-[#0A2540] cursor-pointer"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="px-1.5 font-mono text-[10px] text-[#475569] hover:text-[#0A2540] cursor-pointer"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(1.3, Number((z + 0.1).toFixed(2))))}
                  className="p-1 text-[#475569] hover:text-[#0A2540] cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Graph Canvas + Right Inspector Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-8 relative fintech-dot-grid overflow-hidden border-b lg:border-b-0 lg:border-r border-[#E2E8F0]">
              {/* Top-left Graph Legend Overlay */}
              <div className="absolute left-3.5 top-3 z-10 flex flex-wrap items-center gap-2 rounded-md border border-[#E2E8F0] bg-white/95 backdrop-blur px-2.5 py-1 text-[10px] text-[#475569] shadow-2xs">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#2563EB]" /> Active Evidence Path
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#94A3B8]" /> Supporting Binding
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#D97706]" /> 2-Hop Alt Identity
                </span>
              </div>

              {highlightToken && (
                <button
                  type="button"
                  onClick={() => setHighlightToken(null)}
                  className="absolute right-3.5 top-3 z-10 inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer"
                >
                  <Filter className="h-3 w-3" /> Filtering: {highlightToken.slice(0, 18)} ×
                </button>
              )}

              <div className="overflow-auto">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
                  className="w-full min-w-[660px] h-auto transition-transform duration-200"
                >
                  <defs>
                    <marker id="kg-arrow-cobalt" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                      <path d="M0,1 L7,4 L0,7 Z" fill="#2563EB" />
                    </marker>
                    <marker id="kg-arrow-slate" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                      <path d="M0,1 L6,3.5 L0,6 Z" fill="#94A3B8" />
                    </marker>
                    <filter id="node-shadow" x="-25%" y="-25%" width="150%" height="150%">
                      <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#0A2540" floodOpacity="0.10" />
                    </filter>
                  </defs>

                  {/* Edges */}
                  {filteredEdges.map((edge, idx) => {
                    const s = posById[edge.source];
                    const t = posById[edge.target];
                    if (!s || !t) return null;

                    const dx = t.x - s.x;
                    const dy = t.y - s.y;
                    const dist = Math.hypot(dx, dy) || 1;
                    const ux = dx / dist;
                    const uy = dy / dist;

                    const rStart = s.isFocal ? 42 : 34;
                    const rEnd = t.isFocal ? 46 : 38;
                    const x1 = s.x + ux * rStart;
                    const y1 = s.y + uy * rStart;
                    const x2 = t.x - ux * rEnd;
                    const y2 = t.y - uy * rEnd;

                    // Subtle perpendicular curve offset so edges look clean and avoid central hub overlaps
                    const curveOffset = layoutMode === "radial" ? (idx % 2 === 0 ? 18 : -18) : 0;
                    const mx = (x1 + x2) / 2 - uy * curveOffset;
                    const my = (y1 + y2) / 2 + ux * curveOffset;
                    const d = `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;

                    const isKeyDiscovery =
                      edge.relation.toLowerCase().includes("receipt") ||
                      edge.relation.toLowerCase().includes("device") ||
                      edge.relation.toLowerCase().includes("delivery");
                    const isFocused =
                      hoveredEdgeIdx === idx ||
                      (activeNode && (edge.source === activeNode.id || edge.target === activeNode.id));
                    const dimEdge = activeNode !== null && !isFocused;

                    const labelW = Math.max(82, Math.min(130, edge.relation.length * 5.8 + 20));
                    const lx = (x1 + 2 * mx + x2) / 4;
                    const ly = (y1 + 2 * my + y2) / 4;

                    return (
                      <g
                        key={idx}
                        onMouseEnter={() => setHoveredEdgeIdx(idx)}
                        onMouseLeave={() => setHoveredEdgeIdx(null)}
                        className="cursor-pointer transition-opacity duration-150"
                        style={{ opacity: dimEdge ? 0.32 : 1 }}
                      >
                        <path
                          d={d}
                          fill="none"
                          stroke={isKeyDiscovery || isFocused ? "#2563EB" : "#94A3B8"}
                          strokeWidth={isKeyDiscovery || isFocused ? "2.1" : "1.35"}
                          markerEnd={isKeyDiscovery || isFocused ? "url(#kg-arrow-cobalt)" : "url(#kg-arrow-slate)"}
                        />
                        {isKeyDiscovery && (
                          <path
                            d={d}
                            fill="none"
                            stroke="#93C5FD"
                            strokeWidth="2.1"
                            strokeDasharray="6 6"
                            className="animate-flow-dash"
                          />
                        )}
                        <rect
                          x={lx - labelW / 2}
                          y={ly - 9.5}
                          width={labelW}
                          height="19"
                          rx="9.5"
                          fill="#FFFFFF"
                          stroke={isFocused ? "#2563EB" : "#CBD5E1"}
                          strokeWidth={isFocused ? "1.3" : "1"}
                        />
                        <text
                          x={lx}
                          y={ly + 3.2}
                          textAnchor="middle"
                          className={`text-[9px] font-mono ${isFocused ? "fill-[#1D4ED8] font-semibold" : "fill-[#475569]"}`}
                        >
                          {edge.relation}
                        </text>
                      </g>
                    );
                  })}

                  {/* Circular Datavisor-Style Entity Medallion Nodes */}
                  {positioned.map((node) => {
                    const pal = NODE_PALETTE[node.kind];
                    const isSelected = activeNode?.id === node.id;
                    const matchesSearch =
                      searchTerm.trim().length > 0 &&
                      (node.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        node.kind.toLowerCase().includes(searchTerm.toLowerCase()));
                    const r = node.isFocal ? 33 : 26;

                    return (
                      <g
                        key={node.id}
                        className="cursor-pointer"
                        onClick={() => {
                          setSelectedNodeId(node.id);
                          setHighlightToken(highlightToken === node.label ? null : node.label);
                        }}
                      >
                        <title>{`${pal.tag}: ${node.label}`}</title>

                        {/* Focal or Selected Halo Ring */}
                        {(node.isFocal || isSelected || matchesSearch) && (
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r={r + 9}
                            fill={matchesSearch ? "rgba(245, 158, 11, 0.14)" : "rgba(37, 99, 235, 0.12)"}
                            stroke={matchesSearch ? "#D97706" : "#2563EB"}
                            strokeWidth="1.2"
                            strokeDasharray={node.isFocal ? undefined : "4 3"}
                          />
                        )}

                        {/* Segmented outer status ring on Focal Subject (Datavisor aesthetic) */}
                        {node.isFocal && (
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r={r + 4}
                            fill="none"
                            stroke="#0A2540"
                            strokeWidth="2.5"
                            strokeDasharray="44 8 28 8 44 8"
                          />
                        )}

                        {/* Main Circular Node Medallion */}
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={r}
                          fill={isSelected ? pal.tint : "#FFFFFF"}
                          stroke={isSelected ? "#0A2540" : pal.ring}
                          strokeWidth={isSelected ? "2.6" : "1.8"}
                          filter="url(#node-shadow)"
                        />

                        {/* Inner Vector Glyph */}
                        <g transform={`translate(${node.x}, ${node.y}) scale(${node.isFocal ? 1.1 : 0.9})`}>
                          <NodeSvgGlyph kind={node.kind} stroke={pal.ring} />
                        </g>

                        {/* Corner Badge Dot (like Datavisor status/inspect pip) */}
                        <circle
                          cx={node.x + r * 0.72}
                          cy={node.y - r * 0.72}
                          r="7.5"
                          fill={pal.badgeBg}
                          stroke="#FFFFFF"
                          strokeWidth="1.8"
                        />
                        <text
                          x={node.x + r * 0.72}
                          y={node.y - r * 0.72 + 2.8}
                          textAnchor="middle"
                          className="fill-white text-[8px] font-bold font-mono"
                        >
                          {node.isFocal ? "!" : node.kind === "alt_account" ? "2" : "✓"}
                        </text>

                        {/* Crisp Pill + Label Below Circle (Never overlaps nodes) */}
                        <rect
                          x={node.x - 68}
                          y={node.y + r + 8}
                          width="136"
                          height="34"
                          rx="6"
                          fill="rgba(255,255,255,0.96)"
                          stroke={isSelected ? "#2563EB" : "#E2E8F0"}
                          strokeWidth="1"
                        />
                        <text
                          x={node.x}
                          y={node.y + r + 21}
                          textAnchor="middle"
                          fill={pal.ring}
                          className="text-[8.5px] font-bold uppercase tracking-wider"
                        >
                          {pal.tag}
                        </text>
                        <text
                          x={node.x}
                          y={node.y + r + 35}
                          textAnchor="middle"
                          className="fill-[#0A2540] text-[10px] font-mono font-semibold"
                        >
                          {node.label.length > 20 ? `${node.label.slice(0, 18)}..` : node.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Right-Hand Interactive Entity Dossier Inspector */}
            <div className="lg:col-span-4 bg-[#F8FAFC] p-5 flex flex-col justify-between space-y-4">
              {activeNode ? (
                <>
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className="inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                          style={{ backgroundColor: NODE_PALETTE[activeNode.kind].badgeBg }}
                        >
                          {NODE_PALETTE[activeNode.kind].tag}
                        </span>
                        <h4 className="mt-1.5 text-sm font-semibold text-[#0A2540]">
                          {NODE_PALETTE[activeNode.kind].title}
                        </h4>
                      </div>
                      <span className="rounded border border-[#CBD5E1] bg-white px-2 py-0.5 text-[10px] font-mono text-[#475569]">
                        {activeNode.isFocal
                          ? "Focal Subject"
                          : activeNode.kind === "alt_account" || activeNode.kind === "ticket"
                          ? "2-Hop Linked"
                          : "1-Hop Binding"}
                      </span>
                    </div>

                    <div className="rounded-lg border border-[#E2E8F0] bg-white p-3">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                        Entity Identifier
                      </div>
                      <div className="mt-0.5 font-mono text-xs font-semibold text-[#0A2540] break-all">
                        {activeNode.label}
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#475569] leading-relaxed">
                        {NODE_PALETTE[activeNode.kind].roleNote}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#0A2540]">
                        <span>Connected Graph Relationships</span>
                        <span className="font-mono text-[#64748B]">{activeNodeEdges.length}</span>
                      </div>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {activeNodeEdges.map((edge, idx) => {
                          const peerId = edge.source === activeNode.id ? edge.target : edge.source;
                          const peer = posById[peerId];
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => peer && setSelectedNodeId(peer.id)}
                              className="w-full rounded-md border border-[#E2E8F0] bg-white px-2.5 py-2 text-left text-[11px] hover:border-[#93C5FD] transition flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="font-mono text-[#2563EB] shrink-0">{edge.relation}</span>
                              <span className="font-mono text-[#475569] truncate">{peer?.label || peerId}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[11px] text-[#64748B] font-mono">
                      {activeNodeMemories} memory match(es)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setHighlightToken(highlightToken === activeNode.label ? null : activeNode.label)
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0A2540] hover:bg-[#EFF6FF] hover:border-[#93C5FD] cursor-pointer"
                    >
                      <Maximize2 className="h-3 w-3 text-[#2563EB]" />
                      {highlightToken === activeNode.label ? "Show All Memories" : "Filter Trail"}
                    </button>
                  </div>
                </>
              ) : null}
            </div>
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
