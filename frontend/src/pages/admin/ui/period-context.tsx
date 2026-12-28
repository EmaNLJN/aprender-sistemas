import { createContext, use, useMemo, useState, type ReactNode } from 'react';
import type { PeriodRequest } from '../model/usage-types';

export interface SharedPeriod {
  readonly period: PeriodRequest | null;
  choose(period: PeriodRequest): void;
}

interface PeriodProviderProps {
  readonly children: ReactNode;
}

const PeriodContext = createContext<SharedPeriod | null>(null);

export const PeriodProvider = ({ children }: PeriodProviderProps) => {
  const [period, setPeriod] = useState<PeriodRequest | null>(null);
  const shared = useMemo(() => ({ period, choose: setPeriod }), [period]);
  return <PeriodContext value={shared}>{children}</PeriodContext>;
};

export function usePeriod(): SharedPeriod {
  const shared = use(PeriodContext);
  if (shared === null) {
    throw new Error('Falta PeriodProvider: la página de la administración lo provee.');
  }
  return shared;
}
