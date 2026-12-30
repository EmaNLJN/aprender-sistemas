import { counted } from '../../../../../../shared/lib/counted';
import { joinWithAnd } from '../../../../../../shared/lib/join-with-and';

export const MEMBERS = [12, 24, 36, 48, 60, 72] as const;
export const LOCKERS = [6, 7, 8, 9] as const;

export const WAITING = `Seis socios esperan su casillero: ${joinWithAnd(MEMBERS.map(String))}.`;

export function spread(lockers: number): readonly (readonly number[])[] {
  return Array.from({ length: lockers }, (_, locker) =>
    MEMBERS.filter((member) => member % lockers === locker),
  );
}

export function storyOf(spreadOut: readonly (readonly number[])[]): string {
  const worst = Math.max(...spreadOut.map((members) => members.length));
  const verb = worst === 1 ? 'le toca' : 'le tocan';
  return `Con ${spreadOut.length} casilleros, al más lleno ${verb} ${counted(worst, 'socio', 'socios')}.`;
}
