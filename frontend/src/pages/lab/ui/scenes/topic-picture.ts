import { PAINT, type Point, type Scene } from '../../../../shared/ui/miniature';

export type Sky = 'rose' | 'blue' | 'sun' | 'lilac' | 'mint' | 'night';

// Every picture is drawn for the same window: 600 by 450.
export interface TopicPicture {
  readonly scene: Scene;
  readonly origin: Point;
  readonly unit: number;
  readonly sky: Sky;
}

export const TOPIC_WINDOW = '0 0 600 450';

const plainTower: Scene = (stage) => {
  stage.island([-0.8, -0.8], [4.2, 4.2], PAINT.cream);
  stage.box([0, 0, 0], [2.4, 2.4, 3.4], PAINT.lilac);
  stage.box([-0.1, -0.1, 3.4], [2.6, 2.6, 0.16], PAINT.lilac);
  stage.door('left', [0.8, 2.4, 0], [0.8, 1.4], PAINT.lilac.top);
};

const PLAIN: TopicPicture = { scene: plainTower, origin: [300, 260], unit: 44, sky: 'lilac' };

const PICTURES: Readonly<Record<string, TopicPicture>> = {};

export function topicPicture(topicId: string): TopicPicture {
  return PICTURES[topicId] ?? PLAIN;
}
