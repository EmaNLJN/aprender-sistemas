import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { CUSTOMS_VIEW, customs } from '../../../scenes/play/customs';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import {
  isAllowed,
  noteOf,
  papersOf,
  type Access,
  type CustomsWords,
  type Traveller,
} from './customs';

const TRAVELLERS: readonly Traveller[] = ['Un programa', 'El kernel'];
const NOBODY = 'Nadie pidió nada todavía.';

const Customs = ({ words }: { words: CustomsWords }) => {
  const [row, setRow] = useState(() => papersOf(words));
  const [access, setAccess] = useState<Access>({ who: 'Un programa', wish: 'leer' });
  const [asked, setAsked] = useState(false);
  const [waiting, setWaiting] = useState(NOBODY);
  const allowed = isAllowed(row, access);
  const note = asked && !allowed ? noteOf(row, access) : null;
  const scene = useMemo(
    () => customs({ kernel: access.who === 'El kernel', passes: asked ? allowed : null, note }),
    [access.who, asked, allowed, note],
  );

  const change = (next: Access) => {
    setAccess(next);
    setAsked(false);
    setWaiting(NOBODY);
  };
  const turn = (cable: number) => {
    setRow(row ^ cable);
    setAsked(false);
    setWaiting(`Cambiaron los papeles. ${NOBODY}`);
  };

  const wants = `${access.who} quiere ${access.wish}`;
  const answer = allowed
    ? `${wants}: pasa, y ni se entera.`
    : `${wants}, y no puede. El procesador deja la nota ${note}.`;

  return (
    <>
      <Miniature
        scene={scene}
        {...CUSTOMS_VIEW}
        label="Una aduana con su barrera, y alguien que quiere usar una página"
      />
      <SceneBench
        status={asked ? answer : waiting}
        note="Cambiá los papeles de la página, y pedí otra vez."
        actions={
          <>
            <Choice
              legend="Quién"
              options={TRAVELLERS.map((value) => ({ value, label: value }))}
              value={access.who}
              onChange={(who) => change({ ...access, who })}
            />
            <Choice
              legend="Quiere"
              options={words.wishes.map((value) => ({ value, label: value }))}
              value={access.wish}
              onChange={(wish) => change({ ...access, wish })}
            />
            <div className="exercise-keys" role="group" aria-label="Papeles de la página">
              {words.papers.map(({ name, cable }) => (
                <button
                  key={cable}
                  className="exercise-switch exercise-switch-small"
                  role="switch"
                  aria-checked={(row & cable) !== 0}
                  onClick={() => turn(cable)}
                >
                  <span>{name}</span>
                  <i aria-hidden="true" />
                </button>
              ))}
            </div>
            <button className="button" onClick={() => setAsked(true)}>
              Pedir
            </button>
          </>
        }
      >
        {note !== null && (
          <Notebook
            label="La nota"
            columns={2}
            inline
            notes={words.wires.map(({ cable, meaning }) => ({
              key: cable,
              head: `${cable}, ${meaning}`,
              text: (note & cable) === 0 ? 'no' : 'sí',
              tone: (note & cable) === 0 ? undefined : 'lit',
            }))}
          />
        )}
      </SceneBench>
    </>
  );
};

export default Customs;
