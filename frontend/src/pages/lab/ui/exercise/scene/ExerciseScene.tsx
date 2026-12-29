import type { ReactNode } from 'react';
import type { Exercise } from '../../../../../entities/exercise';
import { topicPicture } from '../../scenes/topic-picture';
import { playgroundOf } from './playground';
import TopicScene from './TopicScene';

interface ExerciseSceneProps {
  exercise: Exercise;
  solved: boolean;
  children: ReactNode;
}

const ExerciseScene = ({ exercise, solved, children }: ExerciseSceneProps) => {
  const picture = topicPicture(exercise.topicId);
  return (
    <div className="exercise-scene" data-sky={solved ? 'blue' : picture.sky}>
      {children}
      {playgroundOf(exercise) ?? <TopicScene picture={picture} />}
    </div>
  );
};

export default ExerciseScene;
