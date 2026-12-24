import type { FunctionComponent } from 'react';
import type { InviteEntry } from '../model/types';

interface LinksStepProps {
  readonly entries: readonly InviteEntry[];
  readonly leaving: boolean;
  onDone(): void;
  onStay(): void;
  onLeave(): void;
}

const LinksStep: FunctionComponent<LinksStepProps> = () => {
  throw new Error('not implemented');
};

export default LinksStep;
