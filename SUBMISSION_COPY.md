# Devpost Submission Copy — CareRelay (Open Agentic Web Challenge)

## Project Name
CareRelay

## Elevator Pitch
Open Agentic Web community clinic & peer pharmacy network—triage symptoms, calculate sliding-scale co-pays, and coordinate prescriptions entirely in the browser with explicit consent gates.

## About the Project
### Inspiration
Patients navigating community healthcare have to juggle symptom urgency, wheelchair accessibility, spoken languages, sliding-scale fees, and pharmacy stock across disconnected portals. Rather than locking workflows behind proprietary SaaS servers, CareRelay publishes a portable Open Agentic Web network that runs directly inside any visitor's browser.

### What it does
- **Primary Agentic Website (`CareRelay`):** Publishes `/agent-manifest.json` and `/carerelay_clinic.network.json` (`carerelay_concierge` delegating to `triage_nurse_agent` and `intake_scheduler_agent`).
- **Composable Peer Agent Site (`NeighborCare Pharmacy`):** Publishes `/peer-pharmacy/agent-manifest.json` and `/peer-pharmacy/neighbor_pharmacy.network.json`, dynamically loaded in-browser after explicit visitor consent with private patient identifiers (`sly_data`) stripped across site boundaries.
- **Consent-Gated Site Actions:** Supports read actions (`search_slots`, `estimate_sliding_fee`, `get_triage_protocols`), non-mutating UI prefill (`pre_fill_intake`), and confirmation-gated write actions (`book_appointment`, `cancel_appointment`).
- **Pluggable Router + Instant Grounded Mode:** Works with Mozilla Otari, OpenRouter, or custom OpenAI-compatible BYOK endpoints (keys stored in `sessionStorage` only), plus a zero-key grounded browser runtime for instant testing.

## Built With
react, typescript, vite, open-agentic-web, neuro-san, mozilla-otari, openrouter

---

## < 2-Minute Human-Narrated Demo Video Script
*(Important Open Agentic Web rule: The video MUST be narrated/explained in your own voice—fully AI-generated walkthroughs are disqualified.)*

1. **0:00–0:20:** Open the live site and show the **CareRelay** header (`MVP 0.3 Spec Valid (3 Agents)`, `Peer Link: /peer-pharmacy`, `Consent-Gated Writes`). Explain the problem: patients need triage, accessible slots, sliding-scale fee estimates, and pharmacy stock without server lock-in or PII leakage.
2. **0:20–0:45:** Click sample query 2 (*"I have a mild fever and earache..."*) and show `triage_nurse_agent` + `estimate_sliding_fee` running in the browser, expanding **Multi-Agent Trace**.
3. **0:45–1:15:** Click the Peer Pharmacy query (*"Check if NeighborCare Pharmacy has Amoxicillin..."*) and highlight the **Cross-Site Peer Agent Consent** modal showing `/peer-pharmacy` and `sly_data` privacy isolation. Approve it and show the live peer inventory table!
4. **1:15–1:40:** Click **Pre-fill intake** or **Book Appointment** to demonstrate the **Write Action Gate** confirmation modal creating booking `CR-XXXX` and decrementing remaining seats.
5. **1:40–1:55:** Switch to **Spec & Graph** and **LLM Router** tabs to show `/agent-manifest.json`, `/carerelay_clinic.network.json`, and BYOK router support (Mozilla Otari / OpenRouter).
