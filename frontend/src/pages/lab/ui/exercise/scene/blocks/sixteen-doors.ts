import { joinWithAnd } from '../../../../../../shared/lib/join-with-and';

export interface Doors {
  readonly account: number;
  readonly left: number;
  // From the first floor to the last one. Until its turn comes, each one has a 0.
  readonly doors: readonly number[];
  readonly divisions: number;
  readonly story: string;
}

export const ACCOUNTS = [300, 77, 4095] as const;
export const DOORS = 16;
const FLOORS = 3;

export const startAccount = (account: number): Doors => ({
  account,
  left: account,
  doors: Array.from({ length: FLOORS }, () => 0),
  divisions: 0,
  story: `La cuenta es la ${account}, y el edificio tiene ${FLOORS} pisos.`,
});

export const isReady = ({ divisions }: Doors) => divisions === FLOORS;

export function divide({ account, left, doors, divisions }: Doors): Doors {
  const floor = FLOORS - 1 - divisions;
  const door = left % DOORS;
  const rest = Math.floor(left / DOORS);
  const next = doors.map((old, index) => (index === floor ? door : old));
  const end =
    floor === 0
      ? `Las puertas son ${joinWithAnd(next.map(String))}.`
      : `${rest === 1 ? 'Queda' : 'Quedan'} ${rest}.`;
  return {
    account,
    left: rest,
    doors: next,
    divisions: divisions + 1,
    story: `Al dividir ${left} por ${DOORS} ${door === 1 ? 'sobra' : 'sobran'} ${door}: es la puerta del piso ${floor + 1}. ${end}`,
  };
}
