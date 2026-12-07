import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Globe, HeartHandshake, ShieldCheck } from 'lucide-react';
import { AgentAssistantPanel } from './components/AgentAssistantPanel';
import { ClinicPortal } from './components/ClinicPortal';
import { ConsentModal } from './components/ConsentModal';
import { runAgenticTurn } from './runtime/agenticRuntime';
import { validateAgenticNetwork } from './runtime/networkValidator';
import {
  applyWriteAction,
  CLINIC_SITE_ACTIONS,
  INITIAL_PORTAL_STATE,
} from './runtime/siteActions';
import type {
  AgentManifest,
  AgentNetworkDefinition,
  ChatMessage,
  ClinicPortalState,
  ConsentPrompt,
  ConsentPromptInput,
  LlmRouterConfig,
  ValidationReport,
} from './types/agentic';

const ROUTER_SESSION_KEY = 'carerelay.router.v1';

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome',
    role: 'assistant',
    timestamp: '2026-12-07T09:00:00.000Z',
    engineLabel: 'Open Agentic Web Runtime',
    text: 'Welcome to CareRelay Community Clinic. Ask about step-free or multilingual slots, symptom triage, sliding-scale co-pays, or nearby NeighborCare Pharmacy stock.',
  },
];

function loadSessionRouter(): LlmRouterConfig {
  if (typeof window !== 'undefined') {
    const raw = window.sessionStorage.getItem(ROUTER_SESSION_KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as LlmRouterConfig;
      } catch {
        // Ignore malformed session storage
      }
    }
  }
  return {
    provider: 'grounded_local',
    baseUrl: '',
    model: 'grounded-browser-runtime',
    apiKey: '',
  };
}

