import { describe, expect, it } from 'vitest';
import { readCspNonce } from './csp-nonce';

// The browser hides the nonce attribute: only the property of the element keeps the value.
function documentWithMeta(nonce: string): Pick<Document, 'querySelector'> {
  const meta = { nonce, getAttribute: () => '' };
  return {
    querySelector: (selector: string) =>
      selector === 'meta[property="csp-nonce"]' ? (meta as unknown as Element) : null,
  };
}

describe('readCspNonce', () => {
  it('reads the nonce of the response from the property of the meta', () => {
    const doc = documentWithMeta('51bcc4d92ffd6bcafae360fd3e852a29');

    expect(readCspNonce(doc)).toBe('51bcc4d92ffd6bcafae360fd3e852a29');
  });

  it('gives nothing without the meta', () => {
    expect(readCspNonce({ querySelector: () => null })).toBeUndefined();
  });

  it('gives nothing for an empty nonce', () => {
    expect(readCspNonce(documentWithMeta(''))).toBeUndefined();
  });

  it('gives nothing while the marker is not replaced, as under npm run dev', () => {
    expect(readCspNonce(documentWithMeta('__CSP_NONCE__'))).toBeUndefined();
  });
});
