import { describe, expect, it } from 'vitest';
import { checkEmailCount, emailMessages, isEmailsField, splitEmails } from './emails';

describe('splitEmails', () => {
  it('splits on new lines, commas and spaces, in the written order', () => {
    expect(splitEmails('ana@x.com\nbeto@x.com, carla@x.com  dani@x.com\n\n')).toEqual([
      'ana@x.com',
      'beto@x.com',
      'carla@x.com',
      'dani@x.com',
    ]);
  });

  it('keeps what looks repeated, because the server canonicalizes', () => {
    expect(splitEmails('Ana@X.com\nana@x.com')).toEqual(['Ana@X.com', 'ana@x.com']);
  });
});

describe('checkEmailCount', () => {
  it('asks for one email at least and accepts up to a hundred', () => {
    expect(checkEmailCount(' \n ')).toBe('Indicá al menos un email para invitar.');
    const hundred = Array.from({ length: 100 }, (_, index) => `u${index}@x.com`).join('\n');
    expect(checkEmailCount(hundred)).toBe(true);
    expect(checkEmailCount(`${hundred}\nuno-mas@x.com`)).toBe(
      'Se pueden invitar hasta 100 emails por pedido.',
    );
  });
});

describe('emailMessages', () => {
  it('puts before each message the email sent in its position, counted from zero', () => {
    const errors = {
      emails: ['Se pueden invitar hasta 100 emails por pedido.'],
      'emails.1': ['Este email está repetido en el pedido.'],
      role: ['El rol tiene que ser admin o student.'],
    };
    expect(emailMessages(errors, ['Ana@X.com', 'ana@x.com'])).toEqual([
      'Se pueden invitar hasta 100 emails por pedido.',
      'ana@x.com: Este email está repetido en el pedido.',
    ]);
  });

  it('knows which fields belong to the emails', () => {
    expect(
      ['emails', 'emails.0', 'emails.12', 'role', 'delivery', 'emailsx'].filter(isEmailsField),
    ).toEqual(['emails', 'emails.0', 'emails.12']);
  });
});
