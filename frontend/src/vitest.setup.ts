import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(async () => {
  cleanup();
  // A module that a page asked for on its own (ADR 0013) may still be on its way, and Vitest would
  // hand it the doubles that the next test registers with `vi.doMock`.
  await vi.dynamicImportSettled();
});
