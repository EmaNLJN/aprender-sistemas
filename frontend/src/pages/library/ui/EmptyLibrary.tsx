import type { RefObject } from 'react';

interface EmptyLibraryProps {
  onClear: () => void;
  clearButtonRef: RefObject<HTMLButtonElement | null>;
}

const EmptyLibrary = ({ onClear, clearButtonRef }: EmptyLibraryProps) => (
  <div className="library-empty">
    <h2>Ningún recurso con esos filtros.</h2>
    <p>Probá otro término o volvé a ver la biblioteca completa.</p>
    <button ref={clearButtonRef} className="button secondary" onClick={onClear}>
      Limpiar filtros
    </button>
  </div>
);

export default EmptyLibrary;
