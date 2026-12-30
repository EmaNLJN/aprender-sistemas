import { useMemo, useState } from 'react';
import { counted } from '../../../../../../shared/lib/counted';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { TRAIL_VIEW, paperTrail } from '../../../scenes/play/trail';
import KeyGroup from '../KeyGroup';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { follow, startAt, type Trail } from './paper-trail';

const PaperTrail = ({ trail }: { trail: Trail }) => {
  const { doors, inside, question } = trail;
  const [walk, setWalk] = useState(() => startAt(trail, trail.first));
  const { at, followed, story } = walk;
  const scene = useMemo(
    () =>
      paperTrail(
        doors.map((door) => ({ door, inside: inside[door] })),
        at,
      ),
    [doors, inside, at],
  );
  const count = `Seguiste ${counted(followed, 'papel', 'papeles')}.`;

  return (
    <>
      <Miniature scene={scene} {...TRAIL_VIEW} label={trail.picture} />
      <SceneBench
        status={story}
        noteLines={2}
        note={followed === 0 ? question : `${count} ${question}`}
        actions={
          <>
            <button className="button" onClick={() => setWalk(follow(trail, walk))}>
              Seguir el papel
            </button>
            <KeyGroup legend={trail.startLegend}>
              {doors.map((door) => (
                <button
                  key={door}
                  className="button secondary small"
                  onClick={() => setWalk(startAt(trail, door))}
                >
                  {door}
                </button>
              ))}
            </KeyGroup>
          </>
        }
      >
        <Notebook
          label="Qué hay en cada lugar"
          columns={8}
          narrow={4}
          notes={doors.map((door) => ({
            key: door,
            head: String(door),
            text: String(inside[door]),
            tone: door === at ? 'lit' : undefined,
            current: door === at,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default PaperTrail;
