import { Miniature } from '../../../../../shared/ui/miniature';
import { TOPIC_WINDOW, type TopicPicture } from '../../scenes/topic-picture';

const TopicScene = ({ picture }: { picture: TopicPicture }) => (
  <Miniature
    scene={picture.scene}
    origin={picture.origin}
    unit={picture.unit}
    viewBox={TOPIC_WINDOW}
    floating
  />
);

export default TopicScene;
