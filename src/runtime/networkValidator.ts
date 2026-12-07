import type {
  AgentManifest,
  AgentNetworkDefinition,
  ValidationReport,
} from '../types/agentic';

/**
 * Validates an Open Agentic Web manifest and resolved Neuro SAN network definition
 * per MVP Spec 0.3 (§3.1 Parse and validate) before any model or peer execution.
 */
export function validateAgenticNetwork(
  manifest: AgentManifest,
  network: AgentNetworkDefinition,
  registeredActionNames: string[]
): ValidationReport {
  const errors: string[] = [];
  const netEntry = manifest.networks?.[0];
  const networkName = netEntry?.name ?? 'unknown';
  const frontMan = netEntry?.front_man ?? '';

  if (!manifest.brand || !netEntry) {
    errors.push('Manifest missing brand or network entries.');
  }

  const tools = Array.isArray(network.tools) ? network.tools : [];
  const nodeMap = new Map<string, (typeof tools)[number]>();
  const duplicateNames: string[] = [];

  for (const node of tools) {
    if (nodeMap.has(node.name)) {
      duplicateNames.push(node.name);
    } else {
      nodeMap.set(node.name, node);
    }
  }

  if (duplicateNames.length > 0) {
    errors.push(`Duplicate agent/tool definitions: ${duplicateNames.join(', ')}`);
  }

  const hasFrontMan = Boolean(frontMan && nodeMap.has(frontMan));
  if (!hasFrontMan) {
    errors.push(`Front agent "${frontMan}" not found in network tools.`);
  }

  const actionSet = new Set(registeredActionNames);
  const allowedPeers = new Set(manifest.allowed_peers ?? []);
  const discoveredPeers: string[] = [];
  const missingRefs: string[] = [];

  for (const node of tools) {
    for (const ref of node.tools ?? []) {
      if (typeof ref !== 'string') continue;
      if (ref.startsWith('/') || ref.startsWith('http://') || ref.startsWith('https://')) {
        discoveredPeers.push(ref);
        const matchesAllowed = [...allowedPeers].some((prefix) => ref.startsWith(prefix));
        if (!matchesAllowed) {
          errors.push(`Peer reference "${ref}" is not permitted by manifest.allowed_peers.`);
        }
      } else if (!nodeMap.has(ref) && !actionSet.has(ref)) {
        missingRefs.push(`${node.name} -> ${ref}`);
      }
    }
  }

  if (missingRefs.length > 0) {
    errors.push(`Unresolved references: ${missingRefs.join(', ')}`);
  }

  // Detect circular agent-to-agent delegation cycles
  let hasCycle = false;
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const dfs = (name: string) => {
    if (visiting.has(name)) {
      hasCycle = true;
      return;
    }
    if (visited.has(name)) return;
    visiting.add(name);
    const node = nodeMap.get(name);
    for (const ref of node?.tools ?? []) {
      if (typeof ref === 'string' && nodeMap.has(ref)) {
        dfs(ref);
      }
    }
    visiting.delete(name);
    visited.add(name);
  };

  if (hasFrontMan) {
    dfs(frontMan);
  }
  if (hasCycle) {
    errors.push('Circular agent-to-agent delegation cycle detected.');
  }

  const maxSteps = network.max_steps ?? 10;
  const boundedOk = maxSteps > 0 && maxSteps <= 20;
  if (!boundedOk) {
    errors.push(`max_steps (${maxSteps}) must be between 1 and 20.`);
  }

  const checks: ValidationReport['checks'] = [
    {
      label: 'Manifest & Front Agent',
      passed: hasFrontMan && duplicateNames.length === 0,
      detail: hasFrontMan ? `Front agent "${frontMan}" verified` : 'Missing front_man',
    },
    {
      label: 'Graph Acyclicity & References',
      passed: !hasCycle && missingRefs.length === 0,
      detail:
        !hasCycle && missingRefs.length === 0
          ? `${tools.length} agents validated with zero cycles`
          : 'Unresolved refs or cycle',
    },
    {
      label: 'Peer Origin Policy',
      passed:
        (manifest.peer_policy?.mode === 'consent-required' ||
          manifest.peer_policy?.mode === 'closed') &&
        errors.every((e) => !e.includes('allowed_peers')),
      detail: `Mode: ${manifest.peer_policy?.mode ?? 'unset'} (${discoveredPeers.length} peer link)`,
    },
    {
      label: 'Bounded Execution',
      passed: boundedOk,
      detail: `max_steps = ${maxSteps}`,
    },
  ];

  return {
    valid: errors.length === 0,
    networkName,
    frontMan,
    agentCount: tools.length,
    peerCount: discoveredPeers.length,
    errors,
    checks,
  };
}
