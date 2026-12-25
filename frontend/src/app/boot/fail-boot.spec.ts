// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { forgetContentCopy } from '../../shared/api/content';
import { reloadDocument } from '../../shared/lib/reload-document';
import { bootScreens } from './boot-screens';
import { failBoot } from './fail-boot';

vi.mock('../../shared/api/content', () => ({ forgetContentCopy: vi.fn() }));
vi.mock('../../shared/lib/reload-document', () => ({ reloadDocument: vi.fn() }));

describe('a boot that failed', () => {
  it('forgets the copy of the content before it offers to reload', async () => {
    let forgotten: () => void = () => undefined;
    vi.mocked(forgetContentCopy).mockReturnValue(
      new Promise((resolve) => {
        forgotten = () => resolve();
      }),
    );

    const failed = failBoot();
    await Promise.resolve();
    expect(bootScreens.getState().main).toEqual({ kind: 'none' });
    forgotten();
    await failed;

    expect(bootScreens.getState().main).toEqual({ kind: 'boot-failed', reload: reloadDocument });
  });
});
