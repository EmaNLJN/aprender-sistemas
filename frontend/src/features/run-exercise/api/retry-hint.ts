const SECONDS_LIMIT = 120;
const MINUTES_LIMIT = 7200;
const MINUTE_MS = 60_000;

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

export function retryHint(retryAfterSeconds: number, now: Date): string {
  const seconds = Math.max(1, Math.ceil(retryAfterSeconds));
  if (seconds < SECONDS_LIMIT) return `Podés volver a ejecutar en ${seconds} s.`;
  if (seconds < MINUTES_LIMIT) return `Podés volver a ejecutar en ${Math.ceil(seconds / 60)} min.`;
  const at = new Date(Math.ceil((now.getTime() + seconds * 1000) / MINUTE_MS) * MINUTE_MS);
  return `Podés volver a ejecutar a las ${twoDigits(at.getHours())}:${twoDigits(at.getMinutes())}.`;
}
