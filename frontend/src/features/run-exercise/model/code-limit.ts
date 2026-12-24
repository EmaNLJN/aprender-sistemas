export const SERVER_CODE_LIMIT_BYTES = 65_536;
export const CODE_TOO_LONG_NOTICE =
  'El taller admite programas de hasta 64 KB. Reducí el código antes de volver a ejecutar.';

export function exceedsCodeLimit(code: string): boolean {
  return new TextEncoder().encode(code).byteLength > SERVER_CODE_LIMIT_BYTES;
}
