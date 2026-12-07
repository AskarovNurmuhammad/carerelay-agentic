import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AgentManifest, AgentNetworkDefinition } from '../../types/agentic';
import { validateAgenticNetwork } from '../networkValidator';
import {
  applyWriteAction,
  calculateSlidingScaleFee,
  CLINIC_SITE_ACTIONS,
  evaluateTriage,
  INITIAL_PORTAL_STATE,
} from '../siteActions';

const ROOT = path.resolve(__dirname, '..', '..', '..');

describe('Open Agentic Web conformance & clinic actions', () => {
  it('validates published primary CareRelay manifest and network JSON', () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'public', 'agent-manifest.json'), 'utf8')
    ) as AgentManifest;
    const network = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'public', 'carerelay_clinic.network.json'), 'utf8')
    ) as AgentNetworkDefinition;

    const report = validateAgenticNetwork(
      manifest,
      network,
      CLINIC_SITE_ACTIONS.map((a) => a.name)
    );

    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.agentCount).toBe(3);
    expect(report.peerCount).toBe(1);
  });

  it('validates published NeighborCare Pharmacy peer manifest and network JSON', () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'public', 'peer-pharmacy', 'agent-manifest.json'), 'utf8')
    ) as AgentManifest;
    const network = JSON.parse(
      fs.readFileSync(
        path.join(ROOT, 'public', 'peer-pharmacy', 'neighbor_pharmacy.network.json'),
        'utf8'
      )
    ) as AgentNetworkDefinition;

    const report = validateAgenticNetwork(manifest, network, [
      'check_medication_stock',
      'get_pharmacy_access',
    ]);

    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);
  });

  it('rejects circular agent delegation and unapproved peer origins', () => {
    const manifest: AgentManifest = {
      brand: 'Test',
      networks: [{ name: 'net', front_man: 'a', hocon: './n.json', description: 'test' }],
      allowed_peers: ['/peer-ok'],
    };
    const network: AgentNetworkDefinition = {
      max_steps: 5,
      tools: [
        { name: 'a', function: { description: 'A' }, tools: ['b', 'https://evil.example/net'] },
        { name: 'b', function: { description: 'B' }, tools: ['a'] },
      ],
    };

    const report = validateAgenticNetwork(manifest, network, []);
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes('cycle'))).toBe(true);
    expect(report.errors.some((e) => e.includes('allowed_peers'))).toBe(true);
  });

  it('computes sliding-scale fees, triage urgency, and booking state transitions', () => {
    const tierA = calculateSlidingScaleFee(3, 32000, 35);
    expect(tierA.copayUsd).toBe(5);
    expect(tierA.discountPct).toBe(85);

    const tierB = calculateSlidingScaleFee(3, 38000, 35);
    expect(tierB.copayUsd).toBe(12);
    expect(tierB.discountPct).toBe(65);

    expect(evaluateTriage('severe chest pain and shortness of breath').tier).toBe('emergency_911');
    expect(evaluateTriage('mild fever and earache').tier).toBe('same_day_urgent_triage');

    let state = structuredClone(INITIAL_PORTAL_STATE);
    const setState = (updater: (prev: typeof state) => typeof state) => {
      state = updater(state);
    };

    const initialSeats = state.slots[0]!.seatsLeft;
    const booked = applyWriteAction(
      'book_appointment',
      {
        slotId: state.slots[0]!.id,
        patientName: 'Maya Patel',
        patientEmail: 'maya@example.org',
        reason: 'Earache',
      },
      state,
      setState
    );

    expect(booked.ok).toBe(true);
    expect(state.slots[0]!.seatsLeft).toBe(initialSeats - 1);

    const cancelled = applyWriteAction(
      'cancel_appointment',
      { code: booked.booking!.code },
      state,
      setState
    );
    expect(cancelled.ok).toBe(true);
    expect(state.slots[0]!.seatsLeft).toBe(initialSeats);
  });
});
