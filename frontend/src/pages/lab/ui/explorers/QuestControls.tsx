import type { ReactNode } from 'react';

export interface QuestButtonOptions {
  className?: string;
  ariaLabel?: string;
  pressed?: boolean;
  disabled?: boolean;
}

export type QuestButton = (
  operation: string,
  label: ReactNode,
  options?: QuestButtonOptions,
) => ReactNode;

interface QuestPredictionProps {
  prediction: number | null;
  question: string;
  options: readonly string[];
  answer: number;
  explanation: string;
  button: QuestButton;
}

export const QuestPrediction = ({
  prediction,
  question,
  options,
  answer,
  explanation,
  button,
}: QuestPredictionProps) => (
  <fieldset className="qx-prediction">
    <legend>{`Antes de ejecutar: ${question}`}</legend>
    <div className="qx-options">
      {options.map((label, index) =>
        button(`predict-${index}`, label, { pressed: prediction === index }),
      )}
    </div>
    {prediction === null ? (
      <p>Elegí una respuesta para revelar el porqué. No suma puntos a la misión.</p>
    ) : (
      <p className={`qx-answer ${prediction === answer ? 'qx-good' : ''}`}>
        <strong>{prediction === answer ? 'Sí.' : 'Revisemos la regla.'}</strong>
        {` ${explanation}`}
      </p>
    )}
  </fieldset>
);
