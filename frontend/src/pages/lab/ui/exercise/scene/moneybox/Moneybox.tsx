import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { MONEYBOX_VIEW, moneybox } from '../../../scenes/play/moneybox';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { EMPTY_ROOM, VISITORS, enter, leave, turnTo, type Visitor } from './moneybox';

const TONES = { afuera: undefined, mirando: 'lit', cambiando: 'off' } as const;

const Moneybox = () => {
  const [who, setWho] = useState<Visitor>('Ana');
  const [visits, setVisits] = useState(EMPTY_ROOM);
  const { places, cut, story } = visits;
  const scene = useMemo(
    () =>
      moneybox(
        VISITORS.map((visitor) => places[visitor]),
        cut,
      ),
    [places, cut],
  );

  return (
    <>
      <Miniature
        scene={scene}
        {...MONEYBOX_VIEW}
        label="Una alcancía sobre una tarima, y tres personas que entran y salen"
      />
      <SceneBench
        status={story}
        note="¿Quiénes pueden estar adentro a la vez?"
        actions={
          <>
            <Choice
              legend="Quién"
              options={VISITORS.map((value) => ({ value, label: value }))}
              value={who}
              onChange={(visitor) => {
                setWho(visitor);
                setVisits(turnTo(visits, visitor));
              }}
            />
            <div className="exercise-keys" role="group" aria-label="Qué hace">
              <button
                className="button small exercise-bench-code"
                onClick={() => setVisits(enter(visits, who, 'mirando'))}
              >
                borrow()
              </button>
              <button
                className="button small exercise-bench-code"
                onClick={() => setVisits(enter(visits, who, 'cambiando'))}
              >
                borrow_mut()
              </button>
              <button className="button small" onClick={() => setVisits(leave(visits, who))}>
                salir
              </button>
            </div>
            <button className="button secondary small" onClick={() => setVisits(EMPTY_ROOM)}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="Dónde está cada persona"
          columns={3}
          notes={VISITORS.map((visitor) => ({
            key: visitor,
            head: visitor,
            text: places[visitor],
            tone: TONES[places[visitor]],
          }))}
        />
      </SceneBench>
    </>
  );
};

export default Moneybox;
