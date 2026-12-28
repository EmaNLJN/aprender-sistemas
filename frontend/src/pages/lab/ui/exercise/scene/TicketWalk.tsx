import { useState } from 'react';
import {
  createStage,
  LAMP,
  Miniature,
  PAINT,
  personShapes,
  project,
  ShapeList,
} from '../../../../../shared/ui/miniature';
import TicketBubble from './TicketBubble';
import type { TicketPuzzle } from './ticket-puzzle';
import { TOWER_VIEW, drawDoor, standingSpot, ticketTowers } from './ticket-towers';

const VIEW_BOX = '34 -170 810 900';
const WALKER = personShapes([0, 0], TOWER_VIEW.unit * 0.9, { coat: PAINT.brick });

function litDoor(index: number) {
  const stage = createStage(TOWER_VIEW);
  drawDoor(stage, index, LAMP);
  return stage.shapes;
}

const TicketWalk = ({ puzzle }: { puzzle: TicketPuzzle }) => {
  const { numbers, foundAt, words } = puzzle;
  const [scene] = useState(() => ticketTowers(numbers));
  const [asked, setAsked] = useState(0);
  const found = asked > foundAt;
  const refusals = Math.min(asked, foundAt);
  const [x, y] = project(TOWER_VIEW, standingSpot(refusals));
  const count = `${words.counter} vale ${refusals}`;

  return (
    <>
      <Miniature scene={scene} {...TOWER_VIEW} viewBox={VIEW_BOX} label={words.picture}>
        {found && (
          <g className="exercise-lit-door">
            <ShapeList shapes={litDoor(foundAt)} />
          </g>
        )}
        {numbers.slice(0, asked).map((number, index) => (
          <TicketBubble
            key={`${index}-${number}`}
            index={index}
            answer={index === foundAt ? words.yes : null}
          />
        ))}
        <g className="exercise-walker" style={{ transform: `translate(${x}px, ${y}px)` }}>
          <ShapeList shapes={WALKER} />
        </g>
      </Miniature>
      <div className="exercise-sign">
        <span role="status">{found ? `${words.found}: ${count}` : count}</span>
        <button className="button" onClick={() => setAsked(found ? 0 : asked + 1)}>
          {found ? 'Otra vez' : words.ask}
        </button>
      </div>
    </>
  );
};

export default TicketWalk;
