# Band AI Desktop Multi-Agent Workflow

DisputeBrain uses **Band AI Desktop** (`https://www.band.ai`) as the runtime multi-agent engineering control plane during development:

## Room Setup (`#disputebrain-hackathon`)
1. `@backend-agent`: Owns FastAPI orchestration, `hindsight-client` integration (`retain`, `recall`, `reflect`, Mental Models, Directives), and Groq structured JSON fallback logic.
2. `@data-agent`: Owns the 45-day realistic merchant event stream, 30 progressive chargeback scenarios, and the deterministic Bank Adjudicator rules engine.
3. `@ui-agent`: Owns the Next.js Dispute Command Center (`SplitComparison`, `MemoryXRay`, `LearningCurve`, `DossierPreview`).
4. **Human-in-the-Loop Gate:** Approves `bank_id` isolation boundaries, Groq retry error handling, and the Hero Case 60-second demo script.

> Tip for Submission Video & Content Deliverables: Capture a 10-second screen recording or screenshot of your Band AI Desktop room showing agents coordinating over `@mentions` alongside the live DisputeBrain Command Center.

