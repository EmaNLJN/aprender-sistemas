import { describe, expect, it } from 'vitest';
import { essentials } from '../../../../../../build/curriculum.json';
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

  it('has a building of its own for each topic of the essentials', () => {
    const undrawn = topicPicture('rust-something-new');
    const topicIds = [...essentials.rust, ...essentials.go].map((exercise) => exercise.topicId);

    expect(topicIds).toContain('rust-essentials-diy-lists');
    expect(topicIds.filter((topicId) => topicPicture(topicId) === undrawn)).toEqual([]);
  });

  it('gives a building to a topic that nobody drew', () => {
    expect(topicPicture('rust-something-new')).toBeDefined();
  });
});
