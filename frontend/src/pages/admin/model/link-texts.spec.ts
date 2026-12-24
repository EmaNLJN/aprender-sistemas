import { describe, expect, it } from 'vitest';
import { copyAllText, entryText, linksOf } from './link-texts';
import type { InviteEntry } from './types';

const CREATED: InviteEntry = {
  email: 'beto@x.com',
  result: 'created',
  link: {
    email: 'beto@x.com',
    url: 'http://localhost:8080/#invitacion=b',
    expiresAt: '2026-10-12T12:00:00.000Z',
  },
};
const RENEWED: InviteEntry = {
  email: 'carla@x.com',
  result: 'renewed',
  link: {
    email: 'carla@x.com',
    url: 'http://localhost:8080/#invitacion=c',
    expiresAt: '2026-10-12T12:00:00.000Z',
  },
};

describe('entryText', () => {
  it('says what happened with each email and, with a link, when it expires', () => {
    expect(entryText({ email: 'ana@x.com', result: 'user_exists', link: null })).toBe(
      'Ya tiene una cuenta.',
    );
    expect(entryText({ email: 'ana@x.com', result: 'invitation_pending', link: null })).toBe(
      'Ya tiene una invitación vigente. Si perdió el enlace, generá otro con «Reenviar».',
    );
    expect(entryText(CREATED)).toMatch(
      /^Invitación creada\. Vence el .+ de octubre de 2026 a las .+\.$/,
    );
    expect(entryText(RENEWED)).toMatch(/^Tenía una invitación vencida: la renovamos\. Vence el /);
  });
});

describe('copyAllText', () => {
  it('writes one line per invitation, with the email and the link', () => {
    const entries = [
      CREATED,
      { email: 'ana@x.com', result: 'user_exists', link: null } as const,
      RENEWED,
    ];
    expect(copyAllText(linksOf(entries))).toBe(
      'beto@x.com\thttp://localhost:8080/#invitacion=b\ncarla@x.com\thttp://localhost:8080/#invitacion=c',
    );
  });
});
