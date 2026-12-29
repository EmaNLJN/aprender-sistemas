import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { SCREEN_VIEW, memoryScreen } from '../../../scenes/play/screen';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { LETTERS, PLACES, blankScreen, writeLetter, type ScreenWords } from './memory-screen';

const MemoryScreen = ({ words }: { words: ScreenWords }) => {
  const [state, setState] = useState(() => blankScreen(words));
  const [written, setWritten] = useState<number | null>(null);
  const [inkNumber, setInkNumber] = useState(words.inks[0].number);
  const { memory, place, story } = state;
  const scene = useMemo(() => memoryScreen(memory, place), [memory, place]);
  const ink = words.inks.find(({ number }) => number === inkNumber) ?? words.inks[0];

  const press = (letter: string) => {
    setWritten(place);
    setState(writeLetter(state, letter, ink));
  };

  return (
    <>
      <Miniature
        scene={scene}
        {...SCREEN_VIEW}
        label="Una pantalla de cinco letras, y delante, el pedazo de memoria que muestra"
      />
      <SceneBench
        status={story}
        actions={
          <>
            <Choice
              legend="Lugar"
              options={PLACES.map((value) => ({ value, label: String(value) }))}
              value={place}
              onChange={(next) => setState({ ...state, place: next })}
            />
            <Choice
              legend="Color"
              options={words.inks.map(({ number, name }) => ({ value: number, label: name }))}
              value={inkNumber}
              onChange={setInkNumber}
            />
            <div className="exercise-keys" role="group" aria-label="Letras">
              {LETTERS.map((letter) => (
                <button key={letter} className="button" onClick={() => press(letter)}>
                  {letter}
                </button>
              ))}
            </div>
          </>
        }
      >
        <Notebook
          label="Memoria"
          columns={memory.length}
          notes={memory.map((value, cell) => ({
            key: cell,
            head: String(cell),
            text: String(value),
            tone: written !== null && Math.floor(cell / 2) === written ? 'lit' : undefined,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default MemoryScreen;
