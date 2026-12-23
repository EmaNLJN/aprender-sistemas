import { useState, type RefObject } from 'react';
import type { Exercise } from '../../../../entities/exercise';

interface CustomTestPanelProps {
  exercise: Exercise;
  initialValue: string;
  languageName: string;
  panelRef: RefObject<HTMLDetailsElement | null>;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
}

const CustomTestPanel = ({
  exercise,
  initialValue,
  languageName,
  panelRef,
  inputRef,
  onChange,
}: CustomTestPanelProps) => {
  const [initiallyOpen] = useState(Boolean(initialValue));
  return (
    <details className="custom-test-panel" open={initiallyOpen} ref={panelRef}>
      <summary>＋ Inventá tu propio caso</summary>
      <p>
        Elegí un límite, un valor vacío o una hipótesis distinta. Escribí una expresión que devuelva
        true si tu expectativa se cumple; se ejecuta junto a las pruebas.
      </p>
      <label htmlFor="lab-custom-test">{`Tu hipótesis en ${languageName}`}</label>
      <textarea
        id="lab-custom-test"
        name="caso-propio"
        autoComplete="off"
        translate="no"
        maxLength={3000}
        spellCheck={false}
        placeholder={exercise.tests[0].expression}
        defaultValue={initialValue}
        ref={inputRef}
        onChange={(event) => onChange(event.target.value)}
      />
      <small>
        Podés adaptar el ejemplo de arriba. Usá las funciones del ejercicio y sus imports
        disponibles. Borrá este campo para desactivar el caso.
      </small>
    </details>
  );
};

export default CustomTestPanel;
