import type { ReactNode } from 'react';
import type { Exercise } from '../../../../../entities/exercise';
import { topicPicture } from '../../scenes/topic-picture';
import TopicScene from './TopicScene';
import usePlaygrounds from './use-playgrounds';

interface ExerciseSceneProps {
  exercise: Exercise;
  solved: boolean;
  children: ReactNode;
}

const ExerciseScene = ({ exercise, solved, children }: ExerciseSceneProps) => {
  const picture = topicPicture(exercise.topicId);
  const playgrounds = usePlaygrounds();
  return (
    <div className="exercise-scene" data-sky={solved ? 'blue' : picture.sky}>
      {children}
      {playgrounds?.playgroundOf(exercise) ?? <TopicScene picture={picture} />}
    </div>
  );
};

export default ExerciseScene;
