import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { LINES_VIEW, threeLines } from '../../../scenes/play/express';
import Choice from '../Choice';
import NextButton from '../NextButton';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { LINES, STATIONS, WANTED, startTrip, travel } from './three-lines';

const ThreeLines = () => {
  const [trip, setTrip] = useState(() => startTrip(WANTED[0]));
  const { wanted, at, line, over, story } = trip;
  const scene = useMemo(() => threeLines(at, line), [at, line]);

  return (
    <>
      <Miniature
        scene={scene}
        {...LINES_VIEW}
        label="Ocho estaciones en fila: cuantas más líneas paran en una, más alto es su andén"
      />
      <SceneBench
        status={story}
        note="Abajo de cada estación, cuántas líneas paran. ¿Y si viajaras sólo en la línea 1?"
        actions={
          <>
            <NextButton
              label="Seguir viaje"
              over={over}
              onPress={() => setTrip(over ? startTrip(wanted) : travel(trip))}
            />
            <Choice
              legend="Ir a la"
              options={WANTED.map((value) => ({ value, label: String(value) }))}
              value={wanted}
              onChange={(next) => setTrip(startTrip(next))}
            />
          </>
        }
      >
        <Notebook
          label="Cuántas líneas paran en cada estación"
          columns={8}
          narrow={4}
          notes={STATIONS.map((station, place) => ({
            key: station,
            head: String(station),
            text: String(LINES[place]),
            tone: place === at ? 'lit' : undefined,
            current: place === at,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default ThreeLines;
