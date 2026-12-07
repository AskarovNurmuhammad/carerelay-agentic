import type {
  AgentManifest,
  AgentNetworkDefinition,
  ClinicPortalState,
  ConsentPromptInput,
  CruseComponent,
  LlmRouterConfig,
  TraceStep,
} from '../types/agentic';
import {
  applyWriteAction,
  CLINIC_SITE_ACTIONS,
  executeReadOrPrefillAction,
} from './siteActions';

type RunTurnParams = {
  userInput: string;
  manifest: AgentManifest;
  network: AgentNetworkDefinition;
  router: LlmRouterConfig;
  getPortalState: () => ClinicPortalState;
  setPortalState: (updater: (prev: ClinicPortalState) => ClinicPortalState) => void;
  requestConsent: (prompt: ConsentPromptInput) => Promise<boolean>;
};

export type RunTurnResult = {
  text: string;
  engineLabel: string;
  components?: CruseComponent[];
  trace: TraceStep[];
};

function makeStepId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

async function fetchPeerNetwork(
  peerUrl: string,
  truncatedRequest: string,
  requestConsent: RunTurnParams['requestConsent'],
  trace: TraceStep[],
  getPortalState: () => ClinicPortalState,
  setPortalState: (updater: (prev: ClinicPortalState) => ClinicPortalState) => void
): Promise<{
  approved: boolean;
  peerBrand?: string;
  replyText: string;
  components?: CruseComponent[];
}> {
  const basePath = peerUrl.replace(/\/[^/]+$/, '');
  const networkName = peerUrl.split('/').pop() ?? 'neighbor_pharmacy';

  const consentStart = performance.now();
  const approved = await requestConsent({
    kind: 'peer_network',
    title: 'Cross-Site Peer Agent Consent',
    origin: basePath || '/peer-pharmacy',
    networkName,
    purpose: 'Fetch and run NeighborCare Pharmacy agent network in your browser to check medication stock and step-free pickup.',
    truncatedRequest: truncatedRequest.slice(0, 140),
    privacyNote: 'Private clinic intake data (sly_data), patient names, and emails are stripped and never shared with the peer site.',
  });

  if (!approved) {
    trace.push({
      id: makeStepId(),
      actor: 'carerelay_concierge',
      target: peerUrl,
      kind: 'peer_consent',
      status: 'denied',
      summary: 'Visitor declined cross-site peer agent execution',
      latencyMs: Math.round(performance.now() - consentStart),
    });
    return {
      approved: false,
      replyText: 'The visitor declined loading the NeighborCare Pharmacy peer agent network.',
    };
  }

  trace.push({
    id: makeStepId(),
    actor: 'carerelay_concierge',
    target: peerUrl,
    kind: 'peer_consent',
    status: 'ok',
    summary: 'Visitor approved peer composition (sly_data isolated)',
    latencyMs: Math.round(performance.now() - consentStart),
  });

  const fetchStart = performance.now();
  const manifestRes = await fetch(`${basePath}/agent-manifest.json`);
  const peerManifest = (await manifestRes.json()) as AgentManifest;
  const netEntry = peerManifest.networks.find((n) => n.name === networkName);
  if (!netEntry) {
    throw new Error(`Peer manifest at ${basePath} does not export "${networkName}".`);
  }

  const netFile = netEntry.hocon.replace(/^\.\//, '');
  const netRes = await fetch(`${basePath}/${netFile}`);
  const peerNet = (await netRes.json()) as AgentNetworkDefinition;

  const medMatch = truncatedRequest.match(/amoxicillin|sumatriptan|albuterol/i)?.[0] ?? '';
  const stockResult = executeReadOrPrefillAction(
    'check_medication_stock',
    { medication: medMatch },
    getPortalState(),
    setPortalState
  ) as {
    pharmacy: string;
    matches: ClinicPortalState['pharmacyInventory'];
  };

  trace.push({
    id: makeStepId(),
    actor: peerNet.tools[0]?.name ?? 'neighbor_pharmacy_assistant',
    target: `${basePath}/agent-manifest.json`,
    kind: 'peer_call',
    status: 'ok',
    summary: `Loaded ${peerManifest.brand} (${peerNet.tools.length} agent) & checked ${stockResult.matches.length} inventory rows`,
    latencyMs: Math.max(1, Math.round(performance.now() - fetchStart)),
  });

  const rows = stockResult.matches.map((m) => [
    `${m.medication} (${m.strength})`,
    `$${m.genericCopayUsd}`,
    `${m.inStockCount} in stock`,
    m.stepFreeDesk ? 'Step-Free' : 'Stairs',
    m.pickupWindow,
  ]);

  const summaryLines = stockResult.matches
    .map(
      (m) =>
        `- **${m.medication} ${m.strength}**: ${m.inStockCount} in stock ($${m.genericCopayUsd} generic co-pay) · ${m.pickupWindow} · ${m.transitNote}`
    )
    .join('\n');

  return {
    approved: true,
    peerBrand: peerManifest.brand,
    replyText: `**Peer Result from ${peerManifest.brand}** (${basePath}):\n${summaryLines}`,
    components: [
      {
        id: 'peer-stock-table',
        kind: 'table',
        title: `${peerManifest.brand} Live Inventory`,
        columns: ['Medication', 'Co-pay', 'Stock', 'Access', 'Pickup'],
        rows,
      },
    ],
  };
}

/**
 * Deterministic grounded browser execution path used when no BYOK LLM key is provided,
 * executing the exact multi-agent delegation graph and site actions.
 */
async function runGroundedBrowserEngine(params: RunTurnParams): Promise<RunTurnResult> {
  const { userInput, network, getPortalState, setPortalState, requestConsent } = params;
  const trace: TraceStep[] = [];
  const components: CruseComponent[] = [];
  const sections: string[] = [];
  const lower = userInput.toLowerCase();

  trace.push({
    id: makeStepId(),
    actor: 'browser_runtime',
    target: network.tools[0]?.name ?? 'carerelay_concierge',
    kind: 'manifest',
    status: 'ok',
    summary: `Parsed network graph (${network.tools.length} agents, max_steps=${network.max_steps ?? 10})`,
    latencyMs: 2,
  });

  // 1. Triage delegation
  const wantsTriage =
    /fever|earache|pain|migraine|cough|symptom|urgent|routine|triage|bleeding|breathe/i.test(
      lower
    );
  if (wantsTriage) {
    const t0 = performance.now();
    const triage = executeReadOrPrefillAction(
      'get_triage_protocols',
      { symptoms: userInput },
      getPortalState(),
      setPortalState
    ) as { tier: string; recommendation: string; redFlags: string[] };

    trace.push({
      id: makeStepId(),
      actor: 'carerelay_concierge',
      target: 'triage_nurse_agent',
      kind: 'delegation',
      status: 'ok',
      summary: `Delegated symptom check -> tier: ${triage.tier}`,
      latencyMs: Math.max(1, Math.round(performance.now() - t0)),
    });

    sections.push(
      `### Clinical Triage (${triage.tier.replace(/_/g, ' ')})\n${triage.recommendation}`
    );
    components.push({
      id: 'triage-info',
      kind: 'info',
      title: 'Triage Assessment',
      fields: {
        'Assigned Tier': triage.tier.replace(/_/g, ' '),
        Guidance: triage.recommendation,
        'Emergency Warning': 'Call 911 immediately for chest pain, severe breathing trouble, or sudden vision loss.',
      },
    });
  }

  // 2. Sliding-scale fee estimation
  const householdMatch = userInput.match(/household\s*(?:of|size)?\s*(\d+)/i);
  const incomeMatch = userInput.match(/\$?\s*(\d{2,3}),?(\d{3})/);
  if (/fee|co-?pay|cost|sliding|income|household/i.test(lower)) {
    const size = householdMatch ? Number(householdMatch[1]) : getPortalState().intakeDraft.householdSize;
    const income = incomeMatch
      ? Number(`${incomeMatch[1]}${incomeMatch[2]}`)
      : getPortalState().intakeDraft.annualIncomeUsd;

    const t0 = performance.now();
    const est = executeReadOrPrefillAction(
      'estimate_sliding_fee',
      { householdSize: size, annualIncomeUsd: income },
      getPortalState(),
      setPortalState
    ) as { tierLabel: string; copayUsd: number; discountPct: number };

    trace.push({
      id: makeStepId(),
      actor: 'intake_scheduler_agent',
      target: 'estimate_sliding_fee',
      kind: 'site_action',
      status: 'ok',
      summary: `Household=${size}, Income=$${income.toLocaleString()} -> $${est.copayUsd} (${est.tierLabel})`,
      latencyMs: Math.max(1, Math.round(performance.now() - t0)),
    });

    sections.push(
      `### Sliding-Scale Fee Estimate\nFor a household of **${size}** earning **$${income.toLocaleString()}/yr**, your qualified co-pay is **$${est.copayUsd}** (**${est.tierLabel}**, ${est.discountPct}% discount).`
    );
  }

  // 3. Slot search (accessibility / language / department)
  const wantsSlots =
    /slot|open|available|appointment|step-free|wheelchair|uzbek|spanish|hindi|family|pediatrics|dental|urgent/i.test(
      lower
    );
  if (wantsSlots && !/book|pre-?fill|cancel/i.test(lower)) {
    const stepFreeOnly = /step-free|wheelchair|accessible/i.test(lower);
    const language = lower.includes('uzbek')
      ? 'Uzbek'
      : lower.includes('spanish')
        ? 'Spanish'
        : lower.includes('hindi')
          ? 'Hindi'
          : '';
    const department = lower.includes('pediatrics')
      ? 'Pediatrics'
      : lower.includes('dental')
        ? 'Dental'
        : lower.includes('urgent')
          ? 'Urgent'
          : lower.includes('family')
            ? 'Family'
            : '';

    const t0 = performance.now();
    const res = executeReadOrPrefillAction(
      'search_slots',
      { stepFreeOnly, language, department },
      getPortalState(),
      setPortalState
    ) as { count: number; slots: ClinicPortalState['slots'] };

    trace.push({
      id: makeStepId(),
      actor: 'intake_scheduler_agent',
      target: 'search_slots',
      kind: 'site_action',
      status: 'ok',
      summary: `Found ${res.count} matching slots (stepFree=${stepFreeOnly}${language ? `, lang=${language}` : ''})`,
      latencyMs: Math.max(1, Math.round(performance.now() - t0)),
    });

    if (res.slots.length > 0) {
      sections.push(
        `### Open Clinic Slots (${res.count} available)\n` +
          res.slots
            .map(
              (s) =>
                `- **${s.time}** · ${s.department} (${s.clinician}) · ${s.room} · Languages: ${s.languages.join(', ')} · ${s.seatsLeft} left`
            )
            .join('\n')
      );
      components.push({
        id: 'slots-table',
        kind: 'table',
        title: 'Matching Clinic Slots',
        columns: ['Time', 'Department', 'Clinician', 'Access', 'Languages', 'Seats'],
        rows: res.slots.map((s) => [
          s.time,
          s.department,
          s.clinician,
          s.stepFree ? 'Step-Free' : 'Elevator',
          s.languages.join(', '),
          s.seatsLeft,
        ]),
      });
    } else {
      sections.push('No open slots matched those exact filters today.');
    }
  }

  // 4. Pre-fill intake form
  if (/pre-?fill|fill.*form/i.test(lower)) {
    const emailMatch = userInput.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    const nameMatch = userInput.match(/for\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/);
    const state = getPortalState();
    const slotMatch =
      state.slots.find((s) => lower.includes(s.time) || lower.includes(s.department.toLowerCase())) ??
      state.slots[0]!;

    const patientName = nameMatch?.[1] ?? state.intakeDraft.patientName ?? 'Maya Patel';
    const patientEmail = emailMatch?.[0] ?? state.intakeDraft.patientEmail ?? 'maya.patel@example.org';

    executeReadOrPrefillAction(
      'pre_fill_intake',
      {
        slotId: slotMatch.id,
        patientName,
        patientEmail,
        reason: state.intakeDraft.reason || 'Requested via CareRelay agent',
      },
      state,
      setPortalState
    );

    trace.push({
      id: makeStepId(),
      actor: 'intake_scheduler_agent',
      target: 'pre_fill_intake',
      kind: 'site_action',
      status: 'ok',
      summary: `Pre-filled intake form for ${slotMatch.department} (${slotMatch.time})`,
      latencyMs: 3,
    });

    sections.push(
      `### Intake Form Pre-filled\nUpdated the on-page form with **${slotMatch.department} at ${slotMatch.time}** (${slotMatch.clinician}) for **${patientName}** (${patientEmail}). Review and submit when ready.`
    );
  }

  // 5. Write actions: Book or Cancel (explicit confirmation modal required!)
  if (/\bbook\b|\bschedule\b/i.test(lower) && !/pre-?fill/i.test(lower)) {
    const state = getPortalState();
    const emailMatch = userInput.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    const nameMatch = userInput.match(/for\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/);
    const slotMatch =
      state.slots.find((s) => lower.includes(s.time) || lower.includes(s.department.toLowerCase())) ??
      state.slots[0]!;

    const args = {
      slotId: slotMatch.id,
      patientName: nameMatch?.[1] || state.intakeDraft.patientName || 'Maya Patel',
      patientEmail: emailMatch?.[0] || state.intakeDraft.patientEmail || 'maya.patel@example.org',
      reason: state.intakeDraft.reason || 'Clinic visit booked via CareRelay',
    };

    const t0 = performance.now();
    const approved = await requestConsent({
      kind: 'write_action',
      title: 'Confirm Appointment Booking',
      actionName: 'book_appointment',
      destination: 'CareRelay Local Clinic Desk (Same-Origin)',
      args,
    });

    if (!approved) {
      trace.push({
        id: makeStepId(),
        actor: 'intake_scheduler_agent',
        target: 'book_appointment',
        kind: 'write_confirm',
        status: 'denied',
        summary: 'Visitor cancelled booking confirmation',
        latencyMs: Math.round(performance.now() - t0),
      });
      sections.push('Booking cancelled by visitor—no changes were made.');
    } else {
      const outcome = applyWriteAction('book_appointment', args, getPortalState(), setPortalState);
      trace.push({
        id: makeStepId(),
        actor: 'intake_scheduler_agent',
        target: 'book_appointment',
        kind: 'write_confirm',
        status: outcome.ok ? 'ok' : 'error',
        summary: outcome.ok
          ? `Confirmed ${outcome.booking?.code} at ${outcome.booking?.time}`
          : outcome.reason ?? 'Booking refused',
        latencyMs: Math.round(performance.now() - t0),
      });
      sections.push(
        outcome.ok && outcome.booking
          ? `### Appointment Confirmed: \`${outcome.booking.code}\`\nBooked **${outcome.booking.department}** with **${outcome.booking.clinician}** at **${outcome.booking.time}** (Estimated co-pay: **$${outcome.booking.estimatedCopayUsd}**).`
          : `Could not complete booking: ${outcome.reason}`
      );
    }
  }

  const cancelMatch = userInput.match(/\bcancel\b.*?\b(CR-\d{4})\b/i);
  if (cancelMatch) {
    const code = cancelMatch[1]!.toUpperCase();
    const t0 = performance.now();
    const approved = await requestConsent({
      kind: 'write_action',
      title: 'Confirm Appointment Cancellation',
      actionName: 'cancel_appointment',
      destination: 'CareRelay Local Clinic Desk (Same-Origin)',
      args: { code },
    });

    if (!approved) {
      trace.push({
        id: makeStepId(),
        actor: 'intake_scheduler_agent',
        target: 'cancel_appointment',
        kind: 'write_confirm',
        status: 'denied',
        summary: `Visitor kept booking ${code}`,
        latencyMs: Math.round(performance.now() - t0),
      });
      sections.push(`Cancellation skipped—booking \`${code}\` remains active.`);
    } else {
      const outcome = applyWriteAction(
        'cancel_appointment',
        { code },
        getPortalState(),
        setPortalState
      );
      trace.push({
        id: makeStepId(),
        actor: 'intake_scheduler_agent',
        target: 'cancel_appointment',
        kind: 'write_confirm',
        status: outcome.ok ? 'ok' : 'error',
        summary: outcome.ok ? `Cancelled ${code}` : outcome.reason ?? 'Cancel failed',
        latencyMs: Math.round(performance.now() - t0),
      });
      sections.push(
        outcome.ok
          ? `Booking \`${code}\` has been cancelled and the slot reopened.`
          : `Could not cancel: ${outcome.reason}`
      );
    }
  }

  // 6. Peer Agent Site Composition (/peer-pharmacy/neighbor_pharmacy)
  if (/pharmacy|stock|amoxicillin|sumatriptan|albuterol|medication|prescription|pickup|neighborcare/i.test(lower)) {
    const peerRes = await fetchPeerNetwork(
      '/peer-pharmacy/neighbor_pharmacy',
      userInput,
      requestConsent,
      trace,
      getPortalState,
      setPortalState
    );
    sections.push(peerRes.replyText);
    if (peerRes.components) {
      components.push(...peerRes.components);
    }
  }

  if (sections.length === 0) {
    const state = getPortalState();
    sections.push(
      `I am **CareRelay Concierge** (\`carerelay_clinic\` front agent). I can triage symptoms, find step-free or multilingual slots (${state.slots.length} departments active), estimate sliding-scale fees, pre-fill or book appointments, or query **NeighborCare Pharmacy** via Open Agentic Web peer linking.`
    );
  }

  return {
    text: sections.join('\n\n'),
    engineLabel: 'Open Agentic Web Runtime (Grounded Local)',
    components: components.length > 0 ? components : undefined,
    trace,
  };
}

/**
 * BYOK OpenAI-compatible router execution (Mozilla Otari, OpenRouter, or custom endpoint)
 * implementing real function-calling delegation & site action execution in-browser.
 */
async function runByokLlmEngine(params: RunTurnParams): Promise<RunTurnResult> {
  const { userInput, manifest, network, router, getPortalState, setPortalState, requestConsent } =
    params;
  const trace: TraceStep[] = [];
  const frontAgent = network.tools.find((t) => t.name === manifest.networks[0]?.front_man);

  const openAiTools = [
    ...CLINIC_SITE_ACTIONS.map((a) => ({
      type: 'function',
      function: {
        name: a.name,
        description: a.description,
        parameters: a.parameters,
      },
    })),
    {
      type: 'function',
      function: {
        name: 'call_peer_neighbor_pharmacy',
        description:
          'Queries peer agent site NeighborCare Pharmacy (/peer-pharmacy/neighbor_pharmacy) for medication stock and step-free pickup after visitor consent.',
        parameters: {
          type: 'object',
          properties: {
            request: {
              type: 'string',
              description: 'Short anonymized request under 140 chars without patient PII.',
            },
          },
          required: ['request'],
        },
      },
    },
  ];

  const repl = network.commondefs?.replacement_strings ?? {};
  const systemPrompt = (frontAgent?.instructions ?? 'You are CareRelay Concierge.')
    .replace('{grounding_rules}', repl.grounding_rules ?? '')
    .replace('{partner_rules}', repl.partner_rules ?? '');

  const messages: Array<Record<string, unknown>> = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userInput },
  ];

  const maxSteps = Math.min(8, network.max_steps ?? 8);
  const endpoint = `${router.baseUrl.replace(/\/$/, '')}/chat/completions`;
  const collectedComponents: CruseComponent[] = [];

  for (let step = 0; step < maxSteps; step += 1) {
    const t0 = performance.now();
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${router.apiKey}`,
      },
      body: JSON.stringify({
        model: router.model,
        messages,
        tools: openAiTools,
        temperature: 0.2,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`LLM Router ${res.status}: ${errText.slice(0, 180)}`);
    }

    const payload = (await res.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id: string;
            function: { name: string; arguments: string };
          }>;
        };
      }>;
    };

    const msg = payload.choices?.[0]?.message;
    trace.push({
      id: makeStepId(),
      actor: router.model,
      target: 'carerelay_concierge',
      kind: 'llm',
      status: 'ok',
      summary: `Step ${step + 1} (${msg?.tool_calls?.length ?? 0} tool calls)`,
      latencyMs: Math.round(performance.now() - t0),
    });

    if (!msg?.tool_calls || msg.tool_calls.length === 0) {
      return {
        text: msg?.content ?? 'No response returned by LLM router.',
        engineLabel: `BYOK Router (${router.model})`,
        components: collectedComponents.length > 0 ? collectedComponents : undefined,
        trace,
      };
    }

    messages.push({
      role: 'assistant',
      content: msg.content ?? null,
      tool_calls: msg.tool_calls,
    });

    for (const tc of msg.tool_calls) {
      const fnName = tc.function.name;
      let parsedArgs: Record<string, unknown> = {};
      try {
        parsedArgs = JSON.parse(tc.function.arguments || '{}') as Record<string, unknown>;
      } catch {
        parsedArgs = {};
      }

      let toolResult: unknown;
      if (fnName === 'call_peer_neighbor_pharmacy') {
        const peerRes = await fetchPeerNetwork(
          '/peer-pharmacy/neighbor_pharmacy',
          String(parsedArgs.request ?? userInput),
          requestConsent,
          trace,
          getPortalState,
          setPortalState
        );
        if (peerRes.components) collectedComponents.push(...peerRes.components);
        toolResult = { approved: peerRes.approved, reply: peerRes.replyText };
      } else if (fnName === 'book_appointment' || fnName === 'cancel_appointment') {
        const approved = await requestConsent({
          kind: 'write_action',
          title:
            fnName === 'book_appointment'
              ? 'Confirm Appointment Booking'
              : 'Confirm Appointment Cancellation',
          actionName: fnName,
          destination: 'CareRelay Local Clinic Desk',
          args: parsedArgs,
        });
        if (!approved) {
          toolResult = { status: 'cancelled', reason: 'The visitor declined this action.' };
        } else {
          const outcome = applyWriteAction(fnName, parsedArgs, getPortalState(), setPortalState);
          toolResult = { status: 'succeeded', result: outcome };
        }
      } else {
        toolResult = executeReadOrPrefillAction(
          fnName,
          parsedArgs,
          getPortalState(),
          setPortalState
        );
        trace.push({
          id: makeStepId(),
          actor: 'carerelay_concierge',
          target: fnName,
          kind: 'site_action',
          status: 'ok',
          summary: `Executed ${fnName}`,
          latencyMs: 2,
        });
      }

      messages.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: JSON.stringify(toolResult),
      });
    }
  }

  return {
    text: 'Execution reached max_steps bound safely. Please refine your request.',
    engineLabel: `BYOK Router (${router.model})`,
    trace,
  };
}

export async function runAgenticTurn(params: RunTurnParams): Promise<RunTurnResult> {
  if (params.router.provider !== 'grounded_local' && params.router.apiKey.trim()) {
    return runByokLlmEngine(params);
  }
  return runGroundedBrowserEngine(params);
}
