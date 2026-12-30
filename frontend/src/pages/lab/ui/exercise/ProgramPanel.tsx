const PROGRAM_NOTE =
  'Este es el programa que el taller arma con tu borrador al ejecutar. Incluye la entrada del programa y las comprobaciones. Los números de línea del compilador corresponden a este programa completo. Al ejecutar, cada marca de prueba lleva un código propio de esa ejecución, que acá se muestra con ceros. Podés copiarlo y explorar cómo cada condición produce un resultado.';
const PROGRAM_UNAVAILABLE =
  'La vista previa no está disponible ahora: el taller todavía no mandó la plantilla del programa. Ejecutar y revisar sigue funcionando.';

interface ProgramPanelProps {
  program: string | null;
  onCopy: () => void;
}

const ProgramPanel = ({ program, onCopy }: ProgramPanelProps) => (
  <>
    <details className="exercise-fold exercise-program">
      <summary>Ver el programa completo y sus pruebas</summary>
      <p id="lab-program-note">{program === null ? PROGRAM_UNAVAILABLE : PROGRAM_NOTE}</p>
      <pre
        id="lab-program-source"
        tabIndex={0}
        aria-label="Programa completo con pruebas"
        translate="no"
        hidden={program === null}
      >
        {program}
      </pre>
    </details>
    <button className="exercise-quiet" onClick={onCopy}>
      Copiar programa completo
    </button>
  </>
);

export default ProgramPanel;
