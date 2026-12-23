interface EmptyLibraryProps {
  onClear: () => void;
}

const EmptyLibrary = ({ onClear }: EmptyLibraryProps) => (
  <div className="empty-state">
    <h2>Ningún recurso con esos filtros.</h2>
    <p>Probá otro término o volvé a ver la biblioteca completa.</p>
    <button className="button secondary" onClick={onClear}>
      Limpiar filtros
    </button>
  </div>
);

export default EmptyLibrary;
