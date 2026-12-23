export interface OpenCases {
  readonly failing: readonly string[];
  readonly open: readonly string[];
}

export const NO_OPEN_CASES: OpenCases = { failing: [], open: [] };

// A case opens when it starts failing and closes when it stops; otherwise it stays as the student left it.
export function afterResult(previous: OpenCases, failing: readonly string[]): OpenCases {
  const started = failing.filter((id) => !previous.failing.includes(id));
  const stopped = previous.failing.filter((id) => !failing.includes(id));
  if (started.length === 0 && stopped.length === 0) return previous;
  const kept = previous.open.filter((id) => !stopped.includes(id) && !started.includes(id));
  return { failing, open: [...kept, ...started] };
}

export function afterToggle(previous: OpenCases, id: string, open: boolean): OpenCases {
  if (previous.open.includes(id) === open) return previous;
  return {
    ...previous,
    open: open ? [...previous.open, id] : previous.open.filter((other) => other !== id),
  };
}
