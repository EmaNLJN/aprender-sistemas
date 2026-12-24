import type { FunctionComponent } from 'react';
import type { InviteEntry } from '../model/types';

interface LinkResultProps {
  readonly entry: InviteEntry;
  onCopied(copied: boolean): void;
}

const LinkResult: FunctionComponent<LinkResultProps> = () => {
  throw new Error('not implemented');
};

export default LinkResult;
