// $request_id of Nginx (specs/008-c4-exposicion/research.md, R8); any other value is the build marker.
const NGINX_NONCE = /^[0-9a-f]{32}$/;

export function readCspNonce(doc: Pick<Document, 'querySelector'> = document): string | undefined {
  const nonce = doc.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')?.nonce;
  return nonce !== undefined && NGINX_NONCE.test(nonce) ? nonce : undefined;
}
