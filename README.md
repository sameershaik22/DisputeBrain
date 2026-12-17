# DisputeBrain — Closed-Loop Chargeback & Friendly-Fraud Defense Agent

> **B2B FinTech Prototype built for the "AI Agents That Learn Using Hindsight" Hackathon**  
> Powered by **[Vectorize Hindsight](https://hindsight.vectorize.io/)** (`retain`, `recall`, `reflect`, Mental Models, Directives), **[Groq](https://groq.com/)** (`openai/gpt-oss-120b` & `qwen/qwen3-32b`), and **[Band AI Desktop](https://www.band.ai/)** (`band_mcp_server.py`).

---

## Why DisputeBrain?
E-commerce merchants and SaaS teams lose **1%–3% of revenue** to friendly fraud and chargebacks (e.g., a buyer confirms delivery from an alternate email in support chat, then files an *"Item Not Received"* dispute with Chase for \$2,400).

**Why Stateless LLMs & Basic RAG Fail:**
1. **Fragmented multi-account identity trails** across weeks, devices, and channels.
2. **Issuer-specific unwritten rules** (`Chase 13.1`, `Amex C08`, `Stripe 10.4`) that reject valid evidence when executive structure or timestamp tables are missing.
3. **Institutional amnesia**—teams keep losing for the exact same reason every month.

**DisputeBrain** combines Hindsight persistent memory, forensic contradiction & entity-confidence analysis (explicitly never treating shared IP/device alone as proof of fraud), an adversarial **Independent Critic** agent, **RBAC + SHA-256 Approval Hash Integrity**, and a **3-way Ablation Benchmark** (Stateless vs. Hindsight Retrieval Only vs. Full Hindsight Loop).

> **Simulation Transparency:** Bank adjudication verdicts and the 30-case + 6-unseen-holdout benchmark use a deterministic simulated issuer rules engine (`is_simulated=True`) and clearly label local mirror fallback (`local_mirror_simulation`) whenever `HINDSIGHT_API_KEY` is not set.

---

## Architecture & Technology Map

```mermaid
flowchart LR
    UI["Next.js FinTech War-Room\n(5 Tabs · Approval Center · SVG Entity Graph)"] --> API["FastAPI + Security Layer\n(RBAC · Tenant Isolation · PII Mask · Injection Shield)"]
    Band["Band AI Desktop Room\n(backend/band_mcp_server.py)"] --> API
    API -->|"retain() / recall(graph+temporal)"| B1[("Hindsight Bank:\nmerchant_acme_events")]
    API -->|"reflect() / Mental Models / Directives"| B2[("Hindsight Banks:\nissuer_chase / _amex / _stripe")]
    API -->|"openai/gpt-oss-120b\n+ qwen/qwen3-32b fallback"| Groq["Groq Inference Engine"]
    API --> Critic["Independent Critic + AI Dispute Director"]
    Critic --> Adj["Simulated Bank Rules Engine\n(WON / LOST Verdict)"]
    Adj -->|"Post-Mortem retain() + Validated Directives"| B2
```

- **Hindsight Integration**: [`backend/app/services/hindsight_service.py`](backend/app/services/hindsight_service.py), [`backend/app/services/postmortem.py`](backend/app/services/postmortem.py)
- **Forensics & Independent Critic**: [`backend/app/services/forensics.py`](backend/app/services/forensics.py), [`backend/app/services/critic_agent.py`](backend/app/services/critic_agent.py)
- **Security (RBAC, Tenant Isolation, PII Redaction, Prompt-Injection Shield, SHA-256 Audit Chain & Approval Hash)**: [`backend/app/services/security.py`](backend/app/services/security.py)
- **Groq LLM & Timeout/Fallback Handler**: [`backend/app/services/groq_service.py`](backend/app/services/groq_service.py)
- **Band AI Desktop MCP Server**: [`backend/band_mcp_server.py`](backend/band_mcp_server.py), [`band.config.json`](band.config.json)
- **Benchmark & Ablation Engine (30 Progressive + 6 Unseen Cases)**: [`backend/app/services/solver_agent.py`](backend/app/services/solver_agent.py)

---

## Quickstart

### 1. Environment Variables
```bash
cp .env.example .env
```
- `HINDSIGHT_API_KEY`: From [ui.hindsight.vectorize.io](https://ui.hindsight.vectorize.io) (use promo code `MEMHACK1218` for \$50 credits).
- `GROQ_API_KEY`: Free-tier key from [groq.com](https://groq.com/).

### 2. Backend & Tests
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
Run tests:
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

### 3. Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open **`http://localhost:3000`**.

### 4. Band AI Desktop MCP Bridge
Configure Band AI Desktop using [`band.config.json`](band.config.json) (`command: backend/.venv/Scripts/python.exe`, `args: ["backend/band_mcp_server.py"]`).
