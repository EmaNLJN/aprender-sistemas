import { project } from '../../../../../shared/ui/miniature';
import { TOWER_VIEW, bubbleSpot } from './ticket-towers';

interface TicketBubbleProps {
  index: number;
  // Null when the tower says no.
  answer: string | null;
}

const TicketBubble = ({ index, answer }: TicketBubbleProps) => {
  const [x, y] = project(TOWER_VIEW, bubbleSpot(index));
  const width = answer === null ? 58 : 78;
  return (
    <g className={`exercise-bubble ${answer === null ? '' : 'exercise-bubble-yes'}`}>
      <rect x={x - width / 2} y={y - 50} width={width} height={42} rx={21} />
      <path d={`M${x - 7} ${y - 10}h14l-7 10Z`} />
      <text x={x} y={y - 22} fontSize={22}>
        {answer ?? 'No'}
      </text>
    </g>
  );
};

export default TicketBubble;
