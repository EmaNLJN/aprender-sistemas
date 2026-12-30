import { useMemo, useState } from 'react';
import { counted } from '../../../../../../shared/lib/counted';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { MMU_VIEW, wholeMmu } from '../../../scenes/play/mmu';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import {
  STATIONS,
  ask,
  changeProgram,
  choose,
  switchOn,
  type Computer,
  type Wish,
} from './whole-mmu';

const WISHES: readonly Wish[] = ['leer', 'escribir'];

const WholeMmu = ({ computer }: { computer: Computer }) => {
  const [state, setState] = useState(() => switchOn(computer));
  const { program, page, wish, walks, stops, story } = state;
  const scene = useMemo(() => wholeMmu(STATIONS.map((station) => stops[station]?.good)), [stops]);
  const pages = computer.promised[program];
  const count = `Caminó el mapa ${counted(walks, 'vez', 'veces')}.`;

  return (
    <>
      <Miniature
        scene={scene}
        {...MMU_VIEW}
        label="Un camino con cuatro puestos: los recuerdos, el mapa, el kernel y los permisos"
      />
      <SceneBench
        status={story}
        lines={3}
        noteLines={2}
        note={walks === 0 ? computer.question : `${count} ${computer.question}`}
        actions={
          <>
            {computer.promised.length > 1 && (
              <Choice
                legend="Corre"
                options={computer.promised.map((_, value) => ({
                  value,
                  label: `Programa ${value}`,
                }))}
                value={program}
                onChange={(next) => setState(changeProgram(state, next))}
              />
            )}
            <Choice
              legend="Página"
              options={pages.map((_, value) => ({ value, label: String(value) }))}
              value={page}
              onChange={(next) => setState(choose(state, { page: next }))}
            />
            <Choice
              legend="Quiere"
              options={WISHES.map((value) => ({ value, label: value }))}
              value={wish}
              onChange={(next) => setState(choose(state, { wish: next }))}
            />
            <button className="button" onClick={() => setState(ask(computer, state))}>
              Pedir
            </button>
            <button className="button secondary small" onClick={() => setState(switchOn(computer))}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="El camino"
          columns={2}
          inline
          notes={STATIONS.map((station) => {
            const stop = stops[station];
            return {
              key: station,
              head: station,
              text: stop?.text ?? '–',
              tone: stop === undefined ? undefined : stop.good ? 'lit' : 'off',
            };
          })}
        />
      </SceneBench>
    </>
  );
};

export default WholeMmu;
