# Hackathon Submission Deliverables Guide

Per the official hackathon rules, teams submit:
1. **GitHub Repository** with clean, documented code (`disputebrain`)
2. **Demo Video** (2–3 minutes showing Before vs. After, Memory X-Ray, Band AI War-Room, and 30-Day Benchmark)
3. **Live Project Demo** to judges (see [demo_script.md](demo_script.md))
4. **Content Deliverables** (Article, Social Post, Video) + **Explanation of Hindsight Memory Usage**

## Hindsight Memory Usage Summary (For Submission Form)
DisputeBrain uses Hindsight as its core cognitive architecture rather than plain vector RAG:
- **Isolated `bank_id`s** separate merchant telemetry (`merchant_acme_events`) from card-issuer playbooks (`issuer_chase`, `issuer_amex`, `issuer_stripe`) with tenant prefixing.
- **`retain()`** stores multi-channel events (orders, carrier PODs, support chats, device/IP telemetry) plus post-mortem dispute verdicts and human approvals.
- **`recall()`** executes graph + temporal retrieval across 45 days to resolve 2-hop alt-account links while surfacing full provenance.
- **`reflect()` + Mental Models + Validated Directives** inject evolving issuer rules and prevent repeating past formatting or evidence losses.

## Article & Social Post Outline
- **Title:** *Why Stateless LLMs Lose 70% of Chargebacks — And How Hindsight Memory Fixes It*
- **Hook:** A customer buys a \$2,400 workstation, confirms arrival from a work email, and files a non-receipt dispute.
- **Proof:** 3-way ablation benchmark comparing Stateless LLM vs. Hindsight Retrieval-Only vs. Full Hindsight Loop (Mental Models + Directives + Independent Critic).
- **Multi-Agent + Security:** Band AI Desktop MCP orchestration + SHA-256 evidence-hash approvals that automatically go stale if underlying evidence changes.
