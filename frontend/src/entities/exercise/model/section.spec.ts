import { describe, expect, it } from 'vitest';
import { SECTION_LABELS, sectionOf } from './section';

describe('sectionOf', () => {
  it('takes the DIY topics out of Essentials', () => {
    expect(
      sectionOf({ level: 'essentials', stage: 54, topicId: 'rust-essentials-diy-lists' }),
    ).toBe('diy');
    expect(sectionOf({ level: 'essentials', stage: 53, topicId: 'go-essentials-loops' })).toBe(
      'essentials',
    );
  });

  it('is the level in everything else', () => {
    expect(sectionOf({ stage: 1, topicId: 'rust-basics' })).toBe('beginner');
    expect(sectionOf({ level: 'expert', stage: 1, topicId: 'go-expert' })).toBe('expert');
  });

  it('has a name for DIY and keeps the names of the levels', () => {
    expect(SECTION_LABELS.diy).toBe('Construilo vos');
    expect(SECTION_LABELS.essentials).toBe('Esenciales');
    expect(SECTION_LABELS.beginner).toBe('Inicial');
  });
});
