import { useMemo, useState } from 'react';
import { counted } from '../../../../../../shared/lib/counted';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { LINE_VIEW, clothesLine, rowOfSeats } from '../../../scenes/play/line';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { LENGTHS, REMOVABLE, firstLine, putIn, takeOut, type LineWords } from './places-line';

const DRAWINGS = { rope: clothesLine, seats: rowOfSeats } as const;

const PlacesLine = ({ line: words }: { line: LineWords }) => {
  const [line, setLine] = useState(() => firstLine(words));
  const scene = useMemo(() => DRAWINGS[words.furniture](line.places), [words, line.places]);

  return (
    <>
      <Miniature scene={scene} {...LINE_VIEW} label={words.picture} />
      <SceneBench
        status={line.story}
        note={words.question}
        actions={
          <>
            <div className="exercise-keys" role="group" aria-label="Pedir lugar">
              <span className="exercise-legend" aria-hidden="true">
                Pedir
              </span>
              {LENGTHS.map((length) => (
                <button
                  key={length}
                  className="button small"
                  onClick={() => setLine(putIn(words, line, length))}
                >
                  {counted(length, 'seguido', 'seguidos')}
                </button>
              ))}
            </div>
            <div className="exercise-choice" role="group" aria-label="Hacer lugar">
              <span aria-hidden="true">Sacar</span>
              {REMOVABLE.map((letter) => (
                <button
                  key={letter}
                  aria-label={`Sacar ${letter}`}
                  onClick={() => setLine(takeOut(line, letter))}
                >
                  {letter}
                </button>
              ))}
            </div>
            <button className="button secondary small" onClick={() => setLine(firstLine(words))}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label={`Los doce ${words.place}s`}
          columns={6}
          narrow={4}
          notes={line.places.map((place, index) => ({
            key: index,
            head: String(index),
            text: place ?? 'libre',
            tone: place === null ? undefined : 'lit',
          }))}
        />
      </SceneBench>
    </>
  );
};

export default PlacesLine;
