export type InvitationAction = 'resend' | 'resend-by-email' | 'to-link' | 'revoke';

export interface InvitationActionTexts {
  readonly button: string;
  readonly title: string;
  readonly body: string;
  readonly confirm: string;
  readonly pending: string;
}

const NEW_LINK_EXPIRY = 'El nuevo vence en 7 días, o en 48 horas si la invitación es de admin.';

export function invitationActionsFor(mailAvailable: boolean): readonly InvitationAction[] {
  return mailAvailable ? ['resend-by-email', 'to-link', 'revoke'] : ['resend', 'revoke'];
}

export function invitationTexts(action: InvitationAction, email: string): InvitationActionTexts {
  switch (action) {
    case 'resend':
      return {
        button: `Reenviar la invitación de ${email}`,
        title: `¿Generar un enlace nuevo para ${email}?`,
        body: `El enlace anterior deja de valer. ${NEW_LINK_EXPIRY}`,
        confirm: 'Generar el enlace',
        pending: 'Generando…',
      };
    case 'resend-by-email':
      return {
        button: `Reenviar por correo la invitación de ${email}`,
        title: `¿Reenviar por correo la invitación de ${email}?`,
        body: `El enlace anterior deja de valer, y le mandamos uno nuevo por correo. ${NEW_LINK_EXPIRY}`,
        confirm: 'Reenviar por correo',
        pending: 'Generando…',
      };
    case 'to-link':
      return {
        button: `Pasar a enlace la invitación de ${email}`,
        title: `¿Pasar a enlace la invitación de ${email}?`,
        body: `El enlace anterior deja de valer, y el nuevo no sale por correo: se ve una sola vez acá, para que lo copies. ${NEW_LINK_EXPIRY}`,
        confirm: 'Pasar a enlace',
        pending: 'Generando…',
      };
    case 'revoke':
      return {
        button: `Revocar la invitación de ${email}`,
        title: `¿Revocar la invitación de ${email}?`,
        body: 'El enlace deja de valer, y nadie puede crear la cuenta con él.',
        confirm: 'Revocar',
        pending: 'Revocando…',
      };
  }
}
