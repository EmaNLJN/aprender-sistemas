import type { FunctionComponent } from 'react';
import type { GuideData, GuideLanguage, RouteStore } from '../../../entities/guide';

interface RoutePageProps {
  guide: GuideData;
  language: GuideLanguage;
  notify: (message: string) => void;
  store?: RouteStore;
}

const RoutePage: FunctionComponent<RoutePageProps> = () => {
  throw new Error('not implemented');
};

export default RoutePage;
