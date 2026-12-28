import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  ID_TITLES,
  lazyTitles,
  type ContentTitles,
  type TitleSource,
} from '../model/content-titles';

interface ContentTitlesProviderProps {
  readonly source: () => TitleSource;
  readonly children: ReactNode;
}

const ContentTitlesContext = createContext<() => ContentTitles>(() => ID_TITLES);

export const ContentTitlesProvider = ({ source, children }: ContentTitlesProviderProps) => {
  const read = useMemo(() => lazyTitles(source), [source]);
  return <ContentTitlesContext value={read}>{children}</ContentTitlesContext>;
};

export function useContentTitles(): ContentTitles {
  return useContext(ContentTitlesContext)();
}
