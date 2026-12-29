import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { WORLDS_VIEW, twoMaps } from '../../../scenes/play/pages';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { ADDRESSES, PROGRAMS, storyOf, travel, type Maps, type Program } from './two-maps';

const PAGES = [0, 1] as const;

const TwoMaps = ({ maps }: { maps: Maps }) => {
  const [program, setProgram] = useState<Program>('A');
  const [address, setAddress] = useState<number>(ADDRESSES[0]);
  const { page, frame } = travel(maps, program, address);
  const scene = useMemo(() => twoMaps(program, frame), [program, frame]);

  return (
    <>
      <Miniature
        scene={scene}
        {...WORLDS_VIEW}
        label="Los mundos de dos programas, y debajo, los ocho marcos de la memoria de verdad"
      />
      <SceneBench
        status={storyOf(maps, program, address)}
        note={maps.question}
        actions={
          <>
            <Choice
              legend="Quién la usa"
              options={PROGRAMS.map((value) => ({ value, label: `Programa ${value}` }))}
              value={program}
              onChange={setProgram}
            />
            <Choice
              legend={maps.address === 'casa' ? 'Qué casa' : 'Qué dirección'}
              options={ADDRESSES.map((value) => ({ value, label: String(value) }))}
              value={address}
              onChange={setAddress}
            />
          </>
        }
      >
        <Notebook
          label="Los dos mapas"
          columns={4}
          narrow={2}
          notes={PROGRAMS.flatMap((owner) =>
            PAGES.map((index) => ({
              key: `${owner}${index}`,
              head: `${owner}, página ${index}`,
              text: `marco ${maps.frames[owner][index]}`,
              tone: owner === program && index === page ? ('lit' as const) : undefined,
            })),
          )}
        />
      </SceneBench>
    </>
  );
};

export default TwoMaps;
