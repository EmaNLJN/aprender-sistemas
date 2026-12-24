const QUOTED = /filename="([^"]+)"/i;
const BARE = /filename=([^;\s"]+)/i;

export function readAttachmentName(header: string | null): string | null {
  if (header === null) return null;
  const match = QUOTED.exec(header) ?? BARE.exec(header);
  return match?.[1] ?? null;
}
