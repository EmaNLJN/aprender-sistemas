import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { HASHING_VIEW, rowOfLockers } from '../../../scenes/play/hashing';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { LOCKERS, WAITING, spread, storyOf } from './fullest-locker';

const FullestLocker = () => {
  const [lockers, setLockers] = useState<number | null>(null);
  const spreadOut = useMemo(() => (lockers === null ? [] : spread(lockers)), [lockers]);
  const scene = useMemo(() => rowOfLockers(spreadOut), [spreadOut]);

  return (
    <>
      <Miniature
        scene={scene}
        {...HASHING_VIEW}
        label="El vestuario de un gimnasio: sobre cada casillero, los socios que le tocan"
      />
      <SceneBench
        status={lockers === null ? WAITING : storyOf(spreadOut)}
        note="A cada uno le toca el socio % casilleros. ¿Con cuántos se reparten mejor?"
        actions={
          <Choice
            legend="Casilleros"
            options={LOCKERS.map((value) => ({ value, label: String(value) }))}
            value={lockers}
            onChange={setLockers}
          />
        }
      >
        {lockers !== null && (
          <Notebook
            label="Los casilleros"
            columns={3}
            narrow={2}
            inline
            notes={spreadOut.map((members, locker) => ({
              key: locker,
              head: String(locker),
              text: members.length === 0 ? 'vacío' : members.join(' '),
              tone: members.length === 0 ? undefined : members.length === 1 ? 'lit' : 'off',
            }))}
          />
        )}
      </SceneBench>
    </>
  );
};

export default FullestLocker;
