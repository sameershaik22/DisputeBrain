# DisputeBrain Architecture & Hindsight Memory Topology

## 1. Why Plain RAG Fails Here
Chargeback defense fails when an AI only reads the disputed order payload or performs top-K vector lookup on recent messages:
- **Cross-Account / Multi-Channel Fraud Signals:** Fraudsters often open disputes from `alex99@gmail.com` while having acknowledged delivery or asked for a partial refund 38 days earlier from `a.sharma@work.com` on the same device fingerprint, IP subnet, or shipping address.
- **Issuer-Specific Unwritten Rules:** What wins against *Chase Visa (Reason Code 13.1)* fails against *Amex (Reason Code C08)* or *Stripe Radar (10.4)*.
- **Temporal Causality:** Post-delivery usage telemetry (e.g., logging into the SaaS dashboard 4 days *after* claiming "unauthorized transaction") invalidates the dispute—but only if recalled chronologically relative to the transaction date.

## 2. Hindsight Memory Topology (`bank_id` Isolation)

DisputeBrain separates **merchant customer telemetry** from **per-issuer adjudication playbooks** using isolated Hindsight memory banks:

| Bank ID | Contents (`retain`) | Primary Operation | Purpose |
| :--- | :--- | :--- | :--- |
| `merchant_acme_events` | Orders, carrier Proof-of-Delivery (POD), support tickets, device/IP logins | `recall()` (Semantic + Graph + Temporal) | Connects alt accounts, device IDs, delivery confirmations, and post-purchase usage |
| `issuer_chase` | Won/lost Chase dispute outcomes & rejection feedback | `reflect()` + Mental Models + Directives | Learns Chase-specific evidence structure & auto-enforces compliance rules |
| `issuer_amex` | Won/lost Amex dispute outcomes & rejection feedback | `reflect()` + Mental Models + Directives | Learns Amex-specific evidence rules (e.g., timestamped summary tables) |
| `issuer_stripe` | Won/lost Stripe/Visa 10.4 outcomes & rejection feedback | `reflect()` + Mental Models + Directives | Learns digital-goods/SaaS IP-match & session-log requirements |

## 3. Closed-Loop Learning Pipeline

1. **Ingest (`retain`):** Raw commerce, logistics, support, and login events flow into `merchant_acme_events`.
2. **Investigate (`recall` + `reflect`):**
   - `recall` queries `merchant_acme_events` to surface cross-account links and chronological contradictions.
   - `reflect` queries `issuer_<bank>` to pull the live **Mental Model** and active **Directives** for that card issuer and reason code.
3. **Generate Dossier (Groq `openai/gpt-oss-120b` + `qwen/qwen3-32b`):**
   - Builds a structured rebuttal dossier with strict Pydantic JSON validation and deterministic retry fallback for tool/function-calling errors.
4. **Post-Mortem Feedback (`retain` + Directive Promotion):**
   - Every bank verdict (`WON` or `LOST` + exact rejection reason) is retained into `issuer_<bank>`.
   - Repeated or critical loss reasons are promoted into persistent **Directives** and trigger a **Mental Model** refresh so the agent never loses for the same reason twice.

