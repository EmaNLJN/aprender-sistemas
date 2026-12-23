export function focusAfterRemoval(visibleIds: readonly string[], removedId: string): string | null {
  const index = visibleIds.indexOf(removedId);
  const remaining = visibleIds.filter((id) => id !== removedId);
  if (remaining.length === 0) return null;
  return remaining[Math.min(index, remaining.length - 1)];
}
