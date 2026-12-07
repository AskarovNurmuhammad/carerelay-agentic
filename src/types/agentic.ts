export type AgentNetworkRef = {
  name: string;
  front_man: string;
  hocon: string;
  description: string;
  tags?: string[];
  sample_queries?: string[];
};

export type AgentManifest = {
  brand: string;
  networks: AgentNetworkRef[];
  llm_router?: {
    base_url: string;
    mock?: boolean;
    byok_router?: string;
  };
  allowed_peers?: string[];
  peer_policy?: {
    mode: 'closed' | 'consent-required' | 'open';
    deny_origins?: string[];
    note?: string;
  };
  theme?: {
    primary?: string;
  };
  linking?: {
    protocol: string;
    exports?: Array<{
      network: string;
      front_man: string;
      aliases?: string[];
      url: string;
    }>;
    imports?: Array<{
      alias: string;
      url: string;
    }>;
  };
  actions?: {
    version: number;
    agentTools: string[];
  };
};

export type AgentToolNode = {
  name: string;
  function: {
    description: string;
    parameters?: Record<string, unknown>;
  };
  instructions?: string;
  tools?: Array<string | { url: string; tools?: string[] }>;
};

export type AgentNetworkDefinition = {
  metadata?: {
    description?: string;
    sample_queries?: string[];
  };
  llm_config?: {
    model_name?: string;
  };
  max_steps?: number;
  link_labels?: Record<string, string>;
  commondefs?: {
    replacement_strings?: Record<string, string>;
  };
  tools: AgentToolNode[];
};

export type ValidationReport = {
  valid: boolean;
  networkName: string;
  frontMan: string;
  agentCount: number;
  peerCount: number;
  errors: string[];
  checks: Array<{
    label: string;
    passed: boolean;
    detail: string;
  }>;
};

export type ClinicSlot = {
  id: string;
  department: 'Family Medicine' | 'Pediatrics' | 'Urgent Triage' | 'Dental & Vision';
  clinician: string;
  time: string;
  dateLabel: string;
  room: string;
  stepFree: boolean;
  languages: string[];
  seatsLeft: number;
  baseCopayUsd: number;
};

export type BookingRecord = {
  code: string;
  slotId: string;
  department: string;
  clinician: string;
  time: string;
  patientName: string;
  patientEmail: string;
  reason: string;
  estimatedCopayUsd: number;
  status: 'confirmed' | 'cancelled';
  createdAt: string;
};

export type IntakeDraft = {
  slotId: string;
  patientName: string;
  patientEmail: string;
  householdSize: number;
  annualIncomeUsd: number;
  reason: string;
};

export type PharmacyItem = {
  id: string;
  medication: string;
  strength: string;
  genericCopayUsd: number;
  inStockCount: number;
  pickupWindow: string;
  stepFreeDesk: boolean;
  transitNote: string;
};

export type ClinicPortalState = {
  slots: ClinicSlot[];
  bookings: BookingRecord[];
  intakeDraft: IntakeDraft;
  pharmacyInventory: PharmacyItem[];
  lastSlidingEstimate: {
    tierLabel: string;
    copayUsd: number;
    discountPct: number;
  } | null;
};

export type TraceStep = {
  id: string;
  actor: string;
  target: string;
  kind: 'manifest' | 'delegation' | 'site_action' | 'peer_consent' | 'peer_call' | 'write_confirm' | 'llm' | 'response';
  status: 'ok' | 'pending' | 'denied' | 'error';
  summary: string;
  latencyMs: number;
};

export type CruseComponent =
  | {
      id: string;
      kind: 'table';
      title?: string;
      columns: string[];
      rows: Array<Array<string | number | boolean>>;
    }
  | {
      id: string;
      kind: 'info';
      title?: string;
      fields: Record<string, string>;
    };

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  engineLabel?: string;
  components?: CruseComponent[];
  trace?: TraceStep[];
};

export type ConsentPrompt =
  | {
      id: string;
      kind: 'peer_network';
      title: string;
      origin: string;
      networkName: string;
      purpose: string;
      truncatedRequest: string;
      privacyNote: string;
      resolve: (approved: boolean) => void;
    }
  | {
      id: string;
      kind: 'write_action';
      title: string;
      actionName: string;
      destination: string;
      args: Record<string, unknown>;
      resolve: (approved: boolean) => void;
    };

export type ConsentPromptInput = ConsentPrompt extends infer U
  ? U extends ConsentPrompt
    ? Omit<U, 'id' | 'resolve'>
    : never
  : never;

export type LlmRouterConfig = {
  provider: 'grounded_local' | 'openrouter' | 'otari' | 'openai_compatible';
  baseUrl: string;
  model: string;
  apiKey: string;
};