export function App() {
  const [manifest, setManifest] = useState<AgentManifest | null>(null);
  const [network, setNetwork] = useState<AgentNetworkDefinition | null>(null);
  const [validation, setValidation] = useState<ValidationReport | null>(null);

  const [portalState, setPortalState] = useState<ClinicPortalState>(INITIAL_PORTAL_STATE);
  const portalStateRef = useRef<ClinicPortalState>(INITIAL_PORTAL_STATE);

  const updatePortalState = useCallback(
    (updater: (prev: ClinicPortalState) => ClinicPortalState) => {
      setPortalState((prev) => {
        const next = updater(prev);
        portalStateRef.current = next;
        return next;
      });
    },
    []
  );

  const [router, setRouter] = useState<LlmRouterConfig>(() => loadSessionRouter());
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [isRunning, setIsRunning] = useState(false);
  const [consentPrompt, setConsentPrompt] = useState<ConsentPrompt | null>(null);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      const mRes = await fetch('/agent-manifest.json');
      const loadedManifest = (await mRes.json()) as AgentManifest;
      const netHref = loadedManifest.networks[0]?.hocon.replace(/^\.\//, '') ?? 'carerelay_clinic.network.json';
      const nRes = await fetch(`/${netHref}`);
      const loadedNetwork = (await nRes.json()) as AgentNetworkDefinition;

      const report = validateAgenticNetwork(
        loadedManifest,
        loadedNetwork,
        CLINIC_SITE_ACTIONS.map((a) => a.name)
      );

      if (active) {
        setManifest(loadedManifest);
        setNetwork(loadedNetwork);
        setValidation(report);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const requestConsent = useCallback(
    (prompt: ConsentPromptInput): Promise<boolean> => {
      return new Promise((resolve) => {
        setConsentPrompt({
          ...prompt,
          id: `${Date.now()}`,
          resolve: (approved: boolean) => {
            setConsentPrompt(null);
            resolve(approved);
          },
        } as ConsentPrompt);
      });
    },
    []
  );

  const handleRouterChange = (next: LlmRouterConfig) => {
    setRouter(next);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(ROUTER_SESSION_KEY, JSON.stringify(next));
    }
  };

  const handleSendMessage = async (userText: string) => {
    if (!manifest || !network) return;
    if (validation && !validation.valid) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: userText,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsRunning(true);

    try {
      const result = await runAgenticTurn({
        userInput: userText,
        manifest,
        network,
        router,
        getPortalState: () => portalStateRef.current,
        setPortalState: updatePortalState,
        requestConsent,
      });

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: result.text,
        timestamp: new Date().toISOString(),
        engineLabel: result.engineLabel,
        components: result.components,
        trace: result.trace,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Agent runtime execution failed.';
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: `Error: ${errMsg}`,
          timestamp: new Date().toISOString(),
          engineLabel: 'Runtime Error Boundary',
        },
      ]);
    } finally {
      setIsRunning(false);
    }
  };

  const handleManualBook = async () => {
    const draft = portalStateRef.current.intakeDraft;
    const args = {
      slotId: draft.slotId,
      patientName: draft.patientName,
      patientEmail: draft.patientEmail,
      reason: draft.reason || 'Direct portal intake booking',
    };

    const approved = await requestConsent({
      kind: 'write_action',
      title: 'Confirm Appointment Booking',
      actionName: 'book_appointment',
      destination: 'CareRelay Local Clinic Desk (Same-Origin)',
      args,
    });
    if (!approved) return;

    const outcome = applyWriteAction('book_appointment', args, portalStateRef.current, updatePortalState);
    setMessages((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        role: 'assistant',
        timestamp: new Date().toISOString(),
        engineLabel: 'Site Action Confirmed',
        text:
          outcome.ok && outcome.booking
            ? `Confirmed booking **${outcome.booking.code}** for **${outcome.booking.patientName}** (${outcome.booking.department} at ${outcome.booking.time}).`
            : `Booking refused: ${outcome.reason}`,
      },
    ]);
  };

  const handleManualCancel = async (code: string) => {
    const approved = await requestConsent({
      kind: 'write_action',
      title: 'Confirm Appointment Cancellation',
      actionName: 'cancel_appointment',
      destination: 'CareRelay Local Clinic Desk (Same-Origin)',
      args: { code },
    });
    if (!approved) return;

    const outcome = applyWriteAction(
      'cancel_appointment',
      { code },
      portalStateRef.current,
      updatePortalState
    );
    setMessages((prev) => [
      ...prev,
      {
        id: `c-${Date.now()}`,
        role: 'assistant',
        timestamp: new Date().toISOString(),
        engineLabel: 'Site Action Confirmed',
        text: outcome.ok
          ? `Booking **${code}** cancelled and slot reopened.`
          : `Cancel failed: ${outcome.reason}`,
      },
    ]);
  };

  return (
    <div className="care-shell">
      <header className="care-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'var(--accent-teal)',
              color: '#ffffff',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <HeartHandshake size={19} />
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em' }}>
              CareRelay
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
              Open Agentic Web Community Clinic & Peer Pharmacy Network
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span className={`pill ${validation?.valid ? 'pill-teal' : 'pill-warn'}`}>
            <CheckCircle2 size={13} />
            {validation?.valid
              ? `MVP 0.3 Spec Valid (${validation.agentCount} Agents)`
              : 'Validating Manifest…'}
          </span>
          <span className="pill pill-peer">
            <Globe size={13} />
            Peer Link: /peer-pharmacy
          </span>
          <span className="pill">
            <ShieldCheck size={13} />
            Consent-Gated Writes
          </span>
        </div>
      </header>

      <main className="care-grid">
        <ClinicPortal
          state={portalState}
          onUpdateDraft={(patch) =>
            updatePortalState((prev) => ({
              ...prev,
              intakeDraft: { ...prev.intakeDraft, ...patch },
            }))
          }
          onRequestBook={() => void handleManualBook()}
          onRequestCancel={(code) => void handleManualCancel(code)}
          onQuickAskAgent={(q) => void handleSendMessage(q)}
        />

        <AgentAssistantPanel
          manifest={manifest}
          network={network}
          validation={validation}
          messages={messages}
          isRunning={isRunning}
          router={router}
          onRouterChange={handleRouterChange}
          onSendMessage={(q) => void handleSendMessage(q)}
        />
      </main>

      {consentPrompt && <ConsentModal prompt={consentPrompt} />}
    </div>
  );
}

export default App;
