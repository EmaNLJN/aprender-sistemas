// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import curriculum from '../../../../build/curriculum.json';
import masterStorage from '../../../../qa/fixtures/progress-master-2a278ad-storage.json';
import type { Content } from '../content/content';

const CONTENT = curriculum as unknown as Content;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock('../content/content');
});

describe('the engines of the pages', () => {
  it('initCampaign hands the campaign engine both catalogs and the saved lab evidence', async () => {
    vi.resetModules();
    const items = new Map([['taller-laboratorio-v1', masterStorage['taller-laboratorio-v1']]]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    });
    vi.doMock('../content/content', () => ({ getContent: () => CONTENT }));
    const { labApi } = await import('../legacy/lab-api');
    labApi.init();
    const { initCampaign } = await import('./page-engines');
    const { campaignEngine } = await import('../../entities/campaign');

    const warning = initCampaign(CONTENT);

    expect(warning).toBe('');
    expect(campaignEngine.getWorlds('rust').map((world) => world.title)).toContain(
      'Estación del robot',
    );
    expect(campaignEngine.getWorlds('go').map((world) => world.title)).toContain(
      'La estación del rover',
    );
    expect(campaignEngine.getSummary('rust').score).toBe(180);
  });
});
