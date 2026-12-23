import type { FunctionComponent } from 'react';

interface EmptyLibraryProps {
  onClear: () => void;
}

const EmptyLibrary: FunctionComponent<EmptyLibraryProps> = () => null;

export default EmptyLibrary;
