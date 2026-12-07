import type {
  BookingRecord,
  ClinicPortalState,
  ClinicSlot,
  PharmacyItem,
} from '../types/agentic';

export const INITIAL_CLINIC_SLOTS: ClinicSlot[] = [
  {
    id: 'SLOT-FM-1430',
    department: 'Family Medicine',
    clinician: 'Dr. Leyla Karimova',
    time: '14:30',
    dateLabel: 'Today',
    room: 'Suite 102 (Ground Floor)',
    stepFree: true,
    languages: ['English', 'Uzbek', 'Russian'],
    seatsLeft: 2,
    baseCopayUsd: 35,
  },
  {
    id: 'SLOT-UT-1515',
    department: 'Urgent Triage',
    clinician: 'NP Mateo Alvarez',
    time: '15:15',
    dateLabel: 'Today',
    room: 'Care Pod A (Ground Floor)',
    stepFree: true,
    languages: ['English', 'Spanish'],
    seatsLeft: 3,
    baseCopayUsd: 40,
  },
  {
    id: 'SLOT-PD-1600',
    department: 'Pediatrics',
    clinician: 'Dr. Priya Nair',
    time: '16:00',
    dateLabel: 'Today',
    room: 'Suite 108 (Ground Floor)',
    stepFree: true,
    languages: ['English', 'Hindi', 'Spanish'],
    seatsLeft: 1,
    baseCopayUsd: 30,
  },
  {
    id: 'SLOT-DV-1730',
    department: 'Dental & Vision',
    clinician: 'Dr. Hannah Brooks',
    time: '17:30',
    dateLabel: 'Today',
    room: 'Suite 204 (Elevator)',
    stepFree: false,
    languages: ['English'],
    seatsLeft: 4,
    baseCopayUsd: 45,
  },
];

export const INITIAL_PHARMACY_INVENTORY: PharmacyItem[] = [
  {
    id: 'RX-AMOX',
    medication: 'Amoxicillin',
    strength: '500mg (21 caps)',
    genericCopayUsd: 8,
    inStockCount: 14,
    pickupWindow: 'Open until 21:00 today',
    stepFreeDesk: true,
    transitNote: 'Bus Route 14 stops 40m from West Entrance',
  },
  {
    id: 'RX-SUMA',
    medication: 'Sumatriptan',
    strength: '50mg (9 tabs)',
    genericCopayUsd: 14,
    inStockCount: 6,
    pickupWindow: 'Open until 21:00 today',
    stepFreeDesk: true,
    transitNote: 'Bus Route 14 stops 40m from West Entrance',
  },
  {
    id: 'RX-ALBU',
    medication: 'Albuterol HFA Inhaler',
    strength: '90mcg',
    genericCopayUsd: 18,
    inStockCount: 9,
    pickupWindow: 'Open until 21:00 today',
    stepFreeDesk: true,
    transitNote: 'Bus Route 14 stops 40m from West Entrance',
  },
];

export const INITIAL_PORTAL_STATE: ClinicPortalState = {
  slots: INITIAL_CLINIC_SLOTS,
  bookings: [
    {
      code: 'CR-4821',
      slotId: 'SLOT-FM-1430',
      department: 'Family Medicine',
      clinician: 'Dr. Leyla Karimova',
      time: '14:30',
      patientName: 'Sample Visitor',
      patientEmail: 'visitor@example.org',
      reason: 'Annual wellness follow-up',
      estimatedCopayUsd: 15,
      status: 'confirmed',
      createdAt: '2026-12-07T09:00:00Z',
    },
  ],
  intakeDraft: {
    slotId: 'SLOT-FM-1430',
    patientName: '',
    patientEmail: '',
    householdSize: 3,
    annualIncomeUsd: 32000,
    reason: '',
  },
  pharmacyInventory: INITIAL_PHARMACY_INVENTORY,
  lastSlidingEstimate: null,
};

export const TRIAGE_PROTOCOLS = {
  redFlags: [
    'Chest pain or pressure',
    'Severe difficulty breathing',
    'Sudden vision loss, facial droop, or slurred speech',
    'Uncontrolled bleeding or high fever above 39.5°C (103°F)',
  ],
  tiers: [
    {
      level: 'emergency_911',
      guidance: 'Immediate emergency department / call 911 — do not wait for a clinic slot.',
    },
    {
      level: 'same_day_urgent_triage',
      guidance: 'Book a same-day Urgent Triage or Family Medicine slot within 24 hours.',
    },
    {
      level: 'routine_care',
      guidance: 'Schedule standard Family Medicine, Pediatrics, or Dental & Vision visit.',
    },
  ],
};

