import { describe, expect, it } from 'vitest';
import { menuCounts } from './menu-counts';

type Source = Parameters<typeof menuCounts>[0];

const several = <T>(length: number): T[] => Array.from({ length }, () => ({}) as T);

const content: Source = {
  campaign: { rust: several(2), go: several(3) },
  workshops: { lowlevel: several(2), infra: [], play: [], pc: several(1) },
  lab: { rust: several(2), go: several(1) },
  quests: { rust: several(1), go: [] },
  cores: { lowlevel: several(2), infra: [], play: [], pc: several(1) },
  guide: { resources: several(4) } as Source['guide'],
  essentials: { rust: several(2), go: several(3) },
};

describe('menuCounts', () => {
  it('counts the worlds of the active language for the campaign', () => {
    expect(menuCounts(content, 'rust').campana).toBe(2);
    expect(menuCounts(content, 'go').campana).toBe(3);
  });

  it('counts every workshop of every domain for Sistemas', () => {
    expect(menuCounts(content, 'rust').sistemas).toBe(3);
  });

  it('counts Essentials, the lab, the quests and the cores of both languages for the lab', () => {
    expect(menuCounts(content, 'rust').laboratorio).toBe(12);
    expect(menuCounts(content, 'go').laboratorio).toBe(12);
  });

  it('counts the resources for the Biblioteca, and nothing for the other views', () => {
    expect(menuCounts(content, 'go')).toEqual({
      campana: 3,
      sistemas: 3,
      laboratorio: 12,
      biblioteca: 4,
    });
  });
});
