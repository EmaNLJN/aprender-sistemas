import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { MMU_VIEW, wholeMmu } from '../../../scenes/play/mmu';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { STATIONS, askFor, changeProgram, switchOn, type Computer, type Wish } from './whole-mmu';

const WISHES: readonly Wish[] = ['leer', 'escribir'];

const WholeMmu = ({ computer }: { computer: Computer }) => {
  const [state, setState] = useState(() => switchOn(computer));
  const [page, setPage] = useState(0);
  const [wish, setWish] = useState<Wish>('leer');
  const { program, walks, stops, story } = state;
  const scene = useMemo(() => wholeMmu(STATIONS.map((station) => stops[station]?.good)), [stops]);
  const pages = computer.promised[program];

  return (
    <>
      <Miniature
        scene={scene}
        {...MMU_VIEW}
        label="Un camino con cuatro puestos: los recuerdos, el mapa, el kernel y los permisos"
      />
      <SceneBench
        status={story}
        note={
          walks === 0
            ? computer.question
            : `Caminó el mapa ${walks} ${walks === 1 ? 'vez' : 'veces'}.`
        }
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
              onChange={setPage}
            />
            <Choice
              legend="Quiere"
              options={WISHES.map((value) => ({ value, label: value }))}
              value={wish}
              onChange={setWish}
            />
            <button
              className="button"
              onClick={() => setState(askFor(computer, state, page, wish))}
            >
              Pedir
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
