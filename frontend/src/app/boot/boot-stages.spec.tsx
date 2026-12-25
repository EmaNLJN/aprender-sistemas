import { describe, expect, it } from 'vitest';
import { BOOT_STAGES } from './boot-stages';

describe('the boot stages', () => {
  it('the stages run as tokens, session, content, progress and shell', () => {
    expect(BOOT_STAGES.map((stage) => stage.name)).toEqual([
      'tokenStage',
      'sessionStage',
      'contentGate',
      'progressStage',
      'shellStage',
    ]);
  });
});
