const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const DAY_MS = 86_400_000;

interface LocalTime {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
}

function localTime(date: Date, timeZone?: string): LocalTime {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
  };
}

// Calendar days, not spans of 24 hours: a day with a change of time is shorter or longer.
function daysBetween(before: LocalTime, after: LocalTime): number {
  const dayOf = ({ year, month, day }: LocalTime): number => Date.UTC(year, month - 1, day);
  return (dayOf(after) - dayOf(before)) / DAY_MS;
}

function dayText(date: LocalTime, today: LocalTime): string {
  const days = daysBetween(date, today);
  if (days === 0) return 'hoy';
  if (days === 1) return 'ayer';
  const year = date.year === today.year ? '' : ` de ${date.year}`;
  return `el ${date.day} de ${MONTHS[date.month - 1]}${year}`;
}

export function whenText(resetAt: string | null, now = new Date(), timeZone?: string): string {
  if (resetAt === null) return '';
  const date = localTime(new Date(resetAt), timeZone);
  const article = date.hour === 1 ? 'a la' : 'a las';
  const time = `${date.hour}:${String(date.minute).padStart(2, '0')}`;
  return `${dayText(date, localTime(now, timeZone))} ${article} ${time}`;
}
