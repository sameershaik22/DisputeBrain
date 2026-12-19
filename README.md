# DisputeBrain — Closed-Loop Chargeback & Risk Intelligence Platform

[![CI](https://github.com/sameershaik22/DisputeBrain/actions/workflows/ci.yml/badge.svg)](https://github.com/sameershaik22/DisputeBrain/actions/workflows/ci.yml)
[![CodeQL](https://github.com/sameershaik22/DisputeBrain/actions/workflows/codeql.yml/badge.svg)](https://github.com/sameershaik22/DisputeBrain/actions/workflows/codeql.yml)

**DisputeBrain** is an enterprise chargeback investigation and friendly-fraud defense platform powered by **[Vectorize Hindsight](https://hindsight.vectorize.io/)** persistent agent memory, **[Groq](https://groq.com/)** high-speed LLM inference, and **[Band AI Desktop](https://www.band.ai/)** human-in-the-loop governance.

Instead of treating each chargeback in isolation, DisputeBrain retains multi-channel merchant telemetry across time, discovers 2-hop cross-account links via entity-graph recall, updates per-issuer **Mental Models** and **Directives** after every outcome, verifies claims through a skeptical **Independent Critic** agent, and locks high-value responses behind a SHA-256 **Human Approval Gate**.

---

## Table of Contents
1. [Problem & Motivation](#problem--motivation)
2. [System Architecture](#system-architecture)
3. [Project Structure](#project-structure)
4. [Core Subsystems](#core-subsystems)
5. [Live vs. Simulated Boundaries](#live-vs-simulated-boundaries)
6. [API Endpoints & Band AI MCP Tools](#api-endpoints--band-ai-mcp-tools)
7. [Quickstart & Verification](#quickstart--verification)

---

## Problem & Motivation

E-commerce and SaaS merchants routinely lose disputes they should have won because evidence and bank preferences are fragmented:

- **Cross-account friendly fraud (`DSP-2026-030` · `$2,400.00` Chase 13.1 Hero Case):** A customer purchases a workstation (`ORD-89412`) with their personal Gmail, signs for the FedEx delivery (`FEDEX-7729104`), opens a support ticket (`#TKT-4410`) days later from an alternate work email referencing serial `SN-APEX-99210`, and later files a non-receipt chargeback.
- **Why stateless LLMs and single-hop RAG fail:** Stateless models only see the dispute claim and invoice. Single-hop retrieval misses the work-email support admission unless the agent links device fingerprints (`dev_fp_*`) and serial tokens across accounts.
- **Why retrieval alone stalls:** Even with strong evidence, card issuers reject dossiers that omit mandatory formatting rules (such as leading Chase 13.1 summaries with signed POD + device/IP bindings or formatting Amex C08 responses with chronological timestamp tables).

DisputeBrain bridges all three gaps with **2-hop Hindsight recall**, **per-bank Mental Models + validated Directives**, and **adversarial Critic review**.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Tier 1 · Interface & Operator Layer"]
        UI["Next.js Risk OS Dashboard\n(Overview · Investigations · Memory Graph · War-Room · Audit)"]
        BAND["Band AI Desktop Client\n(stdio JSON-RPC MCP Bridge)"]
    end

    subgraph Core["Tier 2 · FastAPI Orchestration, LLMs & Governance"]
        API["FastAPI Application & Security Layer\n(RBAC · Tenant Isolation · PII Redaction · Prompt-Injection Shield)"]
        GROQ["Groq Reasoning Engine\n(openai/gpt-oss-120b + openai/gpt-oss-20b)"]
        CRITIC["Independent Critic Agent\n(Claim Grounding · Rejects IP-Only Verdicts)"]
        GATE["SHA-256 Human Approval Gate\n(Evidence Hash Versioning · Audit Log Chain)"]
    end

    subgraph Memory["Tier 3 · Hindsight Cloud Memory Layer (hindsight-client)"]
        RET["retain() / aretain_batch()\nMulti-Channel Event Ingestion"]
        REC["recall() / arecall()\n2-Hop Entity Graph & Temporal Recall"]
        REF["reflect() / areflect()\nPer-Issuer Mental Models & Directives"]
    end

    subgraph Storage["Tier 4 · Isolated Memory Banks & Rules Engine"]
        B_MERCH[("tenant__merchant_acme_events\nOrders · PODs · Support · Telemetry")]
        B_BANK[("tenant__issuer_chase / _amex / _stripe\nPlaybooks · Directives · Approvals")]
        ADJ["Deterministic Issuer Rules Simulator\n(Chase 13.1 · Amex C08 · Stripe 10.4)"]
    end

    UI --> API
    BAND -->|"band_mcp_server.py"| API
    API --> GROQ
    API --> CRITIC
    API --> GATE
    API <--> RET
    API <--> REC
    API <--> REF
    RET --> B_MERCH
    REC --> B_MERCH
    REF <--> B_BANK
    CRITIC --> ADJ
    ADJ -->|"Post-Mortem Outcome & Directive Promotion"| REF
```

### Data & Learning Flow
1. **Ingest (`retain`)**: Order, carrier POD, support chat, and telemetry events pass through prompt-injection sanitization in `SecurityService` and persist into tenant-scoped Hindsight banks (`merchant_acme_events`).
2. **Investigate (`recall` + `reflect`)**: `HindsightMemoryService.recall_dispute_context` runs a two-pass resolution loop—matching direct dispute tokens (`ORD-*`, email, buyer name), harvesting hardware/serial pivot tokens (`dev_fp_*`, `sn-*`, IPs), and hopping across alternate identities without cross-order leakage.
3. **Dual-Path Synthesis & Critique**: `GroqReasoningService` generates both a **Stateless** dossier (invoice + claim only) and a **Hindsight Memory** dossier. `IndependentCriticAgent` challenges unsupported claims, logs benign explanations, and strictly forbids treating shared IPs or devices alone as proof of fraud.
4. **Human Gate & Post-Mortem**: High-value responses (`>= $1,500`) compute a canonical SHA-256 `evidence_hash` and require explicit approval via the War-Room or Band AI Desktop. When evidence mutates, prior approvals automatically transition to `stale_reapproval_required`. Outcomes feed back through `run_postmortem()` to update issuer Mental Models and promote validated Directives.

---

## Project Structure

```text
.
├── band.config.json                        # Band AI Desktop stdio MCP server configuration
├── docker-compose.yml                      # Container orchestration definition
├── .env.example                            # Environment variable template (Hindsight, Groq, Gemini, OpenAI-compat)
├── .gitignore                              # Git ignore rules (secrets, caches, build outputs, local media)
├── LICENSE                                 # MIT License
├── README.md                               # Project architecture and setup documentation
├── docs/
│   ├── architecture.md                     # Deep-dive system architecture notes
│   ├── band_workflow.md                    # Band AI Desktop multi-agent room workflow
│   ├── content_deliverables.md             # Submission summary & demo assets guide
│   └── demo_script.md                      # Walkthrough talking points & verification script
├── backend/
│   ├── pyproject.toml                      # Python dependencies & pytest config
│   ├── band_mcp_server.py                  # Stdio JSON-RPC MCP server for Band AI Desktop (5 tools)
│   ├── app/
│   │   ├── main.py                         # FastAPI entrypoint, /health, /api/integrations/health, /api/security/audit-log
│   │   ├── config.py                       # Pydantic settings (HINDSIGHT_API_KEY, GROQ_API_KEY, models)
│   │   ├── data/
│   │   │   ├── dispute_scenarios.py        # 30 progressive chargeback scenarios + HERO_DISPUTE ($2,400) + 6 holdouts
│   │   │   └── seed_events.py              # 45-day cross-channel merchant telemetry fixtures
│   │   ├── models/
│   │   │   └── schemas.py                  # Request/response contracts, dossiers, graph nodes/edges, audit & approval schemas
│   │   ├── routers/
│   │   │   ├── disputes.py                 # /api/disputes/* investigation, simulation, history, & approval endpoints
│   │   │   └── memory.py                   # /api/memory/* seed, retain-event, & bank X-Ray endpoints
│   │   └── services/
│   │       ├── container.py                # Shared singleton wiring (Security, Hindsight, Groq, Adjudicator, Solver)
│   │       ├── hindsight_service.py        # Hindsight Cloud persistent async-loop client + labeled _LocalMemoryMirror
│   │       ├── groq_service.py             # Groq / Gemini / OpenAI-compat synthesis with per-model cooldown & fallback
│   │       ├── critic_agent.py             # Skeptical Independent Critic verifier (LLM + deterministic checks)
│   │       ├── forensics.py                # Evidence provenance, timelines, contradictions, entity confidence, & missing gaps
│   │       ├── postmortem.py               # Closed-loop outcome retention, Mental Model versioning, & Directive promotion
│   │       ├── adjudicator.py              # Deterministic simulated Chase / Amex / Stripe issuer rules engine
│   │       ├── security.py                 # Tenant isolation, RBAC, PII redaction, injection shield, & SHA-256 audit chain
│   │       └── solver_agent.py             # Dual-path orchestrator, Band War-Room trace builder, & 3-way ablation runner
│   └── tests/
│       ├── test_api_endpoints.py           # API health, Hero Case, approval staleness, MCP bridge, & custom retain tests
│       ├── test_groq_fallback.py           # Provider failure & fallback resiliency tests
│       ├── test_learning_curve.py          # Hero win-lift & 30+6 3-way ablation benchmark tests
│       ├── test_security_and_critic.py     # RBAC, tenant isolation, prompt-injection, shared-IP guard, & MCP stdio tests
│       └── e2e_playwright_runner.py        # Browser E2E runner script
└── frontend/
    ├── package.json                        # Next.js 15 + React + Tailwind CSS + Lucide icons
    └── src/
        ├── app/
        │   ├── globals.css                 # FinTech light-theme workspace & Knowledge Graph styles
        │   ├── layout.tsx                  # Root app shell & metadata
        │   └── page.tsx                    # 5-section Risk OS navigation shell & non-blocking bootstrap
        ├── components/
        │   ├── OverviewPanel.tsx           # Exposure KPIs, live verified integration telemetry, workflow & priority queue
        │   ├── InvestigationsPanel.tsx     # Searchable/filterable case table, dossier workspace, & LiveMemoryLab
        │   ├── SplitComparison.tsx         # Side-by-side Stateless vs. Hindsight Memory dossiers & rule checks
        │   ├── LiveMemoryLab.tsx           # Live retain() event injector & custom dispute tester
        │   ├── MemoryXRay.tsx              # Interactive Knowledge Graph, recall() provenance, Mental Models & Directives
        │   ├── BandWarRoom.tsx             # Agent execution handoffs, Critic disagreements, Approval Queue, & Band MCP status
        │   ├── AnalyticsAuditPanel.tsx     # Ablation metrics, outcome history, approval history, & SHA-256 audit log
        │   └── LearningCurve.tsx           # 3-way simulated ablation chart & unseen holdout table
        └── lib/
            └── api.ts                      # Typed FastAPI client with tenant & role headers
```

---

## Core Subsystems

- **Persistent Async Hindsight Cloud Bridge ([`hindsight_service.py`](backend/app/services/hindsight_service.py)):** Executes Hindsight SDK async methods (`aget_version`, `acreate_bank`, `aretain_batch`, `arecall`, `alist_mental_models`, `areflect`, `alist_directives`) on a single dedicated background `asyncio` event loop via `asyncio.run_coroutine_threadsafe`, avoiding AnyIO worker-thread event-loop conflicts while providing a clearly labeled `_LocalMemoryMirror` offline simulation fallback.
- **Multi-Provider LLM & Cooldown Failover ([`groq_service.py`](backend/app/services/groq_service.py)):** Uses Groq (`openai/gpt-oss-120b` reasoning + `openai/gpt-oss-20b` fast model) with structured JSON parsing, Gemini/OpenAI-compatible failover, 45-second per-model rate-limit cooldowns, and deterministic synthesis fallback.
- **Adversarial Critic & Non-Accusatory Forensics ([`critic_agent.py`](backend/app/services/critic_agent.py), [`forensics.py`](backend/app/services/forensics.py)):** Separates identity linkage confidence from fraud intent, detects contradictions and missing evidence, and lists alternative benign explanations whenever circumstantial device or IP links appear.
- **Enterprise Governance ([`security.py`](backend/app/services/security.py)):** Enforces RBAC roles (`ops_lead`, `analyst`, `viewer`), tenant-prefixed `bank_id` isolation, PII redaction in stateless prompts, prompt-injection neutralization, SHA-256 evidence hashing with stale-approval invalidation, and a hash-chained security audit trail.

---

## Live vs. Simulated Boundaries

| Subsystem | Verification Mode | Behavior & Notes |
|---|---|---|
| **Hindsight Cloud** | Live API (`hindsight_cloud`) | Real `retain()`, `recall()`, `reflect()`, Mental Models, and Directives against Hindsight API `v1.3.0`. Falls back transparently to `local_mirror_simulation` if unconfigured/unreachable. |
| **Groq LLM & Critic** | Live Inference (`groq`) | Live dossier generation (`openai/gpt-oss-120b` / `openai/gpt-oss-20b`) and Independent Critic checks via Groq Cloud. |
| **Band AI Desktop MCP** | Live Stdio Bridge | Configured via [`band.config.json`](band.config.json) exposing 5 JSON-RPC tools in [`backend/band_mcp_server.py`](backend/band_mcp_server.py). |
| **Security & Approval Hash** | Live Enforcement | Real RBAC, tenant scoping, prompt-injection screening, SHA-256 evidence hashing, and tamper-evident audit log chaining. |
| **Issuer Adjudicator & 30-Case Benchmark** | Simulated (`simulated_bank_rules`) | Deterministic rules engine modeling Chase 13.1, Amex C08, and Stripe 10.4 checks across 30 progressive + 6 unseen holdout scenarios (`is_simulated=True`). Never presented as live card-network production results. |

---

## API Endpoints & Band AI MCP Tools

### FastAPI Endpoints
- **System & Security**
  - `GET /health` — Backend status, active Hindsight mode, and configured LLM provider
  - `GET /api/integrations/health?probe_live=true` — Performs live handshakes against Hindsight Cloud & configured LLM APIs
  - `GET /api/security/audit-log` — Tenant-scoped hash-chained security audit log
- **Disputes & Investigations**
  - `GET /api/disputes` — Lists the 30 dispute scenarios
  - `POST /api/disputes/hero?bootstrap_history=true` — Runs the `$2,400` Hero Case (`DSP-2026-030`) comparing Stateless vs. Hindsight Memory
  - `POST /api/disputes/solve/{dispute_id}` — Investigates any loaded scenario
  - `POST /api/disputes/solve-custom` — Evaluates a custom user-submitted dispute payload
  - `POST /api/disputes/simulate-curve?reset_first=true` — Executes the 3-way ablation benchmark (Stateless vs. Retrieval-Only vs. Full Hindsight Loop) across 30 + 6 unseen cases
  - `GET /api/disputes/history` · `GET /api/disputes/approvals` · `POST /api/disputes/approve` — Case execution log and hash-bound approval lifecycle
- **Hindsight Memory**
  - `POST /api/memory/seed` — Seeds baseline multi-channel merchant telemetry
  - `POST /api/memory/retain-event` — Ingests a new live merchant event with prompt-injection screening
  - `GET /api/memory/xray/{bank_id}` — Inspects live stored memories, Mental Models, Directives, and revision history for an isolated bank

### Band AI Desktop MCP Tools ([`backend/band_mcp_server.py`](backend/band_mcp_server.py))
- `disputebrain_investigate_dispute` — Runs Hindsight `recall` + `reflect`, forensics, and Critic verification
- `disputebrain_retain_event` — Retains new order, POD, support, or telemetry evidence into Hindsight
- `disputebrain_bank_xray` — Reads isolated Mental Models, history, and Directives for a bank
- `disputebrain_run_benchmark` — Runs the 3-way ablation evaluation across 30 + 6 scenarios
- `disputebrain_approve_dispute` — Persists an operator approval locked to the current `evidence_hash`

---

## Quickstart & Verification

### 1. Configure Environment
```bash
cp .env.example .env
```
Set your keys in `.env`:
- `HINDSIGHT_API_KEY` (Hindsight Cloud API key) and `HINDSIGHT_API_URL=https://api.hindsight.ai`
- `GROQ_API_KEY` (plus `GROQ_REASONING_MODEL=openai/gpt-oss-120b` and `GROQ_FAST_MODEL=openai/gpt-oss-20b`, or Gemini / OpenAI-compatible credentials)

### 2. Run the FastAPI Backend & Tests
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
Run the backend test suite (`12` tests covering API endpoints, Groq fallback, 3-way learning curve, RBAC, tenant isolation, prompt-injection sanitization, shared-IP safety, and Band MCP stdio execution):
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

### 3. Run the Next.js Risk OS Frontend
```powershell
cd frontend
npm install
npx tsc --noEmit
npm run build
npx next start -p 3000 -H 127.0.0.1
```
Open **`http://localhost:3000`**.

### 4. Connect Band AI Desktop
Point **[Band AI Desktop](https://www.band.ai/)** to [`band.config.json`](band.config.json) (uses `backend/.venv/Scripts/python.exe` on Windows; replace with `backend/.venv/bin/python` on macOS/Linux) to launch `backend/band_mcp_server.py` over stdio JSON-RPC.
