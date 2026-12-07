import { useState, type FormEvent } from 'react';
import {
  Accessibility,
  Building2,
  CalendarCheck,
  Calculator,
  Pill,
  Stethoscope,
  XCircle,
} from 'lucide-react';
import { calculateSlidingScaleFee } from '../runtime/siteActions';
import type { ClinicPortalState } from '../types/agentic';

type ClinicPortalProps = {
  state: ClinicPortalState;
  onUpdateDraft: (patch: Partial<ClinicPortalState['intakeDraft']>) => void;
  onRequestBook: () => void;
  onRequestCancel: (code: string) => void;
  onQuickAskAgent: (query: string) => void;
};

export function ClinicPortal({
  state,
  onUpdateDraft,
  onRequestBook,
  onRequestCancel,
  onQuickAskAgent,
}: ClinicPortalProps) {
  const [tab, setTab] = useState<'slots' | 'intake' | 'pharmacy'>('slots');

  const selectedSlot =
    state.slots.find((s) => s.id === state.intakeDraft.slotId) ?? state.slots[0];

  const liveEstimate = calculateSlidingScaleFee(
    state.intakeDraft.householdSize,
    state.intakeDraft.annualIncomeUsd,
    selectedSlot?.baseCopayUsd ?? 35
  );

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onRequestBook();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <section className="panel-card">
        <div className="panel-head">
          <div className="panel-title">
            <Stethoscope size={16} color="var(--accent-teal)" />
            CareRelay Community Clinic Portal
          </div>
          <div className="seg-tabs">
            <button
              type="button"
              className={`seg-tab ${tab === 'slots' ? 'is-active' : ''}`}
              onClick={() => setTab('slots')}
            >
              Open Slots ({state.slots.reduce((acc, s) => acc + s.seatsLeft, 0)})
            </button>
            <button
              type="button"
              className={`seg-tab ${tab === 'intake' ? 'is-active' : ''}`}
              onClick={() => setTab('intake')}
            >
              Intake & Fee
            </button>
            <button
              type="button"
              className={`seg-tab ${tab === 'pharmacy' ? 'is-active' : ''}`}
              onClick={() => setTab('pharmacy')}
            >
              Peer Pharmacy
            </button>
          </div>
        </div>

        <div className="panel-body">
          {tab === 'slots' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                Same-day appointments with step-free access and multilingual clinicians. Select any
                slot to pre-fill intake or ask the CareRelay agent to triage first.
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
                {state.slots.map((slot) => {
                  const isSelected = slot.id === state.intakeDraft.slotId;
                  return (
                    <div
                      key={slot.id}
                      style={{
                        padding: 12,
                        borderRadius: 11,
                        border: isSelected
                          ? '1.5px solid var(--accent-teal)'
                          : '1px solid var(--border-hairline)',
                        background: isSelected ? 'var(--accent-teal-bg)' : 'var(--bg-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 13, fontWeight: 700 }}>{slot.department}</span>
                        <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-teal)' }}>
                          {slot.time}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                        {slot.clinician} · {slot.room}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {slot.stepFree && (
                          <span className="pill pill-teal" style={{ fontSize: 10.5, padding: '2px 7px' }}>
                            <Accessibility size={11} />
                            Step-Free
                          </span>
                        )}
                        <span className="pill" style={{ fontSize: 10.5, padding: '2px 7px' }}>
                          {slot.languages.join(', ')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                        <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          {slot.seatsLeft} seats · Base ${slot.baseCopayUsd}
                        </span>
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '4px 9px', fontSize: 11.5 }}
                          disabled={slot.seatsLeft <= 0}
                          onClick={() => {
                            onUpdateDraft({ slotId: slot.id });
                            setTab('intake');
                          }}
                        >
                          Select Slot
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'intake' && (
            <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--accent-teal-bg)',
                  border: '1px solid var(--accent-teal-border)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-teal)', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Calculator size={13} />
                    Sliding-Scale Fee Estimator ({liveEstimate.tierLabel})
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                    Qualified co-pay for {selectedSlot?.department}: <strong>${liveEstimate.copayUsd}</strong> ({liveEstimate.discountPct}% discount)
                  </div>
                </div>
                <span className="mono" style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-teal)' }}>
                  ${liveEstimate.copayUsd}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="field-label" htmlFor="intake-slot">Appointment Slot</label>
                  <select
                    id="intake-slot"
                    className="field-input"
                    value={state.intakeDraft.slotId}
                    onChange={(e) => onUpdateDraft({ slotId: e.target.value })}
                  >
                    {state.slots.map((s) => (
                      <option key={s.id} value={s.id} disabled={s.seatsLeft <= 0}>
                        {s.time} — {s.department} ({s.seatsLeft} left)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="field-label" htmlFor="intake-name">Patient Full Name</label>
                  <input
                    id="intake-name"
                    className="field-input"
                    placeholder="Maya Patel"
                    value={state.intakeDraft.patientName}
                    onChange={(e) => onUpdateDraft({ patientName: e.target.value })}
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="intake-email">Contact Email</label>
                  <input
                    id="intake-email"
                    type="email"
                    className="field-input"
                    placeholder="maya.patel@example.org"
                    value={state.intakeDraft.patientEmail}
                    onChange={(e) => onUpdateDraft({ patientEmail: e.target.value })}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label className="field-label" htmlFor="intake-household">Household Size</label>
                    <input
                      id="intake-household"
                      type="number"
                      min={1}
                      max={10}
                      className="field-input"
                      value={state.intakeDraft.householdSize}
                      onChange={(e) =>
                        onUpdateDraft({ householdSize: Math.max(1, Number(e.target.value) || 1) })
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="intake-income">Annual Income ($)</label>
                    <input
                      id="intake-income"
                      type="number"
                      min={0}
                      step={1000}
                      className="field-input"
                      value={state.intakeDraft.annualIncomeUsd}
                      onChange={(e) =>
                        onUpdateDraft({ annualIncomeUsd: Math.max(0, Number(e.target.value) || 0) })
                      }
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="intake-reason">Visit Reason / Symptoms</label>
                <input
                  id="intake-reason"
                  className="field-input"
                  placeholder="Mild fever and earache since yesterday"
                  value={state.intakeDraft.reason}
                  onChange={(e) => onUpdateDraft({ reason: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-teal">
                  <CalendarCheck size={14} />
                  Book Appointment (Requires Consent)
                </button>
              </div>
            </form>
          )}

          {tab === 'pharmacy' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  padding: 10,
                  borderRadius: 10,
                  background: 'var(--accent-peer-bg)',
                  border: '1px solid var(--accent-peer-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 12, color: 'var(--accent-peer)' }}>
                  <strong>Peer Agent Site:</strong> <code>/peer-pharmacy/agent-manifest.json</code>
                  <div style={{ color: 'var(--ink-secondary)', marginTop: 2 }}>
                    CareRelay discovers NeighborCare Pharmacy dynamically via Open Agentic Web linking.
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-peer"
                  style={{ whiteSpace: 'nowrap' }}
                  onClick={() =>
                    onQuickAskAgent(
                      'Check if NeighborCare Pharmacy has Amoxicillin 500mg or Sumatriptan in stock for evening pickup.'
                    )
                  }
                >
                  <Pill size={13} />
                  Query Peer Agent
                </button>
              </div>

              <table className="data-table">
                <thead>
                  <tr>
                    <th>Medication</th>
                    <th>Generic Co-pay</th>
                    <th>Stock</th>
                    <th>Pickup & Transit</th>
                  </tr>
                </thead>
                <tbody>
                  {state.pharmacyInventory.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.medication}</strong>{' '}
                        <span style={{ color: 'var(--ink-muted)' }}>{item.strength}</span>
                      </td>
                      <td className="mono">${item.genericCopayUsd}</td>
                      <td>{item.inStockCount} units</td>
                      <td style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                        {item.pickupWindow} · {item.transitNote}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className="panel-card">
        <div className="panel-head">
          <div className="panel-title">
            <Building2 size={15} />
            Confirmed & Recent Bookings ({state.bookings.length})
          </div>
        </div>
        <div className="panel-body" style={{ padding: 0 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Department & Time</th>
                <th>Patient</th>
                <th>Co-pay</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {state.bookings.map((b) => (
                <tr key={b.code}>
                  <td className="mono" style={{ fontWeight: 700 }}>
                    {b.code}
                  </td>
                  <td>
                    <div>{b.department}</div>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                      {b.time} · {b.clinician}
                    </div>
                  </td>
                  <td>{b.patientName}</td>
                  <td className="mono">${b.estimatedCopayUsd}</td>
                  <td>
                    <span
                      className={`pill ${
                        b.status === 'confirmed' ? 'pill-teal' : 'pill-warn'
                      }`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td>
                    {b.status === 'confirmed' && (
                      <button
                        type="button"
                        className="btn"
                        style={{ padding: '4px 8px', fontSize: 11 }}
                        onClick={() => onRequestCancel(b.code)}
                      >
                        <XCircle size={12} />
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
