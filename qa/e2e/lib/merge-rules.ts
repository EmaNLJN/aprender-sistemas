// The merge rules of merge-rules.md §3, as the API double applies them. account-double.spec.ts
// holds them against the shared cases.
export interface Clocked {
  at: string | null;
}

export function lastWrite<T extends Clocked>(stored: T | null, incoming: T): T {
  if (stored === null || stored.at === null) return incoming;
  return incoming.at !== null && incoming.at >= stored.at ? incoming : stored;
}

export function earliest(stored: string | null, incoming: string | null): string | null {
  if (stored === null || incoming === null) return stored ?? incoming;
  return incoming < stored ? incoming : stored;
}

export function datedFlag(
  stored: { value: boolean; at: string | null },
  incoming: { value: boolean; at: string | null },
): { value: boolean; at: string | null } {
  if (!incoming.value) return stored;
  return { value: true, at: earliest(stored.value ? stored.at : null, incoming.at) };
}
