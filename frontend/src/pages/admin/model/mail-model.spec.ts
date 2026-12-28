import { describe, expect, it } from 'vitest';
import type { ApiFailure } from '../../../shared/api/http';
import { adminInvitationBodyFactory } from './admin.factory';
import { invitationActionsFor, invitationTexts } from './invitation-texts';
import { entryText, linksWarning } from './link-texts';
import { mailStatusText } from './mail';
import { parseAdminInvitation, parseInviteEntries, parseMailedInvitation } from './parse-admin';
import { reactionTo } from './react-to-failure';

const MAIL_UNAVAILABLE: ApiFailure = {
  kind: 'response',
  status: 503,
  code: 'mail_unavailable',
  message: 'El taller no puede mandar correos por ahora.',
  fieldErrors: {},
  retryAfterSeconds: 3600,
};

describe('the invitations sent by mail', () => {
  it('keeps how an invitation was delivered and whether the mail went out', () => {
    const body = adminInvitationBodyFactory.build({
      delivery: 'email',
      sentAt: null,
      sendFailedAt: '2026-10-06T12:00:00.000Z',
    });
    expect(parseAdminInvitation(body)).toMatchObject({
      delivery: 'email',
      sentAt: null,
      sendFailedAt: '2026-10-06T12:00:00.000Z',
    });
  });

  it('rejects a delivery or a mark outside the contract', () => {
    expect(
      parseAdminInvitation({ ...adminInvitationBodyFactory.build(), delivery: 'fax' }),
    ).toBeNull();
    expect(parseAdminInvitation({ ...adminInvitationBodyFactory.build(), sentAt: 3 })).toBeNull();
  });

  it('keeps the expiry of an invitation sent by mail, which comes without a link', () => {
    const body = {
      data: [
        { email: 'beto@x.com', result: 'created', expiresAt: '2026-10-12T12:00:00.000Z' },
        { email: 'ana@x.com', result: 'rate_limited' },
      ],
    };
    expect(parseInviteEntries(body)).toEqual([
      {
        email: 'beto@x.com',
        result: 'created',
        link: null,
        mailed: { email: 'beto@x.com', expiresAt: '2026-10-12T12:00:00.000Z' },
      },
      { email: 'ana@x.com', result: 'rate_limited', link: null },
    ]);
  });

  it('reads the 200 of a resend by mail, which has no link', () => {
    const data = {
      id: 5,
      email: 'beto@x.com',
      role: 'student',
      delivery: 'email',
      expiresAt: '2026-10-12T12:00:00.000Z',
    };
    expect(parseMailedInvitation(data)).toEqual({
      email: 'beto@x.com',
      expiresAt: '2026-10-12T12:00:00.000Z',
    });
    expect(parseMailedInvitation({ ...data, delivery: 'link' })).toBeNull();
  });
});

describe('the texts of the mail', () => {
  it('says that an invitation goes by mail, and that the cap stopped another', () => {
    const mailed = {
      email: 'beto@x.com',
      result: 'renewed',
      link: null,
      mailed: { email: 'beto@x.com', expiresAt: '2026-10-12T12:00:00.000Z' },
    } as const;
    expect(entryText(mailed)).toMatch(
      /^Tenía una invitación vencida: la renovamos\. Le llega por correo\. Vence el .+ de octubre de 2026 a las .+\.$/,
    );
    expect(entryText({ email: 'ana@x.com', result: 'rate_limited', link: null })).toBe(
      'No salió: llegaste al tope de 300 correos en 24 horas. Probá más tarde o usá un enlace.',
    );
  });

  it('names the buttons that exist with mail to someone who lost the link', () => {
    const pending = { email: 'ana@x.com', result: 'invitation_pending', link: null } as const;
    expect(entryText(pending, true)).toBe(
      'Ya tiene una invitación vigente. Si la perdió, reenviala por correo o pasala a enlace.',
    );
    expect(linksWarning(true)).toBe(
      'Copiá los enlaces ahora: no se vuelven a mostrar. Si perdés uno, generá otro con «Pasar a enlace»; el anterior deja de valer.',
    );
  });

  it('says whether a mail went out, did not go out or is still on its way', () => {
    const byMail = { delivery: 'email', sentAt: null, sendFailedAt: null } as const;
    const notSent = { ...byMail, sendFailedAt: '2026-10-06T12:00:00.000Z' };
    expect(mailStatusText({ ...byMail, delivery: 'link' }, true)).toBeNull();
    expect(mailStatusText(notSent, true)).toBe('No salió: reenviala o pasala a enlace.');
    expect(mailStatusText(notSent, false)).toBe('No salió: generá un enlace con «Reenviar».');
    expect(mailStatusText({ ...byMail, sentAt: '2026-10-05T15:30:00.000Z' }, true)).toMatch(
      /^Entregada al proveedor el 5 de octubre de 2026 a las .+\.$/,
    );
    expect(mailStatusText(byMail, true)).toBe(
      'Por correo, en camino. Si no sale en 24 horas, lo vas a ver acá.',
    );
  });

  it('adds the way without mail to the message of a 503', () => {
    expect(reactionTo(MAIL_UNAVAILABLE, '')).toMatchObject({
      kind: 'show',
      description: {
        generalMessages: [
          'El taller no puede mandar correos por ahora.',
          'Usá un enlace para copiar.',
        ],
        retryAfterSeconds: null,
      },
    });
    expect(reactionTo(MAIL_UNAVAILABLE, '', [], 'Usá la consola.')).toMatchObject({
      description: {
        generalMessages: ['El taller no puede mandar correos por ahora.', 'Usá la consola.'],
      },
    });
  });
});

describe('the actions on an invitation with mail', () => {
  it('offers to resend by mail or to turn into a link only with mail', () => {
    expect(invitationActionsFor(false)).toEqual(['resend', 'revoke']);
    expect(invitationActionsFor(true)).toEqual(['resend-by-email', 'to-link', 'revoke']);
    expect(invitationTexts('resend-by-email', 'beto@x.com')).toMatchObject({
      button: 'Reenviar por correo la invitación de beto@x.com',
      confirm: 'Reenviar por correo',
      pending: 'Generando…',
    });
    expect(invitationTexts('to-link', 'beto@x.com')).toMatchObject({
      button: 'Pasar a enlace la invitación de beto@x.com',
      confirm: 'Pasar a enlace',
    });
  });
});
