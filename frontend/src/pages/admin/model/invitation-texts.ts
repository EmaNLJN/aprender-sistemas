export interface InvitationActionTexts {
  readonly title: string;
  readonly body: string;
  readonly confirm: string;
  readonly pending: string;
}

export function invitationTexts(action: 'resend' | 'revoke', email: string): InvitationActionTexts {
  if (action === 'resend') {
    return {
      title: `¿Generar un enlace nuevo para ${email}?`,
      body: 'El enlace anterior deja de valer. El nuevo vence en 7 días, o en 48 horas si la invitación es de admin.',
      confirm: 'Generar el enlace',
      pending: 'Generando…',
    };
  }
  return {
    title: `¿Revocar la invitación de ${email}?`,
    body: 'El enlace deja de valer, y nadie puede crear la cuenta con él.',
    confirm: 'Revocar',
    pending: 'Revocando…',
  };
}

export type InvitationAction = 'resend' | 'resend-by-email' | 'to-link' | 'revoke';

export const invitationActionsFor: (mailAvailable: boolean) => readonly InvitationAction[] = () => {
  throw new Error('not implemented');
};
