export function focusAfterToggle(
  before: readonly string[],
  after: readonly string[],
  toggledId: string,
): string | null {
  if (after.includes(toggledId)) return toggledId;
  if (after.length === 0) return null;
  return after[Math.min(before.indexOf(toggledId), after.length - 1)];
}
