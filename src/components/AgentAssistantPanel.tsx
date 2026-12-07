import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  FileCode2,
  Send,
  Settings2,
  ShieldAlert,
} from 'lucide-react';
import type {
  AgentManifest,
  AgentNetworkDefinition,
  ChatMessage,
  CruseComponent,
  LlmRouterConfig,
  ValidationReport,
} from '../types/agentic';

type AgentAssistantPanelProps = {
  manifest: AgentManifest | null;
  network: AgentNetworkDefinition | null;
  validation: ValidationReport | null;
  messages: ChatMessage[];
  isRunning: boolean;
  router: LlmRouterConfig;
  onRouterChange: (next: LlmRouterConfig) => void;
  onSendMessage: (text: string) => void;
};

function renderCruseComponent(comp: CruseComponent) {
  if (comp.kind === 'table') {
    return (
      <div
        key={comp.id}
        style={{
          marginTop: 8,
          border: '1px solid var(--border-hairline)',
          borderRadius: 9,
          overflow: 'hidden',
          background: '#ffffff',
        }}
      >
        {comp.title && (
          <div
            style={{
              padding: '6px 10px',
              fontSize: 11.5,
              fontWeight: 700,
              background: 'var(--bg-subtle)',
              borderBottom: '1px solid var(--border-hairline)',
            }}
          >
            {comp.title}
          </div>
        )}
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                {comp.columns.map((col) => (
                  <th key={col}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comp.rows.map((row, idx) => (
                <tr key={idx}>
                  {row.map((val, cIdx) => (
                    <td key={cIdx}>{String(val)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div
      key={comp.id}
      style={{
        marginTop: 8,
        padding: 10,
        borderRadius: 9,
        background: 'var(--accent-warn-bg)',
        border: '1px solid var(--accent-warn-border)',
        fontSize: 12,
      }}
    >
      {comp.title && <div style={{ fontWeight: 700, marginBottom: 4 }}>{comp.title}</div>}
      {Object.entries(comp.fields).map(([k, v]) => (
        <div key={k} style={{ marginTop: 2 }}>
          <strong>{k}:</strong> {v}
        </div>
      ))}
    </div>
  );
}

function renderInlineTokens(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="mono"
          style={{
            fontSize: '0.9em',
            padding: '1px 4px',
            borderRadius: 4,
            background: 'rgba(15, 23, 42, 0.06)',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function FormattedMessageText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={i} style={{ height: 4 }} />;
        }
        if (trimmed.startsWith('### ')) {
          return (
            <div
              key={i}
              style={{
                fontSize: 12.5,
                fontWeight: 700,
                color: 'var(--ink-primary)',
                marginTop: i === 0 ? 0 : 6,
              }}
            >
              {renderInlineTokens(trimmed.slice(4))}
            </div>
          );
        }
        if (trimmed.startsWith('- ')) {
          return (
            <div key={i} style={{ paddingLeft: 10, display: 'flex', gap: 6 }}>
              <span>•</span>
              <span>{renderInlineTokens(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <div key={i}>{renderInlineTokens(trimmed)}</div>;
      })}
    </div>
  );
}

export function AgentAssistantPanel({
  manifest,
  network,
  validation,
  messages,
  isRunning,
  router,
  onRouterChange,
  onSendMessage,
}: AgentAssistantPanelProps) {
  const [activeTab, setActiveTab] = useState<'chat' | 'inspector' | 'router'>('chat');
  const [draftInput, setDraftInput] = useState('');
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, activeTab]);

  const sampleQueries = manifest?.networks[0]?.sample_queries ?? [];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draftInput.trim();
    if (!trimmed || isRunning) return;
    setDraftInput('');
    onSendMessage(trimmed);
  };

  return (
    <section className="panel-card">
      <div className="panel-head">
        <div className="panel-title">
          <Bot size={16} color="var(--accent-teal)" />
          Open Agentic Web Runtime
        </div>
        <div className="seg-tabs">
          <button
            type="button"
            className={`seg-tab ${activeTab === 'chat' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            Assistant
          </button>
          <button
            type="button"
            className={`seg-tab ${activeTab === 'inspector' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('inspector')}
          >
            Spec & Graph
          </button>
          <button
            type="button"
            className={`seg-tab ${activeTab === 'router' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('router')}
          >
            LLM Router
          </button>
        </div>
      </div>

      <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {activeTab === 'chat' && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {sampleQueries.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isRunning}
                  onClick={() => onSendMessage(q)}
                  className="btn"
                  style={{
                    padding: '5px 9px',
                    fontSize: 11,
                    textAlign: 'left',
                    fontWeight: 500,
                    background: 'var(--bg-subtle)',
                  }}
                >
                  {q.length > 58 ? `${q.slice(0, 56)}…` : q}
                </button>
              ))}
            </div>

            <div
              ref={chatScrollRef}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                maxHeight: 410,
                overflowY: 'auto',
                padding: 10,
                borderRadius: 10,
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    alignSelf: msg.role === 'user' ? 'flex-end' : 'stretch',
                    maxWidth: msg.role === 'user' ? '85%' : '100%',
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: msg.role === 'user' ? 'var(--ink-primary)' : '#ffffff',
                    color: msg.role === 'user' ? '#ffffff' : 'var(--ink-primary)',
                    border:
                      msg.role === 'user' ? 'none' : '1px solid var(--border-hairline)',
                    fontSize: 12.5,
                    lineHeight: 1.5,
                  }}
                >
                  {msg.engineLabel && (
                    <div
                      className="mono"
                      style={{
                        fontSize: 10.5,
                        color: 'var(--accent-teal)',
                        fontWeight: 700,
                        marginBottom: 4,
                      }}
                    >
                      {msg.engineLabel}
                    </div>
                  )}

                  <FormattedMessageText text={msg.text} />

                  {msg.components?.map((comp) => renderCruseComponent(comp))}

                  {msg.trace && msg.trace.length > 0 && (
                    <details style={{ marginTop: 8 }}>
                      <summary
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: 'var(--ink-muted)',
                          cursor: 'pointer',
                        }}
                      >
                        Multi-Agent Trace ({msg.trace.length} steps)
                      </summary>
                      <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {msg.trace.map((step) => (
                          <div
                            key={step.id}
                            className="mono"
                            style={{
                              fontSize: 10.5,
                              padding: '4px 7px',
                              borderRadius: 6,
                              background: 'var(--bg-subtle)',
                              border: '1px solid var(--border-hairline)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              gap: 8,
                            }}
                          >
                            <span>
                              <strong>{step.actor}</strong> → {step.target}: {step.summary}
                            </span>
                            <span style={{ color: step.status === 'denied' ? 'var(--accent-warn)' : 'var(--accent-teal)' }}>
                              {step.status} · {step.latencyMs}ms
                            </span>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8 }}>
              <input
                aria-label="Ask CareRelay agent"
                className="field-input"
                placeholder="Ask about symptoms, step-free slots, sliding fees, or NeighborCare Pharmacy..."
                value={draftInput}
                onChange={(e) => setDraftInput(e.target.value)}
              />
              <button type="submit" className="btn btn-teal" disabled={isRunning || !draftInput.trim()}>
                <Send size={13} />
                {isRunning ? 'Running…' : 'Send'}
              </button>
            </form>
          </>
        )}

        {activeTab === 'inspector' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {validation && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Activity size={14} color="var(--accent-teal)" />
                  Open Agentic Web MVP 0.3 Conformance
                </div>
                {validation.checks.map((chk) => (
                  <div
                    key={chk.label}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '7px 10px',
                      borderRadius: 8,
                      background: chk.passed ? 'var(--accent-teal-bg)' : 'var(--accent-warn-bg)',
                      border: `1px solid ${chk.passed ? 'var(--accent-teal-border)' : 'var(--accent-warn-border)'}`,
                      fontSize: 12,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      {chk.passed ? (
                        <CheckCircle2 size={14} color="var(--accent-teal)" />
                      ) : (
                        <ShieldAlert size={14} color="var(--accent-warn)" />
                      )}
                      {chk.label}
                    </span>
                    <span className="mono" style={{ fontSize: 11 }}>
                      {chk.detail}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                <FileCode2 size={14} />
                Published Artifacts (Static HTTPS Discoverable)
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                <a className="pill pill-teal" href="/agent-manifest.json" target="_blank" rel="noreferrer">
                  /agent-manifest.json
                </a>
                <a className="pill pill-teal" href="/carerelay_clinic.network.json" target="_blank" rel="noreferrer">
                  /carerelay_clinic.network.json
                </a>
                <a className="pill pill-peer" href="/peer-pharmacy/agent-manifest.json" target="_blank" rel="noreferrer">
                  /peer-pharmacy/agent-manifest.json
                </a>
                <a className="pill" href="/.well-known/nsdeploy-agent.json" target="_blank" rel="noreferrer">
                  /.well-known/nsdeploy-agent.json
                </a>
              </div>

              <pre
                className="mono"
                style={{
                  margin: 0,
                  padding: 10,
                  borderRadius: 9,
                  background: '#0f172a',
                  color: '#e2e8f0',
                  fontSize: 11,
                  maxHeight: 230,
                  overflow: 'auto',
                }}
              >
                {JSON.stringify({ manifest, network }, null, 2)}
              </pre>
            </div>
          </div>
        )}

        {activeTab === 'router' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 12, color: 'var(--ink-secondary)', lineHeight: 1.5, display: 'flex', gap: 6 }}>
              <Settings2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Per Open Agentic Web MVP Spec, choose either the built-in <strong>Grounded Local Engine</strong> (zero key required) or bring your own router key (<strong>Mozilla Otari</strong>, <strong>OpenRouter</strong>, or OpenAI-compatible). Keys stay in <code>sessionStorage</code> and are never sent to peer sites.
              </span>
            </div>

            <div>
              <label className="field-label" htmlFor="router-provider">Inference Mode</label>
              <select
                id="router-provider"
                className="field-input"
                value={router.provider}
                onChange={(e) => {
                  const p = e.target.value as LlmRouterConfig['provider'];
                  const defaults: Record<LlmRouterConfig['provider'], { baseUrl: string; model: string }> = {
                    grounded_local: { baseUrl: '', model: 'grounded-browser-runtime' },
                    otari: { baseUrl: 'https://api.otari.ai/api/v1', model: 'openai/gpt-4o-mini' },
                    openrouter: { baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
                    openai_compatible: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
                  };
                  onRouterChange({
                    ...router,
                    provider: p,
                    baseUrl: defaults[p].baseUrl,
                    model: defaults[p].model,
                  });
                }}
              >
                <option value="grounded_local">Grounded Browser Runtime (Zero-Key Default)</option>
                <option value="otari">Mozilla Otari Router (BYOK)</option>
                <option value="openrouter">OpenRouter (BYOK)</option>
                <option value="openai_compatible">Custom OpenAI-Compatible Endpoint (BYOK)</option>
              </select>
            </div>

            {router.provider !== 'grounded_local' && (
              <>
                <div>
                  <label className="field-label" htmlFor="router-url">Router Base URL</label>
                  <input
                    id="router-url"
                    className="field-input mono"
                    value={router.baseUrl}
                    onChange={(e) => onRouterChange({ ...router, baseUrl: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="router-model">Model</label>
                  <input
                    id="router-model"
                    className="field-input mono"
                    value={router.model}
                    onChange={(e) => onRouterChange({ ...router, model: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="router-key">API Key (Session Only)</label>
                  <input
                    id="router-key"
                    type="password"
                    className="field-input mono"
                    placeholder="sk-..."
                    value={router.apiKey}
                    onChange={(e) => onRouterChange({ ...router, apiKey: e.target.value })}
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
