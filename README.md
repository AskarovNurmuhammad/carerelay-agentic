# CareRelay — Open Agentic Community Clinic & Peer Pharmacy Network

Built for the **Open Agentic Web Challenge** (Cognizant AI Lab · MIT NANDA · Mozilla Otari), implementing **Minimum Viable Specification for a Worldwide Agentic Web (MVP Profile 0.3)**.

## Problem Solved

Patients seeking community clinic care face fragmented hurdles: assessing symptom urgency, finding step-free and multilingual slots, estimating income-based sliding-scale co-pays, and checking nearby pharmacy stock—without exposing sensitive medical intake data (`sly_data`) across third-party sites.

## Open Agentic Web Architecture

1. **Discoverable Static Manifest & Portable Network Graph:**
   - `<link rel="agent-manifest" type="application/json" href="/agent-manifest.json">`
   - [public/agent-manifest.json](public/agent-manifest.json) + [public/carerelay_clinic.network.json](public/carerelay_clinic.network.json) (Neuro SAN JSON data model: `carerelay_concierge` front agent delegating to `triage_nurse_agent`, `intake_scheduler_agent`, and peer site `/peer-pharmacy/neighbor_pharmacy`)
   - [public/.well-known/nsdeploy-agent.json](public/.well-known/nsdeploy-agent.json) and [public/links.json](public/links.json)
2. **Cross-Site Peer Agent Composition (`/peer-pharmacy/`):**
   - [public/peer-pharmacy/agent-manifest.json](public/peer-pharmacy/agent-manifest.json) + [public/peer-pharmacy/neighbor_pharmacy.network.json](public/peer-pharmacy/neighbor_pharmacy.network.json)
   - Loaded dynamically in-browser after **explicit visitor consent**, with patient names/emails (`sly_data`) isolated by default.
3. **In-Browser Runtime & Trust Boundaries (`src/runtime/`):**
   - [networkValidator.ts](src/runtime/networkValidator.ts): Rejects missing front agents, cycles, unresolved references, and unapproved peer origins before execution.
   - [agenticRuntime.ts](src/runtime/agenticRuntime.ts): Supports both **BYOK LLM Routers** (Mozilla Otari, OpenRouter, or any OpenAI-compatible endpoint stored strictly in `sessionStorage`) and a **Zero-Key Grounded Local Engine**.
   - [siteActions.ts](src/runtime/siteActions.ts): Explicit confirmation modals before any state-mutating write action (`book_appointment`, `cancel_appointment`).

## Quick Start

```bash
npm install
npm run test
npm run lint
npm run build
npm run dev
```

## License

Apache-2.0 — see [LICENSE](LICENSE).
