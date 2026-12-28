import { describe, expect, it } from 'vitest';
import { createStage } from '../../../../shared/ui/miniature';
import { topicPicture } from './topic-picture';

describe('the picture of a topic', () => {
  it('is the same building for the same idea in both languages', () => {
    const rust = topicPicture('rust-essentials-diy-lists');

    expect(topicPicture('go-essentials-diy-lists')).toBe(rust);
    expect(topicPicture('go-essentials-diy-stacks')).not.toBe(rust);
  });

  it('draws the numbers of the list on its doors', () => {
    const { scene, origin, unit } = topicPicture('rust-essentials-diy-lists');
    const stage = createStage({ origin, unit });
    scene(stage);

    const signs = stage.shapes.flatMap((shape) => (shape.kind === 'text' ? [shape.text] : []));
    expect(signs).toEqual(['31', '8', '45', '12']);
  });

  it('gives a building to a topic that nobody drew', () => {
    expect(topicPicture('rust-something-new')).toBeDefined();
  });
});