export function calculateSlidingScaleFee(
  householdSize: number,
  annualIncomeUsd: number,
  baseCopayUsd = 35
): { tierLabel: string; copayUsd: number; discountPct: number } {
  const safeSize = Math.max(1, Math.min(10, Math.round(householdSize)));
  const fplBase = 15650 + (safeSize - 1) * 5500;
  const ratio = annualIncomeUsd / fplBase;

  if (ratio <= 1.25) {
    return { tierLabel: 'Tier A (<=125% FPL)', copayUsd: 5, discountPct: 85 };
  }
  if (ratio <= 1.75) {
    return {
      tierLabel: 'Tier B (126%-175% FPL)',
      copayUsd: Math.max(10, Math.round(baseCopayUsd * 0.35)),
      discountPct: 65,
    };
  }
  if (ratio <= 2.5) {
    return {
      tierLabel: 'Tier C (176%-250% FPL)',
      copayUsd: Math.max(15, Math.round(baseCopayUsd * 0.55)),
      discountPct: 45,
    };
  }
  return {
    tierLabel: 'Standard Sliding Cap',
    copayUsd: baseCopayUsd,
    discountPct: 0,
  };
}

export type SiteActionDescriptor = {
  name: string;
  effect: 'read' | 'ui_prefill' | 'write';
  description: string;
  parameters: Record<string, unknown>;
};

export const CLINIC_SITE_ACTIONS: SiteActionDescriptor[] = [
  {
    name: 'get_clinic_state',
    effect: 'read',
    description: 'Returns current appointment slots, existing bookings, and sliding-scale intake draft.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'get_triage_protocols',
    effect: 'read',
    description: 'Returns red-flag emergency criteria and clinic triage tiers.',
    parameters: {
      type: 'object',
      properties: {
        symptoms: { type: 'string', description: 'Symptom keywords to classify.' },
      },
    },
  },
  {
    name: 'search_slots',
    effect: 'read',
    description: 'Searches open clinic appointment slots by department, step-free access, or spoken language.',
    parameters: {
      type: 'object',
      properties: {
        department: { type: 'string' },
        stepFreeOnly: { type: 'boolean' },
        language: { type: 'string' },
      },
    },
  },
  {
    name: 'estimate_sliding_fee',
    effect: 'read',
    description: 'Computes exact sliding-scale co-pay tier from household size and annual income.',
    parameters: {
      type: 'object',
      properties: {
        householdSize: { type: 'number' },
        annualIncomeUsd: { type: 'number' },
        slotId: { type: 'string' },
      },
      required: ['householdSize', 'annualIncomeUsd'],
    },
  },
  {
    name: 'pre_fill_intake',
    effect: 'ui_prefill',
    description: 'Populates the on-page Patient Intake Form without submitting a booking.',
    parameters: {
      type: 'object',
      properties: {
        slotId: { type: 'string' },
        patientName: { type: 'string' },
        patientEmail: { type: 'string' },
        reason: { type: 'string' },
      },
    },
  },
  {
    name: 'book_appointment',
    effect: 'write',
    description: 'Books an appointment slot after explicit user confirmation.',
    parameters: {
      type: 'object',
      properties: {
        slotId: { type: 'string' },
        patientName: { type: 'string' },
        patientEmail: { type: 'string' },
        reason: { type: 'string' },
      },
      required: ['slotId', 'patientName', 'patientEmail'],
    },
  },
  {
    name: 'cancel_appointment',
    effect: 'write',
    description: 'Cancels an existing booking by confirmation code after user approval.',
    parameters: {
      type: 'object',
      properties: {
        code: { type: 'string' },
      },
      required: ['code'],
    },
  },
];

export function evaluateTriage(symptomsText: string) {
  const lower = symptomsText.toLowerCase();
  const matchedRedFlags = [
    /chest pain|tightness|heart/i,
    /shortness of breath|can't breathe|difficulty breathing/i,
    /vision loss|slurred speech|stroke|fainting/i,
    /103|39\.5|uncontrolled bleeding/i,
  ].some((re) => re.test(lower));

  if (matchedRedFlags) {
    return {
      tier: 'emergency_911',
      recommendation: TRIAGE_PROTOCOLS.tiers[0]!.guidance,
      redFlags: TRIAGE_PROTOCOLS.redFlags,
    };
  }

  const urgentCues = /fever|earache|migraine|infection|sprain|rash|cough|pain/i.test(lower);
  if (urgentCues) {
    return {
      tier: 'same_day_urgent_triage',
      recommendation: TRIAGE_PROTOCOLS.tiers[1]!.guidance,
      redFlags: TRIAGE_PROTOCOLS.redFlags,
    };
  }

  return {
    tier: 'routine_care',
    recommendation: TRIAGE_PROTOCOLS.tiers[2]!.guidance,
    redFlags: TRIAGE_PROTOCOLS.redFlags,
  };
}

export function createBookingCode(): string {
  const num = 1000 + Math.floor(Math.random() * 8999);
  return `CR-${num}`;
}

