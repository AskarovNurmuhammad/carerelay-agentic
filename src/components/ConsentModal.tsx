import { Globe, ShieldCheck } from 'lucide-react';
import type { ConsentPrompt } from '../types/agentic';

type ConsentModalProps = {
  prompt: ConsentPrompt;
};

export function ConsentModal({ prompt }: ConsentModalProps) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={prompt.title}>
      <div className="modal-card">
        <div className="panel-head">
          <div className="panel-title">
            {prompt.kind === 'peer_network' ? (
              <Globe size={16} color="var(--accent-peer)" />
            ) : (
              <ShieldCheck size={16} color="var(--accent-teal)" />
            )}
            {prompt.title}
          </div>
          <span className={`pill ${prompt.kind === 'peer_network' ? 'pill-peer' : 'pill-teal'}`}>
            {prompt.kind === 'peer_network' ? 'Peer Trust Boundary' : 'Write Action Gate'}
          </span>
        </div>

        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5 }}>
          {prompt.kind === 'peer_network' ? (
            <>
              <div>
                <strong>Peer Site Origin:</strong> <code className="mono">{prompt.origin}</code>
              </div>
              <div>
                <strong>Target Network:</strong> <code className="mono">{prompt.networkName}</code>
              </div>
              <div style={{ color: 'var(--ink-secondary)' }}>{prompt.purpose}</div>
              <div>
                <div className="field-label">Anonymized Request Preview (max 140 chars)</div>
                <div
                  className="mono"
                  style={{
                    padding: 8,
                    borderRadius: 8,
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-hairline)',
                    fontSize: 11.5,
                  }}
                >
                  {prompt.truncatedRequest}
                </div>
              </div>
              <div
                style={{
                  padding: 8,
                  borderRadius: 8,
                  background: 'var(--accent-teal-bg)',
                  border: '1px solid var(--accent-teal-border)',
                  color: 'var(--accent-teal)',
                  fontSize: 11.5,
                }}
              >
                {prompt.privacyNote}
              </div>
            </>
          ) : (
            <>
              <div>
                <strong>Destination:</strong> {prompt.destination}
              </div>
              <div>
                <strong>Site Action:</strong> <code className="mono">{prompt.actionName}</code>
              </div>
              <div>
                <div className="field-label">Validated Arguments</div>
                <pre
                  className="mono"
                  style={{
                    margin: 0,
                    padding: 8,
                    borderRadius: 8,
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-hairline)',
                    fontSize: 11.5,
                    overflowX: 'auto',
                  }}
                >
                  {JSON.stringify(prompt.args, null, 2)}
                </pre>
              </div>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
            <button type="button" className="btn" onClick={() => prompt.resolve(false)}>
              Decline
            </button>
            <button
              type="button"
              className={`btn ${prompt.kind === 'peer_network' ? 'btn-peer' : 'btn-teal'}`}
              onClick={() => prompt.resolve(true)}
            >
              {prompt.kind === 'peer_network' ? 'Allow Peer Network' : 'Approve & Execute'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
