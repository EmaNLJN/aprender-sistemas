import type { ReactNode } from 'react';
import type { Exercise } from '../../../../../entities/exercise';
import { topicPicture } from '../../scenes/topic-picture';
import TicketWalk from './TicketWalk';
import TopicScene from './TopicScene';
import { ticketPuzzleOf } from './ticket-puzzle';

interface ExerciseSceneProps {
  exercise: Exercise;
  solved: boolean;
  children: ReactNode;
}

const ExerciseScene = ({ exercise, solved, children }: ExerciseSceneProps) => {
  const picture = topicPicture(exercise.topicId);
  const puzzle = ticketPuzzleOf(exercise);
  return (
    <div className="exercise-scene" data-sky={solved ? 'blue' : picture.sky}>
      {children}
      {puzzle ? <TicketWalk puzzle={puzzle} /> : <TopicScene picture={picture} />}
    </div>
  );
};

export default ExerciseScene;