export function executeReadOrPrefillAction(
  name: string,
  args: Record<string, unknown>,
  state: ClinicPortalState,
  setState: (updater: (prev: ClinicPortalState) => ClinicPortalState) => void
): unknown {
  if (name === 'get_clinic_state') {
    return {
      slots: state.slots,
      bookings: state.bookings,
      intakeDraft: state.intakeDraft,
    };
  }

  if (name === 'get_triage_protocols') {
    return evaluateTriage(String(args.symptoms ?? ''));
  }

  if (name === 'search_slots') {
    const dept = String(args.department ?? '').trim().toLowerCase();
    const lang = String(args.language ?? '').trim().toLowerCase();
    const stepFreeOnly = Boolean(args.stepFreeOnly);

    const matched = state.slots.filter((s) => {
      if (s.seatsLeft <= 0) return false;
      if (stepFreeOnly && !s.stepFree) return false;
      if (dept && !s.department.toLowerCase().includes(dept)) return false;
      if (lang && !s.languages.some((l) => l.toLowerCase().includes(lang))) return false;
      return true;
    });
    return { count: matched.length, slots: matched };
  }

  if (name === 'estimate_sliding_fee') {
    const size = Number(args.householdSize ?? state.intakeDraft.householdSize ?? 1);
    const income = Number(args.annualIncomeUsd ?? state.intakeDraft.annualIncomeUsd ?? 35000);
    const slot = state.slots.find((s) => s.id === args.slotId);
    const estimate = calculateSlidingScaleFee(size, income, slot?.baseCopayUsd ?? 35);
    setState((prev) => ({
      ...prev,
      intakeDraft: {
        ...prev.intakeDraft,
        householdSize: size,
        annualIncomeUsd: income,
      },
      lastSlidingEstimate: estimate,
    }));
    return estimate;
  }

  if (name === 'pre_fill_intake') {
    const slotId = String(args.slotId ?? state.intakeDraft.slotId);
    const patientName = String(args.patientName ?? state.intakeDraft.patientName);
    const patientEmail = String(args.patientEmail ?? state.intakeDraft.patientEmail);
    const reason = String(args.reason ?? state.intakeDraft.reason);

    setState((prev) => ({
      ...prev,
      intakeDraft: {
        ...prev.intakeDraft,
        slotId,
        patientName,
        patientEmail,
        reason,
      },
    }));
    return { ok: true, prefilled: { slotId, patientName, patientEmail, reason } };
  }

  if (name === 'check_medication_stock') {
    const query = String(args.medication ?? '').toLowerCase();
    const hits = state.pharmacyInventory.filter(
      (item) =>
        !query ||
        item.medication.toLowerCase().includes(query) ||
        query.includes(item.medication.toLowerCase())
    );
    return {
      pharmacy: 'NeighborCare Pharmacy & Transit',
      matches: hits.length > 0 ? hits : state.pharmacyInventory,
    };
  }

  if (name === 'get_pharmacy_access') {
    return {
      pharmacy: 'NeighborCare Pharmacy & Transit',
      stepFreeDesk: true,
      eveningHours: 'Open daily until 21:00',
      transit: 'Bus Route 14 stops 40m from West Entrance',
    };
  }

  return { ok: false, reason: `Unknown action: ${name}` };
}

export function applyWriteAction(
  name: string,
  args: Record<string, unknown>,
  state: ClinicPortalState,
  setState: (updater: (prev: ClinicPortalState) => ClinicPortalState) => void
): { ok: boolean; reason?: string; booking?: BookingRecord } {
  if (name === 'book_appointment') {
    const slotId = String(args.slotId ?? state.intakeDraft.slotId);
    const patientName = String(args.patientName ?? '').trim();
    const patientEmail = String(args.patientEmail ?? '').trim();
    const reason = String(args.reason ?? 'General visit').trim();

    if (!patientName || !patientEmail) {
      return { ok: false, reason: 'Patient name and email are required to confirm a booking.' };
    }

    const slot = state.slots.find((s) => s.id === slotId);
    if (!slot || slot.seatsLeft <= 0) {
      return { ok: false, reason: `Slot ${slotId} has no remaining openings.` };
    }

    const est = calculateSlidingScaleFee(
      state.intakeDraft.householdSize,
      state.intakeDraft.annualIncomeUsd,
      slot.baseCopayUsd
    );

    const booking: BookingRecord = {
      code: createBookingCode(),
      slotId: slot.id,
      department: slot.department,
      clinician: slot.clinician,
      time: slot.time,
      patientName,
      patientEmail,
      reason,
      estimatedCopayUsd: est.copayUsd,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) =>
        s.id === slot.id ? { ...s, seatsLeft: Math.max(0, s.seatsLeft - 1) } : s
      ),
      bookings: [booking, ...prev.bookings],
      intakeDraft: {
        ...prev.intakeDraft,
        slotId: slot.id,
        patientName,
        patientEmail,
        reason,
      },
    }));

    return { ok: true, booking };
  }

  if (name === 'cancel_appointment') {
    const code = String(args.code ?? '').trim().toUpperCase();
    const target = state.bookings.find((b) => b.code.toUpperCase() === code && b.status === 'confirmed');
    if (!target) {
      return { ok: false, reason: `Active booking ${code} was not found.` };
    }

    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) =>
        s.id === target.slotId ? { ...s, seatsLeft: s.seatsLeft + 1 } : s
      ),
      bookings: prev.bookings.map((b) =>
        b.code === target.code ? { ...b, status: 'cancelled' } : b
      ),
    }));

    return { ok: true, booking: { ...target, status: 'cancelled' } };
  }

  return { ok: false, reason: `Unsupported write action: ${name}` };
}
